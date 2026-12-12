"""Indicadores financeiros derivados dos totais e categorias do período."""

from decimal import Decimal, ROUND_HALF_UP

_CENTAVO = Decimal("0.01")
_CEM = Decimal("100")


def _percentual(numerador: Decimal, denominador: Decimal) -> str | None:
    if denominador == 0:
        return None
    valor = (numerador / denominador) * _CEM
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def calcular_indicadores_financeiros(resumo: dict, categorias: dict) -> dict:
    """Calcula indicadores observados, sem projetar ou inferir causas.

    Os percentuais são indisponíveis (None) quando não existe denominador.
    A concentração considera as três categorias com maiores despesas.
    """
    realizado = resumo["realizado"]
    receitas = Decimal(realizado["receitas"])
    despesas = Decimal(realizado["despesas"])
    saldo = Decimal(realizado["saldo"])
    total_categorias = Decimal(categorias["totalDespesasRealizadas"])
    top_tres = sum(
        (Decimal(item["valor"]) for item in categorias["categorias"][:3]),
        Decimal("0"),
    )

    return {
        "taxaPoupancaPercentual": _percentual(saldo, receitas),
        "comprometimentoRendaPercentual": _percentual(despesas, receitas),
        "concentracaoTop3CategoriasPercentual": _percentual(
            top_tres, total_categorias
        ),
    }
