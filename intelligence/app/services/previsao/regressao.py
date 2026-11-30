import os

import pandas as pd

from app.services.previsao.modelos import modelo_despesa, modelo_receita
from app.services.previsao.previsao import (aplicar_sazonalidade,
                                            prever_despesa_proximo_mes,
                                            prever_receita_proximo_mes)
from app.services.previsao.tratamento import (aplicar_suavizacao,
                                              calcular_sazonalidade_mediana,
                                              pre_processamento_para_modelo)

# personas = [
#     {"name": "Thiago_Engenheiro", "base_sal": 8000, "type": "clt_estavel"},
#     {"name": "Mariana_Freelancer", "base_sal": 6500, "type": "volatil"},
#     {"name": "Carlos_Executivo", "base_sal": 18000, "type": "crise_transicao"},
#     {"name": "Beatriz_Aposentada", "base_sal": 5000, "type": "fixo_saude"},
#     {"name": "Lucas_Junior", "base_sal": 3500, "type": "crescimento_carreira"},
#     {"name": "Fernanda_Empreendedora", "base_sal": 4000, "type": "startup_escala"}
# ]


def carregamento_dados(meses_previstos=3):
    base_dir = os.path.dirname(__file__)
    caminho = os.path.join(base_dir, "persona_teste.csv")

    df = pd.read_csv(caminho)

    df_limpo = df[df['persona'] == "Lucas_Junior"].copy()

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
    return previsoes,  fator_sazonal, df_limpo.to_dict(orient="records")
