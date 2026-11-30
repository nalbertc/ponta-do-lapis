import numpy as np
import pandas as pd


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
    # df_limpo["mes_num"] = pd.to_datetime(df_limpo["mes"]).dt.month
    # df_limpo["mes_sin"] = np.sin(2 * np.pi * df_limpo["mes_num"] / 12)
    # df_limpo["mes_cos"] = np.cos(2 * np.pi * df_limpo["mes_num"] / 12)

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
