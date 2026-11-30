import os

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import StandardScaler

from app.services.previsao.modelos import modelo_despesa, modelo_receita
from app.services.previsao.previsao import (aplicar_sazonalidade,
                                            prever_despesa_proximo_mes,
                                            prever_receita_proximo_mes)
from app.services.previsao.tratamento import (aplicar_suavizacao,
                                              calcular_sazonalidade_mediana,
                                              pre_processamento_para_modelo)

# --------------------------------------------
# tratamento
# --------------------------------------------


def mediana(valores):
    valores = sorted(valores)
    n = len(valores)
    m = n // 2
    if n % 2 == 0:
        return (valores[m - 1] + valores[m]) / 2
    return valores[m]


def suavizar_temporal(valores, janela=6, fator=3):
    n = len(valores)
    serie = list(valores)
    outliers = [False] * n

    for i in range(n):
        ini = max(0, i - janela)
        fim = min(n, i + janela + 1)

        contexto = list(valores[ini:fim])

        if len(contexto) < 3:
            continue

        med = mediana(contexto)
        desvios = [abs(v - med) for v in contexto]
        mad = mediana(desvios)

        if mad == 0:
            continue

        if abs(valores[i] - med) > fator * mad:
            outliers[i] = True
            serie[i] = med

    return serie, outliers


def aplicar_suavizacao(df: pd.DataFrame, janela=6, fator=3) -> pd.DataFrame:
    dados = df.copy()

    receita_estrutural, outliers_receita = suavizar_temporal(
        dados["receita_total"].tolist(),
        janela=janela,
        fator=fator
    )

    despesa_estrutural, outliers_despesa = suavizar_temporal(
        dados["despesa_total"].tolist(),
        janela=janela,
        fator=fator
    )

    dados["receita_estrutural"] = receita_estrutural
    dados["despesa_estrutural"] = despesa_estrutural
    dados["outlier_receita"] = outliers_receita
    dados["outlier_despesa"] = outliers_despesa

    return dados


def calcular_sazonalidade_mediana(df: pd.DataFrame) -> (pd.DataFrame, pd.DataFrame):
    dados = df.copy()

    # 1. Criar o índice do ciclo anual (1 a 12)
    # Garante que meses 1, 13, 25 e 37 caiam no mesmo balde (Janeiro)
    dados['mes_ciclo'] = ((dados['mes'] - 1) % 12) + 1

    # 2. Calcular os Ratios (O quanto o real se afasta do estruturado)
    # Esse ratio captura o "pulo" sazonal que a suavização removeu
    dados['ratio_rec'] = dados['receita_total'] / dados['receita_estrutural']
    dados['ratio_desp'] = dados['despesa_total'] / dados['despesa_estrutural']

    # 3. Gerar o Mapa Sazonal usando a MEDIANA
    # Agrupamos pelos 12 meses do ano para consolidar os 4 anos de história
    mapa_sazonal = dados.groupby('mes_ciclo')[
        ['ratio_rec', 'ratio_desp']].median()

    # 4. Injetar os Fatores Sazonais no DataFrame Principal
    # Agora cada um dos 48 meses sabe qual é a sua expectativa sazonal histórica
    dados['fator_sazonal_rec'] = dados['mes_ciclo'].map(
        mapa_sazonal['ratio_rec'])
    dados['fator_sazonal_desp'] = dados['mes_ciclo'].map(
        mapa_sazonal['ratio_desp'])

    return dados, mapa_sazonal


