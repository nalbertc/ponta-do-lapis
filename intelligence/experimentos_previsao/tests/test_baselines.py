import numpy as np
import pandas as pd
import pytest

from experimentos_previsao.baselines import (
    calcular_metricas,
    gerar_previsoes_baseline,
)


def dataset_teste():
    linhas = []
    for persona, base in [("Perfil_A", 100), ("Perfil_B", 200)]:
        for mes in range(1, 49):
            linhas.append({
                "persona": persona,
                "mes": mes,
                "receita_total": base + mes,
                "despesa_total": base / 2 + mes * 2,
                "saldo_mes": base / 2 - mes,
            })
    return pd.DataFrame(linhas)


def test_baselines_respeitam_origem_e_horizontes():
    previsoes = gerar_previsoes_baseline(dataset_teste())

    # 24 origens para horizonte 1, 23 para horizonte 2 e 22 para horizonte 3,
    # por persona e por variável.
    assert len(previsoes) == 2 * 2 * (24 + 23 + 22)
    linha = previsoes[
        (previsoes["persona"] == "Perfil_A")
        & (previsoes["mes_origem"] == 24)
        & (previsoes["horizonte"] == 1)
        & (previsoes["variavel"] == "receita_total")
    ].iloc[0]
    assert linha["mes_alvo"] == 25
    assert linha["ultimo_mes"] == 124
    assert linha["mesmo_mes_ano_anterior"] == 113
    assert linha["valor_real"] == 125


def test_metricas_compara_dois_baselines():
    previsoes = gerar_previsoes_baseline(dataset_teste())
    metricas = calcular_metricas(previsoes)

    assert set(metricas["modelo"]) == {"ultimo_mes", "mesmo_mes_ano_anterior"}
    assert set(metricas["nivel"]) == {"persona", "agregado"}
    assert (metricas["mae"] >= 0).all()
    assert (metricas["rmse"] >= 0).all()


def test_rejeita_historico_mensal_com_lacuna():
    df = dataset_teste()
    df = df[~((df["persona"] == "Perfil_A") & (df["mes"] == 10))]
    with pytest.raises(ValueError, match="não contínuo"):
        gerar_previsoes_baseline(df)


def test_rejeita_treino_inicial_menor_que_ciclo_sazonal():
    with pytest.raises(ValueError, match=">= 12"):
        gerar_previsoes_baseline(dataset_teste(), treino_inicial=11)
