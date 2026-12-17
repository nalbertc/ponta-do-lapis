import pandas as pd
import pytest

from experimentos_previsao.auditoria_dataset import auditar_dataframe


def test_auditoria_resume_personas_e_registros():
    linhas = [
        {"persona": persona, "mes": mes, "receita_total": 100.0,
         "despesa_total": 60.0, "saldo_mes": 40.0}
        for persona in ["Perfil_A", "Perfil_B"]
        for mes in range(1, 49)
    ]

    resultado = auditar_dataframe(pd.DataFrame(linhas))

    assert resultado["total_registros"] == 96
    assert resultado["total_personas"] == 2
    assert resultado["duplicidades_persona_mes"] == 0
    assert all(p["registros"] == 48 for p in resultado["personas"])
    assert all(not p["meses_ausentes_entre_1_e_48"] for p in resultado["personas"])


def test_auditoria_identifica_mes_duplicado_e_ausente():
    df = pd.DataFrame([
        {"persona": "Perfil_A", "mes": mes, "receita_total": 100,
         "despesa_total": 60, "saldo_mes": 40}
        for mes in [1, 2, 2, 4]
    ])

    resultado = auditar_dataframe(df)
    perfil = resultado["personas"][0]

    assert resultado["duplicidades_persona_mes"] == 1
    assert perfil["meses_duplicados"] == 1
    assert perfil["meses_ausentes_entre_1_e_48"] == [
        mes for mes in range(1, 49) if mes not in [1, 2, 4]
    ]


def test_auditoria_exige_colunas_obrigatorias():
    with pytest.raises(ValueError, match="Colunas obrigatórias ausentes"):
        auditar_dataframe(pd.DataFrame({"persona": ["Perfil_A"]}))