def pre_processamento_para_modelo(df_limpo: pd.DataFrame) -> pd.DataFrame:
    lags = 1

    # Pegar os valores dos n meses anteriores
    for i in range(lags):
        df_limpo[f'receita_estrutural_t-{lags-i}'] = df_limpo['receita_estrutural'].shift(
            lags-i)
        df_limpo[f'despesa_estrutural_t-{lags-i}'] = df_limpo['despesa_estrutural'].shift(
            lags-i)

    # Pegar variação entre o mês atual e o mês anterior
    df_limpo['delta_receita'] = df_limpo['receita_estrutural'].diff()  # t - (t-1)

    df_limpo['delta_despesa'] = df_limpo['despesa_estrutural'].diff()  # t - (t-1)

    # Transformar período em sequência cíclica
    df_limpo["mes_sin"] = np.sin(2 * np.pi * df_limpo["mes"] / 12)
    df_limpo["mes_cos"] = np.cos(2 * np.pi * df_limpo["mes"] / 12)

    # Definir a receita e despesa do próximo mês como alvo do modelo
    df_limpo['receita_estrutural_prox_mes'] = df_limpo['receita_estrutural'].shift(
        -1)
    df_limpo['despesa_estrutural_prox_mes'] = df_limpo['despesa_estrutural'].shift(
        -1)

    # Média Móvel Exponencial
    df_limpo['ema_receita'] = df_limpo['receita_estrutural'].ewm(
        span=6, adjust=False).mean()

    df_limpo['ema_despesa'] = df_limpo['despesa_estrutural'].ewm(
        span=6, adjust=False).mean()

    return df_limpo


# --------------------------------------------
# regressão
# --------------------------------------------


def carregamento_dados(meses_previstos=3):
    base_dir = os.path.dirname(__file__)
    caminho = os.path.join(base_dir, "persona_teste.csv")

    df = pd.read_csv(caminho)

    df_limpo = df[df['persona'] == "Thiago_Engenheiro"].copy()

    df_limpo = df_limpo.reset_index(drop=True)

    # pipeline completo
    df_processado = aplicar_suavizacao(df_limpo)
    df_processado, fator_sazonal = calcular_sazonalidade_mediana(df_processado)
    df_processado = pre_processamento_para_modelo(df_processado)

    # 🔹 separar última linha ANTES do dropna
    ultima_linha = df_processado.iloc[-1:].copy()

    # 🔹 dataset de treino
    df_treino = df_processado.dropna().reset_index(drop=True)

    model_receita, scaler_receita, mse_receita, mae_receita, r2_receita = modelo_receita(
        df_treino)
    model_despesa, scaler_despesa, mse_despesa, mae_despesa, r2_despesa = modelo_despesa(
        df_treino)

    ultimo_base = ultima_linha.iloc[0].copy()

    previsoes = []

    ultimo_receita = ultimo_base.copy()
    ultimo_despesa = ultimo_base.copy()

    historico_receita = df_processado["receita_estrutural"].tolist()
    historico_despesa = df_processado["despesa_estrutural"].tolist()

    for i in range(meses_previstos):

        # ---- RECEITA ----
        ultimo_receita = prever_receita_proximo_mes(
            ultimo_receita,
            model_receita,
            scaler_receita,
            historico_receita
        )

        receita_prevista, mes_calendario, fator_r = aplicar_sazonalidade(
            {
                "mes": ultimo_receita["mes"],
                "receita_estrutural": ultimo_receita["receita_estrutural"]
            },
            fator_sazonal,
            "receita"
        )

        # ---- DESPESA ----
        ultimo_despesa = prever_despesa_proximo_mes(
            ultimo_despesa,
            model_despesa,
            scaler_despesa,
            historico_despesa
        )

        despesa_prevista, _, fator_d = aplicar_sazonalidade(
            {
                "mes": ultimo_despesa["mes"],
                "despesa_estrutural": ultimo_despesa["despesa_estrutural"]
            },
            fator_sazonal,
            "despesa"
        )

        # ---- UM ÚNICO REGISTRO ----
        previsoes.append({
            # ou ultimo_despesa (devem ser iguais)
            "mes": ultimo_receita["mes"],
            "mes_ano": mes_calendario,

            "receita_estrutural_prevista": ultimo_receita["receita_estrutural"],
            "receita_normalizada_prevista": receita_prevista,
            "mae_receita": mae_receita,

            "despesa_estrutural_prevista": ultimo_despesa["despesa_estrutural"],
            "despesa_normalizada_prevista": despesa_prevista,
            "mae_despesa": mae_despesa,

            "saldo_estrutural_previsto": receita_prevista - despesa_prevista,
            "saldo_normalizada_previsto": ultimo_receita["receita_estrutural"] - ultimo_despesa["despesa_estrutural"]
        })

    # return df_limpo.to_dict(orient="records"), fator_sazonal
    # return previsoes_receita, previsoes_despesa, fator_sazonal, df_limpo.to_dict(orient="records")

    # Substitui valores NaN ou Infinitos por None para torná-los compatíveis com JSON
    df_processado_limpo = df_processado.tail(6).astype(
        object).where(pd.notnull(df_processado), None)
    df_processado_dict = df_processado_limpo.to_dict(orient="records")

    return previsoes,  fator_sazonal, df_limpo.to_dict(orient="records"), df_processado_dict


