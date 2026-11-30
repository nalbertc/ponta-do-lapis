import numpy as np
import pandas as pd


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
