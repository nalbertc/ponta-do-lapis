"""Auditoria descritiva do CSV sintético usado nos experimentos de previsão.

Não remove, corrige ou transforma observações. Gera apenas diagnóstico estrutural
e estatístico para orientar os experimentos posteriores.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import pandas as pd

COLUNAS_OBRIGATORIAS = {
    "persona", "mes", "receita_total", "despesa_total", "saldo_mes"
}
COLUNAS_NUMERICAS = ["mes", "receita_total", "despesa_total", "saldo_mes"]


def auditar_dataframe(df: pd.DataFrame) -> dict[str, Any]:
    """Retorna diagnóstico geral e por persona sem modificar o DataFrame."""
    faltantes = sorted(COLUNAS_OBRIGATORIAS - set(df.columns))
    if faltantes:
        raise ValueError(f"Colunas obrigatórias ausentes: {', '.join(faltantes)}")

    dados = df.copy()
    for coluna in COLUNAS_NUMERICAS:
        dados[coluna] = pd.to_numeric(dados[coluna], errors="coerce")

    if dados["persona"].isna().any():
        raise ValueError("Há registros sem identificação de persona.")

    resultado: dict[str, Any] = {
        "total_registros": int(len(dados)),
        "total_personas": int(dados["persona"].nunique()),
        "colunas": list(df.columns),
        "valores_ausentes_por_coluna": {
            coluna: int(dados[coluna].isna().sum()) for coluna in COLUNAS_OBRIGATORIAS
        },
        "registros_com_valores_numericos_invalidos": int(
            dados[COLUNAS_NUMERICAS].isna().any(axis=1).sum()
        ),
        "personas": [],
    }

    for persona, grupo_original in dados.groupby("persona", sort=True):
        grupo = grupo_original.sort_values("mes")
        meses = grupo["mes"].dropna()
        meses_unicos = sorted(meses.unique().tolist())
        meses_esperados = list(range(1, 49))
        duplicados = int(grupo["mes"].duplicated().sum())
        ausentes = sorted(set(meses_esperados) - set(meses_unicos))

        perfil: dict[str, Any] = {
            "persona": str(persona),
            "registros": int(len(grupo)),
            "mes_inicial": int(meses.min()) if not meses.empty else None,
            "mes_final": int(meses.max()) if not meses.empty else None,
            "meses_duplicados": duplicados,
            "meses_ausentes_entre_1_e_48": ausentes,
            "valores_zerados": {},
            "valores_negativos": {},
            "estatisticas": {},
        }

        for coluna in ["receita_total", "despesa_total", "saldo_mes"]:
            serie = grupo[coluna].dropna()
            perfil["valores_zerados"][coluna] = int((serie == 0).sum())
            perfil["valores_negativos"][coluna] = int((serie < 0).sum())
            perfil["estatisticas"][coluna] = {
                "minimo": float(serie.min()) if not serie.empty else None,
                "maximo": float(serie.max()) if not serie.empty else None,
                "media": float(serie.mean()) if not serie.empty else None,
            }

        saldo_calculado = grupo["receita_total"] - grupo["despesa_total"]
        diferenca = (grupo["saldo_mes"] - saldo_calculado).abs()
        perfil["maior_diferenca_saldo_calculado"] = (
            float(diferenca.max()) if not diferenca.empty else None
        )
        resultado["personas"].append(perfil)

    resultado["duplicidades_persona_mes"] = int(
        dados.duplicated(subset=["persona", "mes"]).sum()
    )
    return resultado


def caminho_csv_padrao() -> Path:
    raiz = Path(__file__).resolve().parents[1]
    return raiz / "app" / "services" / "previsao" / "persona_teste.csv"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Audita a estrutura e a distribuição do CSV sintético."
    )
    parser.add_argument(
        "--csv", type=Path, default=caminho_csv_padrao(),
        help="Caminho do CSV (padrão: dataset atual do serviço de previsão).",
    )
    parser.add_argument(
        "--saida", type=Path, default=None,
        help="Arquivo JSON opcional para salvar o diagnóstico.",
    )
    args = parser.parse_args()

    relatorio = auditar_dataframe(pd.read_csv(args.csv))
    conteudo = json.dumps(relatorio, ensure_ascii=False, indent=2)
    print(conteudo)
    if args.saida:
        args.saida.parent.mkdir(parents=True, exist_ok=True)
        args.saida.write_text(conteudo + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
