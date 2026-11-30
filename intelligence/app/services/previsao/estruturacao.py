import pandas as pd

from app.services.previsao.regressao import carregamento_dados
from app.services.previsao.tratamento import (aplicar_suavizacao,
                                              calcular_sazonalidade_mediana,
                                              pre_processamento_para_modelo)

# =========================
# 🔹 UTILIDADES
# =========================


def recorte(df, meses=12):
    return df.tail(meses)


def variacao_pct(serie):
    if len(serie) < 2 or serie.iloc[0] == 0:
        return 0
    return ((serie.iloc[-1] - serie.iloc[0]) / serie.iloc[0]) * 100


def classificar_isf(isf):
    if isf < 0.4:
        return "critica"
    elif isf < 0.6:
        return "atencao"
    elif isf < 0.8:
        return "boa"
    return "excelente"


def classificar_volatilidade(cv):
    if cv < 0.1:
        return "baixa"
    elif cv < 0.25:
        return "media"
    return "alta"


# =========================
# 🔹 MÉTRICAS
# =========================

def metricas(df):
    receita = df["receita_estrutural"]
    despesa = df["despesa_estrutural"]
    saldo = receita - despesa

    return {
        "receita_media": float(receita.mean()),
        "despesa_media": float(despesa.mean()),
        "saldo_medio": float(saldo.mean()),
        "max_receita": float(receita.max()),
        "min_receita": float(receita.min()),
        "max_despesa": float(despesa.max()),
        "min_despesa": float(despesa.min())
    }


def tendencia(df):
    rec = df["ema_receita"].iloc[-1] - df["ema_receita"].iloc[0]
    desp = df["ema_despesa"].iloc[-1] - df["ema_despesa"].iloc[0]

    return {
        "receita": "alta" if rec > 0 else "queda" if rec < 0 else "estavel",
        "despesa": "alta" if desp > 0 else "queda" if desp < 0 else "estavel"
    }


def comportamento(df):
    receita = df["receita_estrutural"]
    despesa = df["despesa_estrutural"]

    cv_rec = receita.std() / receita.mean()
    cv_desp = despesa.std() / despesa.mean()

    return {
        "volatilidade_receita": float(cv_rec),
        "volatilidade_despesa": float(cv_desp),
        "consistencia_receita": classificar_volatilidade(float(cv_rec)),
        "consistencia_despesa": classificar_volatilidade(float(cv_desp))
    }


def variacoes(df):
    return {
        "receita_pct": variacao_pct(df["receita_estrutural"]),
        "despesa_pct": variacao_pct(df["despesa_estrutural"]),
        "saldo_pct": variacao_pct(df["receita_estrutural"] - df["despesa_estrutural"])
    }


def analise_sazonalidade(df):
    pico_rec = df["ratio_rec"].max()
    pico_desp = df["ratio_desp"].max()

    mes_pico_rec = df.loc[df["ratio_rec"].idxmax(), "mes_ciclo"]
    mes_pico_desp = df.loc[df["ratio_desp"].idxmax(), "mes_ciclo"]

    return {
        "pico_receita": pico_rec,
        "pico_despesa": pico_desp,
        "mes_pico_receita": int(mes_pico_rec),
        "mes_pico_despesa": int(mes_pico_desp)
    }


def risco(df):
    saldo = df["receita_estrutural"] - df["despesa_estrutural"]
    freq_negativo = (saldo < 0).mean()

    if freq_negativo > 0.3:
        nivel = "alto"
    elif freq_negativo > 0.1:
        nivel = "moderado"
    else:
        nivel = "baixo"

    return {
        "frequencia_saldo_negativo": float(freq_negativo),
        "nivel": nivel
    }


def anomalias(df):
    return {
        "qtd_outliers_receita": int(df["outlier_receita"].sum()),
        "qtd_outliers_despesa": int(df["outlier_despesa"].sum())
    }


# =========================
# 🔹 ISF
# =========================

def calcular_isf(df_all, meses=12):
    df = recorte(df_all, meses)

    receita = df["receita_estrutural"].mean()
    despesa = df["despesa_estrutural"].mean()
    saldo = receita - despesa

    irm = saldo / receita if receita else 0

    cv = df["despesa_estrutural"].std() / despesa if despesa else 0
    il = 1 - cv

    rec_prev = df["receita_estrutural_prox_mes"].mean()
    desp_prev = df["despesa_estrutural_prox_mes"].mean()
    ipf = (rec_prev - desp_prev) / receita if receita else 0

    irm_n = max(0, min(1, irm + 0.5))
    il_n = max(0, min(1, il))
    ipf_n = max(0, min(1, ipf + 0.5))

    icr_n = 0.5

    isf = irm_n*0.2 + icr_n*0.3 + il_n*0.35 + ipf_n*0.15
    return float(isf)


def resumir_previsao(previsoes):
    receitas = [p["receita_estrutural_prevista"] for p in previsoes]
    despesas = [p["despesa_estrutural_prevista"] for p in previsoes]
    saldos = [p["saldo_estrutural_previsto"] for p in previsoes]

    # tendência
    if saldos[-1] > saldos[0]:
        tendencia = "alta"
    elif saldos[-1] < saldos[0]:
        tendencia = "queda"
    else:
        tendencia = "estavel"

    # variação %
    variacao = 0
    if saldos[0] != 0:
        variacao = ((saldos[-1] - saldos[0]) / saldos[0]) * 100

    return {
        "periodo": f"proximos_{len(previsoes)}_meses",
        "receita": [round(r, 2) for r in receitas],
        "despesa": [round(d, 2) for d in despesas],
        "saldo": [round(s, 2) for s in saldos],
        "tendencia_saldo": tendencia,
        "variacao_saldo_pct": round(variacao, 2)
    }

# =========================
# 🔹 PIPELINE
# =========================


previsoes, fator_sazonal, df = carregamento_dados(3)

previsoes_resumida = resumir_previsao(previsoes)

df = pd.DataFrame(df)
df = aplicar_suavizacao(df)
df, fator_sazonal = calcular_sazonalidade_mediana(df)
df = pre_processamento_para_modelo(df)


# =========================
# 🔹 FUNÇÃO FINAL
# =========================

def to_native(value):
    if hasattr(value, "item"):
        return value.item()
    return value


# ======================================

def gerar_dados_estruturados(df):
    df = df.dropna()

    df_6m = recorte(df, 6)
    df_12m = recorte(df, 12)

    isf_atual = calcular_isf(df, 6)
    isf_global = calcular_isf(df, 48)

    return {
        "contexto": {
            "periodo": "6_meses",
            "total_meses": len(df)
        },

        "resumo": {
            "isf": isf_atual,
            "isf_global": isf_global,
            "classificacao": classificar_isf(isf_atual)
        },

        "metricas": metricas(df_12m),

        "variacao": variacoes(df_6m),

        "tendencia": tendencia(df_6m),

        "comportamento": comportamento(df_12m),

        "sazonalidade": analise_sazonalidade(df),

        "previsao": previsoes_resumida,

        "risco": risco(df_6m),

        "anomalias": anomalias(df),

        "analise_cruzada": {
            "queda_receita": bool(tendencia(df_6m)["receita"] == "queda"),
            "queda_saldo": bool(variacoes(df_6m)["saldo_pct"] < 0),
            "pressao_financeira": bool(isf_atual < isf_global)
        }
    }


dados_estruturados = gerar_dados_estruturados(df)
