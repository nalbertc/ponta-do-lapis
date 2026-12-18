"""Baselines temporais para previsão de receitas e despesas por persona.

Validação de origem expansiva: cada previsão usa somente valores observados
até a origem. Não altera nem transforma o CSV original.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

COLUNAS = {"persona", "mes", "receita_total", "despesa_total"}
VARIAVEIS = ["receita_total", "despesa_total"]


def gerar_previsoes_baseline(
    df: pd.DataFrame, treino_inicial: int = 24, horizonte_maximo: int = 3
) -> pd.DataFrame:
    """Gera previsões naive e sazonais para cada persona, origem e horizonte.

    treino_inicial é a quantidade de meses observados antes da primeira origem.
    O baseline sazonal usa o valor observado 12 meses antes do mês-alvo.
    """
    faltantes = sorted(COLUNAS - set(df.columns))
    if faltantes:
        raise ValueError(f"Colunas obrigatórias ausentes: {', '.join(faltantes)}")
    if treino_inicial < 12:
        raise ValueError("treino_inicial deve ser >= 12 para o baseline sazonal.")
    if horizonte_maximo < 1:
        raise ValueError("horizonte_maximo deve ser >= 1.")

    dados = df.copy()
    for coluna in ["mes", *VARIAVEIS]:
        dados[coluna] = pd.to_numeric(dados[coluna], errors="coerce")
    if dados[["mes", *VARIAVEIS]].isna().any().any():
        raise ValueError("Há valores ausentes ou não numéricos nas colunas usadas.")
    if dados["persona"].isna().any():
        raise ValueError("Há registros sem persona.")

    resultados: list[dict[str, Any]] = []
    for persona, grupo in dados.groupby("persona", sort=True):
        grupo = grupo.sort_values("mes").reset_index(drop=True)
        if grupo["mes"].duplicated().any():
            raise ValueError(f"Meses duplicados para a persona {persona}.")
        if len(grupo) < treino_inicial + horizonte_maximo:
            raise ValueError(
                f"Histórico insuficiente para {persona}: são necessários "
                f"ao menos {treino_inicial + horizonte_maximo} meses."
            )
        meses = grupo["mes"].to_numpy()
        if not np.array_equal(meses, np.arange(meses[0], meses[0] + len(meses))):
            raise ValueError(f"Histórico mensal não contínuo para a persona {persona}.")

        for horizonte in range(1, horizonte_maximo + 1):
            # Cada horizonte aproveita todas as origens para as quais há alvo observado.
            for origem_idx in range(treino_inicial, len(grupo) - horizonte + 1):
                origem_mes = int(meses[origem_idx - 1])
                alvo_idx = origem_idx + horizonte - 1
                sazonal_idx = alvo_idx - 12
                for variavel in VARIAVEIS:
                    historico = grupo[variavel].to_numpy()
                    resultados.append({
                        "persona": str(persona),
                        "variavel": variavel,
                        "mes_origem": origem_mes,
                        "mes_alvo": int(meses[alvo_idx]),
                        "horizonte": horizonte,
                        "valor_real": float(historico[alvo_idx]),
                        "ultimo_mes": float(historico[origem_idx - 1]),
                        "mesmo_mes_ano_anterior": float(historico[sazonal_idx]),
                    })

    return pd.DataFrame(resultados)


def calcular_metricas(previsoes: pd.DataFrame) -> pd.DataFrame:
    """Calcula MAE e RMSE por persona/variável/horizonte e no agregado."""
    obrigatorias = {
        "persona", "variavel", "horizonte", "valor_real",
        "ultimo_mes", "mesmo_mes_ano_anterior",
    }
    faltantes = sorted(obrigatorias - set(previsoes.columns))
    if faltantes:
        raise ValueError(f"Colunas obrigatórias ausentes: {', '.join(faltantes)}")

    linhas: list[dict[str, Any]] = []
    agrupamentos = [
        (["persona", "variavel", "horizonte"], "persona"),
        (["variavel", "horizonte"], "agregado"),
    ]
    for colunas, nivel in agrupamentos:
        for chave, grupo in previsoes.groupby(colunas, sort=True):
            chave = chave if isinstance(chave, tuple) else (chave,)
            base = dict(zip(colunas, chave))
            for modelo, coluna in [
                ("ultimo_mes", "ultimo_mes"),
                ("mesmo_mes_ano_anterior", "mesmo_mes_ano_anterior"),
            ]:
                erros = grupo[coluna].to_numpy() - grupo["valor_real"].to_numpy()
                linhas.append({
                    "nivel": nivel,
                    **base,
                    "modelo": modelo,
                    "quantidade_previsoes": int(len(grupo)),
                    "mae": float(np.mean(np.abs(erros))),
                    "rmse": float(np.sqrt(np.mean(erros ** 2))),
                })
    return pd.DataFrame(linhas)


def caminho_csv_padrao() -> Path:
    return Path(__file__).resolve().parents[1] / "app/services/previsao/persona_teste.csv"


def main() -> None:
    parser = argparse.ArgumentParser(description="Avalia baselines temporais no CSV sintético.")
    parser.add_argument("--csv", type=Path, default=caminho_csv_padrao())
    parser.add_argument("--saida-dir", type=Path, default=Path("experimentos_previsao/resultados"))
    parser.add_argument("--treino-inicial", type=int, default=24)
    parser.add_argument("--horizonte-maximo", type=int, default=3)
    args = parser.parse_args()

    previsoes = gerar_previsoes_baseline(
        pd.read_csv(args.csv), args.treino_inicial, args.horizonte_maximo
    )
    metricas = calcular_metricas(previsoes)
    args.saida_dir.mkdir(parents=True, exist_ok=True)
    previsoes.to_csv(args.saida_dir / "previsoes_baseline.csv", index=False)
    metricas.to_csv(args.saida_dir / "metricas_baseline.csv", index=False)
    resumo = {
        "configuracao": {
            "treino_inicial_meses": args.treino_inicial,
            "horizonte_maximo_meses": args.horizonte_maximo,
            "metodo": "origem temporal expansiva, sem embaralhamento",
        },
        "quantidade_previsoes": int(len(previsoes)),
        "metricas": metricas.to_dict(orient="records"),
    }
    (args.saida_dir / "resumo_baseline.json").write_text(
        json.dumps(resumo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Previsões geradas: {len(previsoes)}")
    print(f"Arquivos salvos em: {args.saida_dir.resolve()}")


if __name__ == "__main__":
    main()
