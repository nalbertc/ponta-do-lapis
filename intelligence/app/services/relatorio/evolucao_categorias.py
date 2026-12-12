"""Evolução temporal das despesas realizadas por categoria."""

from collections import defaultdict
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.evolucao import calcular_evolucao

_CENTAVO = Decimal("0.01")
_LIMITE_CATEGORIAS = 5


def _formatar(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _chave_categoria(transacao) -> tuple[str, str]:
    categoria_id = transacao.categoriaId
    nome = (transacao.categoria or "").strip()
    if categoria_id:
        return ("id", categoria_id)
    if nome:
        return ("nome", nome.casefold())
    return ("sem_categoria", "")


def calcular_evolucao_categorias(payload: PayloadRelatorioAnaliticoSchema) -> dict:
    """Retorna séries por categoria, com as cinco maiores e agrupamento Outras."""
    evolucao = calcular_evolucao(payload)
    agrupamentos_base = evolucao["agrupamentos"]
    categorias: dict[tuple[str, str], dict] = {}

    for transacao in payload.transacoes:
        if transacao.tipo != "despesa" or transacao.estado != "realizada":
            continue
        if not any(
            datetime.fromisoformat(g["inicio"]) <= transacao.dataLancamento
            < datetime.fromisoformat(g["fimExclusivo"])
            for g in agrupamentos_base
        ):
            continue

        chave = _chave_categoria(transacao)
        nome = (transacao.categoria or "").strip() or "Sem categoria"
        if chave not in categorias:
            categorias[chave] = {
                "categoriaId": transacao.categoriaId,
                "categoria": nome,
                "total": Decimal("0"),
                "quantidade": 0,
            }
        categorias[chave]["total"] += Decimal(transacao.valor)
        categorias[chave]["quantidade"] += 1

    ordenadas = sorted(
        categorias.values(),
        key=lambda item: (-item["total"], item["categoria"].casefold()),
    )
    selecionadas = ordenadas[:_LIMITE_CATEGORIAS]
    excedentes = ordenadas[_LIMITE_CATEGORIAS:]

    definicoes = [
        {
            "categoriaId": item["categoriaId"],
            "categoria": item["categoria"],
            "total": item["total"],
            "quantidade": item["quantidade"],
        }
        for item in selecionadas
    ]
    if excedentes:
        definicoes.append({
            "categoriaId": None,
            "categoria": "Outras",
            "total": sum((item["total"] for item in excedentes), Decimal("0")),
            "quantidade": sum(item["quantidade"] for item in excedentes),
            "chavesAgrupadas": {
                _chave_categoria(transacao)
                for transacao in payload.transacoes
                if transacao.tipo == "despesa"
                and transacao.estado == "realizada"
                and _chave_categoria(transacao) in {
                    _chave_categoria_original
                    for _chave_categoria_original in categorias
                }
                and _chave_categoria(transacao) in {
                    (("id", item["categoriaId"]) if item["categoriaId"] else
                     ("nome", item["categoria"].casefold()) if item["categoria"] != "Sem categoria"
                     else ("sem_categoria", ""))
                    for item in excedentes
                }
            },
        })

    series = []
    for definicao in definicoes:
        acumulados = [
            {"inicio": grupo["inicio"], "fimExclusivo": grupo["fimExclusivo"],
             "rotulo": grupo["rotulo"], "valor": Decimal("0"), "quantidade": 0,
             "parcial": grupo["parcial"]}
            for grupo in agrupamentos_base
        ]
        if definicao["categoria"] == "Outras":
            chaves = definicao["chavesAgrupadas"]
        else:
            chaves = {
                (("id", definicao["categoriaId"]) if definicao["categoriaId"]
                 else ("nome", definicao["categoria"].casefold())
                 if definicao["categoria"] != "Sem categoria"
                 else ("sem_categoria", ""))
            }

        for transacao in payload.transacoes:
            if (transacao.tipo != "despesa" or transacao.estado != "realizada"
                    or _chave_categoria(transacao) not in chaves):
                continue
            for grupo in acumulados:
                if (datetime.fromisoformat(grupo["inicio"]) <= transacao.dataLancamento
                        < datetime.fromisoformat(grupo["fimExclusivo"])):
                    grupo["valor"] += Decimal(transacao.valor)
                    grupo["quantidade"] += 1
                    break

        series.append({
            "categoriaId": definicao["categoriaId"],
            "categoria": definicao["categoria"],
            "total": _formatar(definicao["total"]),
            "quantidade": definicao["quantidade"],
            "agrupamentos": [{
                "inicio": grupo["inicio"],
                "fimExclusivo": grupo["fimExclusivo"],
                "rotulo": grupo["rotulo"],
                "valor": _formatar(grupo["valor"]),
                "quantidade": grupo["quantidade"],
                "parcial": grupo["parcial"],
            } for grupo in acumulados],
        })

    return {
        "periodo": evolucao["periodo"],
        "granularidade": payload.contexto.granularidade,
        "categorias": series,
    }