# --------------------------------------------
# modelos
# --------------------------------------------


def modelo_receita(df_limpo: pd.DataFrame):

    features_receita = [
        "receita_estrutural_t-1",
        "receita_estrutural",
        "delta_receita",
        "mes_sin", "mes_cos",
        "ema_receita"
    ]

    target_receita = ["receita_estrutural_prox_mes"]

    X = df_limpo[features_receita]
    y = df_limpo[target_receita]

    # Divisão de treino e teste (Respeitando a ordem cronológica)
    split = int(len(df_limpo) * 0.7)
    X_train, X_test = X.iloc[:split], X.iloc[split:]
    y_train, y_test = y.iloc[:split], y.iloc[split:]

    # 4. Normalização (Crucial para o Score e Lags estarem na mesma escala)
    scaler_receita = StandardScaler()
    X_train_scaled = scaler_receita.fit_transform(X_train)
    X_test_scaled = scaler_receita.transform(X_test)

    # Inicializar o modelo
    model_receita = LinearRegression()

    # A MÁGICA: Passar o sample_weight no fit
    # O scikit-learn vai minimizar o erro dando mais importância onde o peso é maior
    model_receita.fit(X_train_scaled, y_train)

    # --- 3. Predição e Métricas ---
    # Note que o predict NÃO muda, pois o modelo já "aprendeu" com os pesos
    y_pred_wls = model_receita.predict(X_test_scaled)

    mse_receita = mean_squared_error(y_test, y_pred_wls)
    mae_receita = mean_absolute_error(y_test, y_pred_wls)
    r2_receita = r2_score(y_test, y_pred_wls)

    print(f"RECEITA - MSE: {mse_receita:.2f}")
    print(f"RECEITA - MAE: {mae_receita:.2f}")
    print(f"RECEITA - R²: {r2_receita:.2f}")

    return model_receita, scaler_receita, mse_receita, mae_receita, r2_receita


def modelo_despesa(df_limpo: pd.DataFrame):

    features_despesa = [
        "despesa_estrutural_t-1",
        'despesa_estrutural',
        'delta_despesa',
        'mes_sin', 'mes_cos',  # para identificar que o período é ciclico
        "ema_despesa"
    ]

    target_despesa = ["despesa_estrutural_prox_mes"]

    X = df_limpo[features_despesa]
    y = df_limpo[target_despesa]

    # Divisão de treino e teste (Respeitando a ordem cronológica)
    split = int(len(df_limpo) * 0.7)
    X_train, X_test = X.iloc[:split], X.iloc[split:]
    y_train, y_test = y.iloc[:split], y.iloc[split:]

    # 4. Normalização (Crucial para o Score e Lags estarem na mesma escala)
    scaler_despesa = StandardScaler()
    X_train_scaled = scaler_despesa.fit_transform(X_train)
    X_test_scaled = scaler_despesa.transform(X_test)

    # Inicializar o modelo
    model_despesa = LinearRegression()

    # A MÁGICA: Passar o sample_weight no fit
    # O scikit-learn vai minimizar o erro dando mais importância onde o peso é maior
    model_despesa.fit(X_train_scaled, y_train)

    # --- 3. Predição e Métricas ---
    # Note que o predict NÃO muda, pois o modelo já "aprendeu" com os pesos
    y_pred_wls = model_despesa.predict(X_test_scaled)

    mse_despesa = mean_squared_error(y_test, y_pred_wls)
    mae_despesa = mean_absolute_error(y_test, y_pred_wls)
    r2_despesa = r2_score(y_test, y_pred_wls)

    print(f"DESPESA - MSE: {mse_despesa:.2f}")
    print(f"DESPESA - MAE: {mae_despesa:.2f}")
    print(f"DESPESA - R²: {r2_despesa:.2f}")

    return model_despesa, scaler_despesa, mse_despesa, mae_despesa, r2_despesa


