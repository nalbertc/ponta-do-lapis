import math

import pandas as pd

from app.services.intelligense.tratamento import (df, df_processado,
                                                  fator_sazonal, previsoes)


def calcular_isf(historico_6m: list[dict], previsao_3m: list[dict]) -> float:
    df_real = pd.DataFrame(historico_6m)
    df_prev = pd.DataFrame(previsao_3m)

    # --- IRM e IL: sempre dados brutos (receita_total/despesa_total),
    # nunca os estruturais, pra não esconder a volatilidade real ---
    receita = df_real["receita_total"].mean()
    despesa = df_real["despesa_total"].mean()
    saldo = receita - despesa
    irm = saldo / receita if receita else 0

    despesa_std = df_real["despesa_total"].std() if len(df_real) > 1 else 0
    cv = despesa_std / despesa if despesa else 0
    il = 1 - cv if not math.isnan(cv) else 0

    # --- IPF: usa a previsão estrutural, ponderada pela confiança do modelo (MAE) ---
    rec_prev = df_prev["receita_estrutural_prevista"].mean()
    desp_prev = df_prev["despesa_estrutural_prevista"].mean()
    ipf_bruto = (rec_prev - desp_prev) / receita if receita else 0

    mae_medio = df_prev[["mae_receita", "mae_despesa"]].mean().mean()
    confianca = max(0, 1 - (mae_medio / receita)) if receita else 0.5
    # baixa confiança puxa pra neutro (0)
    ipf = confianca * ipf_bruto + (1 - confianca) * 0

    # --- ICR: sem dado de categoria fixa/variável ainda, placeholder documentado ---
    icr = 0.5  # TODO: substituir por despesa_fixa/receita quando houver classificação por categoria

    irm_n = max(0, min(1, irm + 0.5))
    il_n = max(0, min(1, il))
    ipf_n = max(0, min(1, ipf + 0.5))
    icr_n = icr

    isf = irm_n * 0.2 + icr_n * 0.3 + il_n * 0.35 + ipf_n * 0.15
    return float(isf)


isf = calcular_isf(df_processado, previsoes)


CATEGORIAS_FIXAS = {
    "4e0e3871-8a8c-40b9-adb6-e9e6a3ca3e6c",  # Moradia
    "12470513-b22e-4732-8900-13e01435e852",  # Saúde
    "8890fb60-d094-46fd-bce0-8d6df2a2d9ba",  # Celular/TV/Internet
    "e6fef58d-e5ea-466e-8f53-7d09c31c694b",  # Educação
}


def calcular_icr(categorias: list[dict], meses: int = 6) -> float:
    """
    categorias: array com o total AGREGADO dos últimos `meses` meses,
    por categoria (mesmo formato que você já retorna hoje).
    Retorna o ICR já normalizado entre 0 e 1.
    """
    receita_total = sum(
        c["valor"] for c in categorias if c["tipo"] == "receita"
    )

    despesa_fixa_total = sum(
        c["valor"]
        for c in categorias
        if c["tipo"] == "despesa" and c["id"] in CATEGORIAS_FIXAS
    )

    if receita_total <= 0:
        return 0.0

    receita_mensal = receita_total / meses
    despesa_fixa_mensal = despesa_fixa_total / meses

    comprometimento = despesa_fixa_mensal / receita_mensal

    # threshold de 43% (referência DTI ratio) como limite "crítico"
    icr = 1 - comprometimento / 0.43

    return max(0.0, min(1.0, icr))
