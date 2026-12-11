"""Comparação do período solicitado com o período anterior equivalente."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema

_CENTAVO = Decimal("0.01")
_CEM = Decimal("100")


def _formatar(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _totais_no_intervalo(payload, inicio, fim) -> dict[str, Decimal]:
    totais = {"receitas": Decimal("0"), "despesas": Decimal("0")}
    for transacao in payload.transacoes:
        if not (inicio <= transacao.dataLancamento < fim):
            continue
        if transacao.estado != "realizada":
            continue
        if transacao.tipo not in ("receita", "despesa"):
            continue
        totais["receitas" if transacao.tipo == "receita" else "despesas"] += Decimal(
            transacao.valor
        )
    return totais


def _serializar_totais(totais: dict[str, Decimal]) -> dict[str, str]:
    receitas = totais["receitas"]
    despesas = totais["despesas"]
    return {
        "receitas": _formatar(receitas),
        "despesas": _formatar(despesas),
        "saldo": _formatar(receitas - despesas),
    }


def _variacao_absoluta(atual: Decimal, anterior: Decimal) -> str:
    return _formatar(atual - anterior)


def _variacao_percentual(atual: Decimal, anterior: Decimal) -> str | None:
    if anterior == 0:
        return "0.00" if atual == 0 else None
    return _formatar(((atual - anterior) / abs(anterior)) * _CEM)


def _somar_meses(data: datetime, quantidade: int) -> datetime:
    indice = data.year * 12 + data.month - 1 + quantidade
    ano, mes_zero_based = divmod(indice, 12)
    mes = mes_zero_based + 1
    if mes == 12:
        proximo_mes = datetime(ano + 1, 1, 1, tzinfo=data.tzinfo)
    else:
        proximo_mes = datetime(ano, mes + 1, 1, tzinfo=data.tzinfo)
    ultimo_dia = (proximo_mes - timedelta(days=1)).day
    return data.replace(year=ano, month=mes, day=min(data.day, ultimo_dia))


def _inicio_comparacao(payload, inicio_local: datetime, fim_atual_local: datetime,
                       fuso: ZoneInfo) -> tuple[datetime, datetime]:
    modalidade = payload.contexto.modalidade
    periodo_completo = payload.contexto.periodoCompleto

    if modalidade == "semanal":
        inicio_anterior = inicio_local - timedelta(days=7)
        fim_anterior = fim_atual_local - timedelta(days=7)
    elif modalidade == "mensal":
        inicio_anterior = _somar_meses(inicio_local, -1)
        if periodo_completo:
            fim_anterior = inicio_local
        else:
            fim_anterior = min(
                inicio_anterior + (fim_atual_local - inicio_local),
                inicio_local,
            )
    elif modalidade == "semestral":
        inicio_anterior = _somar_meses(inicio_local, -6)
        if periodo_completo:
            fim_anterior = inicio_local
        else:
            fim_anterior = min(
                inicio_anterior + (fim_atual_local - inicio_local),
                inicio_local,
            )
    else:
        duracao = (
            fim_atual_local.astimezone(timezone.utc)
            - inicio_local.astimezone(timezone.utc)
        )
        inicio_anterior_utc = inicio_local.astimezone(timezone.utc) - duracao
        return inicio_anterior_utc, inicio_local.astimezone(timezone.utc)

    return (
        inicio_anterior.astimezone(timezone.utc),
        fim_anterior.astimezone(timezone.utc),
    )


def calcular_comparacao_periodos(payload: PayloadRelatorioAnaliticoSchema) -> dict:
    """Compara períodos equivalentes, respeitando modalidade e acompanhamento.

    Acompanhamentos são limitados à referência temporal: dados posteriores à
    referência não entram na comparação. Semana compara os mesmos dias da semana
    anterior; mês e semestre comparam o mesmo trecho transcorrido do calendário
    anterior. Retrospectivas usam a unidade completa anterior. Personalizados
    comparam intervalos de duração equivalente.
    """
    periodo = payload.contexto.periodoSolicitado
    janela = payload.contexto.janelaAnalise
    fuso = ZoneInfo(payload.contexto.timeZone)
    inicio_local = periodo.inicio.astimezone(fuso)
    fim_solicitado_local = periodo.fimExclusivo.astimezone(fuso)

    if payload.contexto.tipoAnalise == "acompanhamento":
        referencia_local = payload.contexto.referencia.astimezone(fuso)
        fim_atual_local = min(fim_solicitado_local, referencia_local)
    else:
        fim_atual_local = fim_solicitado_local

    inicio_anterior, fim_anterior = _inicio_comparacao(
        payload, inicio_local, fim_atual_local, fuso
    )
    inicio_atual = periodo.inicio.astimezone(timezone.utc)
    fim_atual = fim_atual_local.astimezone(timezone.utc)

    periodos = {
        "atual": {
            "inicio": inicio_atual.isoformat(),
            "fimExclusivo": fim_atual.isoformat(),
        },
        "anterior": {
            "inicio": inicio_anterior.isoformat(),
            "fimExclusivo": fim_anterior.isoformat(),
        },
    }

    if (
        fim_atual <= inicio_atual
        or janela.inicio > inicio_anterior
        or janela.fimExclusivo < fim_atual
    ):
        return {
            "disponivel": False,
            "motivo": "janela_analise_insuficiente",
            "periodos": periodos,
        }

    atual = _totais_no_intervalo(payload, inicio_atual, fim_atual)
    anterior = _totais_no_intervalo(payload, inicio_anterior, fim_anterior)

    valores_atuais = {
        **atual,
        "saldo": atual["receitas"] - atual["despesas"],
    }
    valores_anteriores = {
        **anterior,
        "saldo": anterior["receitas"] - anterior["despesas"],
    }
    campos = ("receitas", "despesas", "saldo")

    return {
        "disponivel": True,
        "motivo": None,
        "periodos": periodos,
        "atual": _serializar_totais(atual),
        "anterior": _serializar_totais(anterior),
        "variacaoAbsoluta": {
            campo: _variacao_absoluta(valores_atuais[campo], valores_anteriores[campo])
            for campo in campos
        },
        "variacaoPercentual": {
            campo: _variacao_percentual(
                valores_atuais[campo], valores_anteriores[campo]
            )
            for campo in campos
        },
    }