# --------------------------------------------
# previsão
# --------------------------------------------


def prever_despesa_proximo_mes(ultimo, model, scaler, historico):

    mes_atual = int(ultimo["mes"])
    mes_previsto = 1 if mes_atual == 12 else mes_atual + 1

    mes_sin = np.sin(2 * np.pi * mes_previsto / 12)
    mes_cos = np.cos(2 * np.pi * mes_previsto / 12)

    X_novo = np.array([[
        ultimo["despesa_estrutural_t-1"],
        ultimo["despesa_estrutural"],
        ultimo["delta_despesa"],
        mes_sin,
        mes_cos,
        ultimo["ema_despesa"]
    ]])

    X_novo_scaled = scaler.transform(X_novo)

    previsao = model.predict(X_novo_scaled)
    despesa_prevista = float(previsao[0][0])

    print(f"despesa prevista: {despesa_prevista:.2f} mês: {mes_previsto}")

    # adiciona previsão ao histórico
    historico.append(despesa_prevista)

    # recalcula EMA com histórico + previsões
    ema_despesa = pd.Series(historico).ewm(
        span=6, adjust=False).mean().iloc[-1]

    novo = ultimo.copy()

    novo["despesa_estrutural_t-1"] = ultimo["despesa_estrutural"]
    novo["despesa_estrutural"] = despesa_prevista
    novo["delta_despesa"] = despesa_prevista - ultimo["despesa_estrutural"]
    novo["ema_despesa"] = ema_despesa
    novo["mes"] = mes_previsto

    return novo


def prever_receita_proximo_mes(ultimo, model, scaler, historico):
    mes_atual = int(ultimo["mes"])
    mes_previsto = 1 if mes_atual == 12 else mes_atual + 1

    mes_sin = np.sin(2 * np.pi * mes_previsto / 12)
    mes_cos = np.cos(2 * np.pi * mes_previsto / 12)

    X_novo = np.array([[
        ultimo["receita_estrutural_t-1"],
        ultimo["receita_estrutural"],
        ultimo["delta_receita"],
        mes_sin,
        mes_cos,
        ultimo["ema_receita"]
    ]])

    X_novo_scaled = scaler.transform(X_novo)

    previsao = model.predict(X_novo_scaled)
    receita_prevista = float(previsao[0][0])

    print(f"Receita prevista: {receita_prevista:.2f} mês: {mes_previsto}")

    # adiciona previsão ao histórico
    historico.append(receita_prevista)

    # recalcula EMA com histórico + previsões
    ema_receita = pd.Series(historico).ewm(
        span=6, adjust=False).mean().iloc[-1]

    novo = ultimo.copy()

    novo["receita_estrutural_t-1"] = ultimo["receita_estrutural"]
    novo["receita_estrutural"] = receita_prevista
    novo["delta_receita"] = receita_prevista - ultimo["receita_estrutural"]
    novo["ema_receita"] = ema_receita
    novo["mes"] = mes_previsto

    return novo


def aplicar_sazonalidade(
    previsao: dict,
    fator_sazonal: dict,
    tipo: str
) -> tuple[float, int, float]:
    """
    Aplica o fator sazonal sobre o valor estrutural previsto.

    Retorna:
        tuple:
            - valor_real (float): valor ajustado pela sazonalidade
            - mes_calendario (int): mês convertido (1 a 12)
            - fator (float): fator sazonal aplicado
    """
    mes = int(previsao["mes"])
    mes_calendario = ((mes - 1) % 12) + 1

    if tipo == "despesa":
        fator = fator_sazonal["ratio_desp"].get(mes_calendario, 1)
        valor = previsao["despesa_estrutural"]
        return valor * fator, mes_calendario, fator

    elif tipo == "receita":
        fator = fator_sazonal["ratio_rec"].get(mes_calendario, 1)
        valor = previsao["receita_estrutural"]
        return valor * fator, mes_calendario, fator


previsoes, fator_sazonal, df, df_processado = carregamento_dados(3)
