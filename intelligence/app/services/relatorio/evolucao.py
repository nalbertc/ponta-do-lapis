"""Série mensal de receitas, despesas e saldo na janela de análise."""

from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema

_CENTAVO = Decimal("0.01")


def _formatar(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _proximo_mes(ano: int, mes: int) -> tuple[int, int]:
    return (ano + 1, 1) if mes == 12 else (ano, mes + 1)


def calcular_evolucao_mensal(payload: PayloadRelatorioAnaliticoSchema) -> dict:
    """Agrupa realizados por mês-calendário na janelaAnalise.

    A janela é semiaberta [início, fim). Os meses de borda podem ser parciais:
    entram somente transações que estejam dentro da janela. Meses sem
    movimentação são retornados com valores e quantidades iguais a zero.
    O mês é determinado após converter dataLancamento para o fuso IANA.
    """
    janela = payload.contexto.janelaAnalise
    fuso = ZoneInfo(payload.contexto.timeZone)
    inicio_local = janela.inicio.astimezone(fuso)
    fim_local = janela.fimExclusivo.astimezone(fuso)

    ano, mes = inicio_local.year, inicio_local.month
    meses: dict[str, dict] = {}

    while datetime(ano, mes, 1, tzinfo=fuso) < fim_local:
        inicio_mes_local = datetime(ano, mes, 1, tzinfo=fuso)
        proximo_ano, proximo_mes = _proximo_mes(ano, mes)
        fim_mes_local = datetime(proximo_ano, proximo_mes, 1, tzinfo=fuso)
        chave = f"{ano:04d}-{mes:02d}"
        meses[chave] = {
            "receitas": Decimal("0"),
            "despesas": Decimal("0"),
            "quantidadeReceitas": 0,
            "quantidadeDespesas": 0,
            "parcial": inicio_mes_local < inicio_local or fim_mes_local > fim_local,
        }
        ano, mes = proximo_ano, proximo_mes

    for transacao in payload.transacoes:
        data = transacao.dataLancamento
        if not (janela.inicio <= data < janela.fimExclusivo):
            continue
        if transacao.estado != "realizada":
            continue
        if transacao.tipo not in ("receita", "despesa"):
            continue

        data_local = data.astimezone(fuso)
        chave = f"{data_local.year:04d}-{data_local.month:02d}"
        grupo = meses.get(chave)
        if grupo is None:
            continue

        campo_valor = "receitas" if transacao.tipo == "receita" else "despesas"
        campo_quantidade = (
            "quantidadeReceitas"
            if transacao.tipo == "receita"
            else "quantidadeDespesas"
        )
        grupo[campo_valor] += Decimal(transacao.valor)
        grupo[campo_quantidade] += 1

    serie = []
    for mes_ref, valores in meses.items():
        receitas = valores["receitas"]
        despesas = valores["despesas"]
        serie.append({
            "mes": mes_ref,
            "receitas": _formatar(receitas),
            "despesas": _formatar(despesas),
            "saldo": _formatar(receitas - despesas),
            "quantidadeReceitas": valores["quantidadeReceitas"],
            "quantidadeDespesas": valores["quantidadeDespesas"],
            "parcial": valores["parcial"],
        })

    return {
        "periodo": {
            "inicio": janela.inicio.isoformat(),
            "fimExclusivo": janela.fimExclusivo.isoformat(),
            "timeZone": payload.contexto.timeZone,
        },
        "meses": serie,
    }
