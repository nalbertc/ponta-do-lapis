"""Agregação de despesas realizadas por categoria no período solicitado."""

from decimal import Decimal, ROUND_HALF_UP

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.periodo import fim_observado

_CENTAVO = Decimal("0.01")


def _formatar_valor(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _chave_categoria(transacao) -> tuple[str, str]:
    """Usa o ID como identidade; sem ID, usa o nome normalizado."""
    categoria_id = transacao.categoriaId
    categoria = (transacao.categoria or "").strip()

    if categoria_id:
        return ("id", categoria_id)
    if categoria:
        return ("nome", categoria.casefold())
    return ("sem_categoria", "")


def calcular_despesas_por_categoria(
    payload: PayloadRelatorioAnaliticoSchema,
) -> dict:
    """Agrupa somente despesas realizadas em [início, fim exclusivo).

    O percentual é calculado sobre o total de despesas realizadas do período.
    Transações sem ID e sem nome de categoria são agrupadas em "Sem categoria".
    """
    periodo = payload.contexto.periodoSolicitado
    fim_realizado = fim_observado(payload.contexto)
    agregados: dict[tuple[str, str], dict] = {}
    total_despesas = Decimal("0")

    for transacao in payload.transacoes:
        if not (periodo.inicio <= transacao.dataLancamento < periodo.fimExclusivo):
            continue
        if transacao.dataLancamento >= fim_realizado:
            continue
        if transacao.tipo != "despesa" or transacao.estado != "realizada":
            continue

        chave = _chave_categoria(transacao)
        categoria = (transacao.categoria or "").strip()

        if chave not in agregados:
            agregados[chave] = {
                "categoriaId": transacao.categoriaId,
                "categoria": categoria or "Sem categoria",
                "valor": Decimal("0"),
                "quantidade": 0,
            }

        agregado = agregados[chave]
        agregado["valor"] += Decimal(transacao.valor)
        agregado["quantidade"] += 1
        total_despesas += Decimal(transacao.valor)

    categorias = []
    for agregado in agregados.values():
        percentual = (
            (agregado["valor"] / total_despesas) * Decimal("100")
            if total_despesas
            else Decimal("0")
        )
        categorias.append({
            "categoriaId": agregado["categoriaId"],
            "categoria": agregado["categoria"],
            "valor": _formatar_valor(agregado["valor"]),
            "quantidade": agregado["quantidade"],
            "percentual": _formatar_valor(percentual),
        })

    categorias.sort(key=lambda item: (-Decimal(item["valor"]), item["categoria"].casefold()))

    return {
        "totalDespesasRealizadas": _formatar_valor(total_despesas),
        "quantidadeCategorias": len(categorias),
        "categorias": categorias,
    }
