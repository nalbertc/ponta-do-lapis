"""Evolução temporal de receitas, despesas e saldo no período solicitado."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema

_CENTAVO = Decimal("0.01")


def _formatar(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _inicio_grupo(data: datetime, granularidade: str, fuso: ZoneInfo) -> datetime:
    if granularidade == "diaria":
        return datetime(data.year, data.month, data.day, tzinfo=fuso)
    if granularidade == "semanal":
        dia = data.date() - timedelta(days=data.weekday())
        return datetime(dia.year, dia.month, dia.day, tzinfo=fuso)
    return datetime(data.year, data.month, 1, tzinfo=fuso)


def _proximo_grupo(inicio: datetime, granularidade: str) -> datetime:
    if granularidade == "diaria":
        return inicio + timedelta(days=1)
    if granularidade == "semanal":
        return inicio + timedelta(days=7)
    ano, mes = inicio.year, inicio.month
    if mes == 12:
        return datetime(ano + 1, 1, 1, tzinfo=inicio.tzinfo)
    return datetime(ano, mes + 1, 1, tzinfo=inicio.tzinfo)


def _rotulo(inicio: datetime, fim: datetime, granularidade: str) -> str:
    if granularidade == "diaria":
        return inicio.strftime("%d/%m/%Y")
    if granularidade == "mensal":
        return inicio.strftime("%m/%Y")
    ultimo_dia = fim - timedelta(days=1)
    if inicio.year != ultimo_dia.year:
        return f"{inicio:%d/%m/%Y}–{ultimo_dia:%d/%m/%Y}"
    return f"{inicio:%d/%m}–{ultimo_dia:%d/%m/%Y}"


def calcular_evolucao(payload: PayloadRelatorioAnaliticoSchema) -> dict:
    """Agrupa somente o período solicitado, limitado à referência no acompanhamento.

    Os grupos seguem o calendário local: dia, semana iniciada na segunda-feira
    ou mês. Os intervalos retornados são semiabertos e recortados ao período
    efetivamente observado. Somente transações realizadas são contabilizadas.
    """
    contexto = payload.contexto
    fuso = ZoneInfo(contexto.timeZone)
    periodo = contexto.periodoSolicitado
    inicio_local = periodo.inicio.astimezone(fuso)
    fim_local = periodo.fimExclusivo.astimezone(fuso)

    if contexto.tipoAnalise == "acompanhamento":
        fim_local = max(inicio_local, min(fim_local, contexto.referencia.astimezone(fuso)))

    inicio_utc = inicio_local.astimezone(timezone.utc)
    fim_utc = fim_local.astimezone(timezone.utc)
    periodo_saida = {
        "inicio": inicio_utc.isoformat(),
        "fimExclusivo": fim_utc.isoformat(),
        "timeZone": contexto.timeZone,
    }

    if fim_utc <= inicio_utc:
        return {"periodo": periodo_saida, "agrupamentos": []}

    granularidade = contexto.granularidade
    cursor = _inicio_grupo(inicio_local, granularidade, fuso)
    grupos: list[dict] = []

    while cursor.astimezone(timezone.utc) < fim_utc:
        proximo = _proximo_grupo(cursor, granularidade)
        inicio_grupo = max(cursor, inicio_local)
        fim_grupo = min(proximo, fim_local)
        grupos.append({
            "inicio": inicio_grupo.astimezone(timezone.utc).isoformat(),
            "fimExclusivo": fim_grupo.astimezone(timezone.utc).isoformat(),
            "rotulo": _rotulo(cursor, proximo, granularidade),
            "receitas": Decimal("0"),
            "despesas": Decimal("0"),
            "quantidadeReceitas": 0,
            "quantidadeDespesas": 0,
            "parcial": inicio_grupo != cursor or fim_grupo != proximo,
        })
        cursor = proximo

    for transacao in payload.transacoes:
        data_utc = transacao.dataLancamento.astimezone(timezone.utc)
        if not (inicio_utc <= data_utc < fim_utc):
            continue
        if transacao.estado != "realizada" or transacao.tipo not in ("receita", "despesa"):
            continue

        data_local = transacao.dataLancamento.astimezone(fuso)
        for grupo in grupos:
            inicio_grupo_utc = datetime.fromisoformat(grupo["inicio"])
            fim_grupo_utc = datetime.fromisoformat(grupo["fimExclusivo"])
            if inicio_grupo_utc <= data_utc < fim_grupo_utc:
                campo_valor = "receitas" if transacao.tipo == "receita" else "despesas"
                campo_quantidade = (
                    "quantidadeReceitas" if transacao.tipo == "receita"
                    else "quantidadeDespesas"
                )
                grupo[campo_valor] += Decimal(transacao.valor)
                grupo[campo_quantidade] += 1
                break

    serie = []
    for grupo in grupos:
        receitas = grupo["receitas"]
        despesas = grupo["despesas"]
        serie.append({
            "inicio": grupo["inicio"],
            "fimExclusivo": grupo["fimExclusivo"],
            "rotulo": grupo["rotulo"],
            "receitas": _formatar(receitas),
            "despesas": _formatar(despesas),
            "saldo": _formatar(receitas - despesas),
            "quantidadeReceitas": grupo["quantidadeReceitas"],
            "quantidadeDespesas": grupo["quantidadeDespesas"],
            "parcial": grupo["parcial"],
        })

    return {"periodo": periodo_saida, "agrupamentos": serie}
