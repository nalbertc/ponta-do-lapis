"""Indicadores financeiros derivados das transações realizadas no período."""

from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.periodo import fim_observado

_CENTAVO = Decimal("0.01")
_CEM = Decimal("100")
_MINIMO_MESES_VOLATILIDADE = 3


def _formatar(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _percentual(numerador: Decimal, denominador: Decimal) -> str | None:
    if denominador == 0:
        return None
    valor = (numerador / denominador) * _CEM
    return _formatar(valor)


def _chave_categoria(transacao) -> tuple[str, str]:
    categoria_id = transacao.categoriaId
    categoria = (transacao.categoria or "").strip()
    if categoria_id:
        return ("id", categoria_id)
    if categoria:
        return ("nome", categoria.casefold())
    return ("sem_categoria", "")


def _proximo_mes(inicio: datetime) -> datetime:
    if inicio.month == 12:
        return datetime(inicio.year + 1, 1, 1, tzinfo=inicio.tzinfo)
    return datetime(inicio.year, inicio.month + 1, 1, tzinfo=inicio.tzinfo)


def _meses_calendario_completos(payload) -> dict[tuple[int, int], Decimal]:
    """Cria uma série mensal somente para meses inteiros cobertos pelo período.

    Meses completos sem despesas permanecem na série com valor zero. Meses
    parciais nas extremidades são excluídos para não distorcer a média e a
    volatilidade mensal.
    """
    contexto = payload.contexto
    fuso = ZoneInfo(contexto.timeZone)
    inicio = contexto.periodoSolicitado.inicio.astimezone(fuso)
    fim = fim_observado(contexto).astimezone(fuso)

    cursor = datetime(inicio.year, inicio.month, 1, tzinfo=fuso)
    meses: dict[tuple[int, int], Decimal] = {}

    while cursor < fim:
        proximo = _proximo_mes(cursor)
        if inicio <= cursor and proximo <= fim:
            meses[(cursor.year, cursor.month)] = Decimal("0")
        cursor = proximo

    if not meses:
        return meses

    for transacao in payload.transacoes:
        if transacao.estado != "realizada" or transacao.tipo != "despesa":
            continue
        data_local = transacao.dataLancamento.astimezone(fuso)
        chave = (data_local.year, data_local.month)
        if chave in meses:
            meses[chave] += Decimal(transacao.valor)

    return meses


def _calcular_media_mensal(meses: list[Decimal]) -> str | None:
    if not meses:
        return None
    return _formatar(sum(meses, Decimal("0")) / Decimal(len(meses)))


def _calcular_volatilidade_mensal(meses: list[Decimal]) -> str | None:
    if len(meses) < _MINIMO_MESES_VOLATILIDADE:
        return None

    media = sum(meses, Decimal("0")) / Decimal(len(meses))
    if media == 0:
        return None

    variancia_populacional = sum(
        ((valor - media) ** 2 for valor in meses),
        Decimal("0"),
    ) / Decimal(len(meses))
    desvio_padrao = variancia_populacional.sqrt()
    return _percentual(desvio_padrao, media)


def calcular_indicadores_financeiros(
    payload: PayloadRelatorioAnaliticoSchema,
) -> dict:
    """Calcula indicadores com valores Decimal e sem arredondamento intermediário.

    Os indicadores de período consideram transações realizadas em
    [início, fim exclusivo). Média e volatilidade mensal usam somente meses
    calendário completos cobertos pelo período; a volatilidade é o coeficiente
    de variação populacional e exige ao menos três meses completos.
    """
    periodo = payload.contexto.periodoSolicitado
    fim_realizado = fim_observado(payload.contexto)
    receitas = Decimal("0")
    despesas = Decimal("0")
    categorias: dict[tuple[str, str], Decimal] = {}

    for transacao in payload.transacoes:
        if not (periodo.inicio <= transacao.dataLancamento < periodo.fimExclusivo):
            continue
        if transacao.dataLancamento >= fim_realizado:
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

    meses = list(_meses_calendario_completos(payload).values())

    return {
        "taxaPoupancaPercentual": _percentual(saldo, receitas),
        "comprometimentoRendaPercentual": _percentual(despesas, receitas),
        "concentracaoTop3CategoriasPercentual": _percentual(
            concentracao_top3, despesas
        ),
        "mediaMensalDespesas": _calcular_media_mensal(meses),
        "volatilidadeMensalDespesasPercentual": _calcular_volatilidade_mensal(meses),
        "quantidadeMesesCompletos": len(meses),
    }
