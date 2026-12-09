"""Comparação do período solicitado com o período imediatamente anterior."""

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema

_CENTAVO = Decimal("0.01")
_CEM = Decimal("100")


def _formatar(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _totais_no_intervalo(payload, inicio, fim) -> dict[str, Decimal]:
    totais = {
        "receitas": Decimal("0"),
        "despesas": Decimal("0"),
    }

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
    # Percentual sobre base zero é matematicamente indefinido.
    if anterior == 0:
        return "0.00" if atual == 0 else None
    return _formatar(((atual - anterior) / abs(anterior)) * _CEM)


def calcular_comparacao_periodos(payload: PayloadRelatorioAnaliticoSchema) -> dict:
    """Compara realizados com o intervalo calendário anterior equivalente.

    Períodos alinhados a meses completos usam os meses-calendário anteriores.
    Outros intervalos usam a mesma duração exata. O intervalo anterior termina
    exatamente no início do período solicitado.
    A comparação só é disponibilizada quando a janela de análise cobre todo
    esse intervalo; ausência de cobertura não é interpretada como valor zero.
    """
    periodo = payload.contexto.periodoSolicitado
    janela = payload.contexto.janelaAnalise
    fuso = ZoneInfo(payload.contexto.timeZone)
    inicio_local = periodo.inicio.astimezone(fuso)
    fim_local = periodo.fimExclusivo.astimezone(fuso)

    inicio_em_mes = (
        inicio_local.day == 1
        and inicio_local.hour == 0
        and inicio_local.minute == 0
        and inicio_local.second == 0
        and inicio_local.microsecond == 0
    )
    fim_em_mes = (
        fim_local.day == 1
        and fim_local.hour == 0
        and fim_local.minute == 0
        and fim_local.second == 0
        and fim_local.microsecond == 0
    )

    if inicio_em_mes and fim_em_mes:
        quantidade_meses = (
            (fim_local.year - inicio_local.year) * 12
            + fim_local.month - inicio_local.month
        )
        indice_mes_anterior = (
            inicio_local.year * 12 + inicio_local.month - 1 - quantidade_meses
        )
        ano_anterior, mes_zero_based = divmod(indice_mes_anterior, 12)
        inicio_anterior_local = datetime(
            ano_anterior, mes_zero_based + 1, 1, tzinfo=fuso
        )
        inicio_anterior = inicio_anterior_local.astimezone(timezone.utc)
    else:
        duracao = periodo.fimExclusivo - periodo.inicio
        inicio_anterior = periodo.inicio - duracao

    fim_anterior = periodo.inicio

    periodos = {
        "atual": {
            "inicio": periodo.inicio.isoformat(),
            "fimExclusivo": periodo.fimExclusivo.isoformat(),
        },
        "anterior": {
            "inicio": inicio_anterior.isoformat(),
            "fimExclusivo": fim_anterior.isoformat(),
        },
    }

    if (
        janela.inicio > inicio_anterior
        or janela.fimExclusivo < periodo.fimExclusivo
    ):
        return {
            "disponivel": False,
            "motivo": "janela_analise_insuficiente",
            "periodos": periodos,
        }

    atual = _totais_no_intervalo(
        payload, periodo.inicio, periodo.fimExclusivo
    )
    anterior = _totais_no_intervalo(payload, inicio_anterior, fim_anterior)

    campos = ("receitas", "despesas", "saldo")
    valores_atuais = {
        **atual,
        "saldo": atual["receitas"] - atual["despesas"],
    }
    valores_anteriores = {
        **anterior,
        "saldo": anterior["receitas"] - anterior["despesas"],
    }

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
