"""Indicadores financeiros derivados das transações realizadas no período."""

from decimal import Decimal, ROUND_HALF_UP

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema

_CENTAVO = Decimal("0.01")
_CEM = Decimal("100")


def _percentual(numerador: Decimal, denominador: Decimal) -> str | None:
    if denominador == 0:
        return None
    valor = (numerador / denominador) * _CEM
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _chave_categoria(transacao) -> tuple[str, str]:
    categoria_id = transacao.categoriaId
    categoria = (transacao.categoria or "").strip()
    if categoria_id:
        return ("id", categoria_id)
    if categoria:
        return ("nome", categoria.casefold())
    return ("sem_categoria", "")


def calcular_indicadores_financeiros(
    payload: PayloadRelatorioAnaliticoSchema,
) -> dict:
    """Calcula percentuais usando valores Decimal sem arredondamento intermediário.

    Considera somente receitas e despesas realizadas em [início, fim exclusivo).
    Categorias são identificadas pelas mesmas regras da agregação por categoria.
    """
    periodo = payload.contexto.periodoSolicitado
    receitas = Decimal("0")
    despesas = Decimal("0")
    categorias: dict[tuple[str, str], Decimal] = {}

    for transacao in payload.transacoes:
        if not (periodo.inicio <= transacao.dataLancamento < periodo.fimExclusivo):
            continue
        if transacao.estado != "realizada":
            continue

        valor = Decimal(transacao.valor)
        if transacao.tipo == "receita":
            receitas += valor
        elif transacao.tipo == "despesa":
            despesas += valor
            chave = _chave_categoria(transacao)
            categorias[chave] = categorias.get(chave, Decimal("0")) + valor

    saldo = receitas - despesas
    maiores_categorias = sorted(categorias.values(), reverse=True)[:3]
    concentracao_top3 = sum(maiores_categorias, Decimal("0"))

    return {
        "taxaPoupancaPercentual": _percentual(saldo, receitas),
        "comprometimentoRendaPercentual": _percentual(despesas, receitas),
        "concentracaoTop3CategoriasPercentual": _percentual(
            concentracao_top3, despesas
        ),
    }
