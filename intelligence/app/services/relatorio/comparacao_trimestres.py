"""Comparação dos dois trimestres de um relatório semestral."""

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema

_CENTAVO = Decimal("0.01")
_CEM = Decimal("100")


def _formatar(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _somar_meses(inicio: datetime, quantidade: int) -> datetime:
    indice = inicio.year * 12 + inicio.month - 1 + quantidade
    ano, mes_zero = divmod(indice, 12)
    return datetime(ano, mes_zero + 1, 1, tzinfo=inicio.tzinfo)


def _totais(payload, inicio: datetime, fim: datetime) -> dict[str, Decimal]:
    resultado = {"receitas": Decimal("0"), "despesas": Decimal("0")}
    inicio_utc = inicio.astimezone(timezone.utc)
    fim_utc = fim.astimezone(timezone.utc)

    for transacao in payload.transacoes:
        data = transacao.dataLancamento.astimezone(timezone.utc)
        if not (inicio_utc <= data < fim_utc):
            continue
        if transacao.estado != "realizada" or transacao.tipo not in ("receita", "despesa"):
            continue
        campo = "receitas" if transacao.tipo == "receita" else "despesas"
        resultado[campo] += Decimal(transacao.valor)
    return resultado


def _serializar(totais: dict[str, Decimal]) -> dict[str, str]:
    receitas = totais["receitas"]
    despesas = totais["despesas"]
    return {
        "receitas": _formatar(receitas),
        "despesas": _formatar(despesas),
        "saldo": _formatar(receitas - despesas),
    }


def _variacao_percentual(atual: Decimal, anterior: Decimal) -> str | None:
    if anterior == 0:
        return "0.00" if atual == 0 else None
    return _formatar((atual - anterior) / abs(anterior) * _CEM)


def _indisponivel(motivo: str, periodos: dict | None = None) -> dict:
    return {
        "disponivel": False,
        "motivo": motivo,
        "periodos": periodos,
    }


def calcular_comparacao_trimestres(payload: PayloadRelatorioAnaliticoSchema) -> dict:
    """Compara Q2 com Q1 no mesmo semestre, sem misturar períodos parciais.

    Em acompanhamento no primeiro trimestre não há trimestre anterior dentro
    do semestre. No segundo trimestre, compara-se o trecho transcorrido de Q2
    com o mesmo intervalo de Q1. Retrospectivas comparam ambos completos.
    """
    contexto = payload.contexto
    if contexto.modalidade != "semestral":
        return _indisponivel("modalidade_nao_semestral")

    fuso = ZoneInfo(contexto.timeZone)
    inicio_periodo = contexto.periodoSolicitado.inicio.astimezone(fuso)
    fim_periodo = contexto.periodoSolicitado.fimExclusivo.astimezone(fuso)
    inicio_semestre = datetime(
        inicio_periodo.year,
        1 if inicio_periodo.month <= 6 else 7,
        1,
        tzinfo=fuso,
    )
    inicio_q1 = inicio_semestre
    inicio_q2 = _somar_meses(inicio_semestre, 3)
    fim_semestre = _somar_meses(inicio_semestre, 6)
    fim_q1 = inicio_q2
    fim_q2 = fim_semestre

    if inicio_periodo != inicio_semestre or fim_periodo != fim_semestre:
        return _indisponivel("periodo_semestral_invalido")

    parcial = contexto.tipoAnalise == "acompanhamento"
    if parcial:
        referencia = contexto.referencia.astimezone(fuso)
        if referencia <= inicio_q2:
            return _indisponivel("primeiro_trimestre_em_andamento")
        fim_q2_analisado = min(referencia, fim_q2, fim_periodo)
        duracao_q2 = fim_q2_analisado - inicio_q2
        fim_q1_analisado = inicio_q1 + duracao_q2
    else:
        fim_q1_analisado = fim_q1
        fim_q2_analisado = fim_q2

    periodos = {
        "trimestre1": {
            "inicio": inicio_q1.astimezone(timezone.utc).isoformat(),
            "fimExclusivo": fim_q1_analisado.astimezone(timezone.utc).isoformat(),
        },
        "trimestre2": {
            "inicio": inicio_q2.astimezone(timezone.utc).isoformat(),
            "fimExclusivo": fim_q2_analisado.astimezone(timezone.utc).isoformat(),
        },
    }

    janela_inicio = contexto.janelaAnalise.inicio.astimezone(timezone.utc)
    janela_fim = contexto.janelaAnalise.fimExclusivo.astimezone(timezone.utc)
    if (
        fim_q2_analisado <= inicio_q2
        or janela_inicio > inicio_q1.astimezone(timezone.utc)
        or janela_fim < fim_q2_analisado.astimezone(timezone.utc)
    ):
        return _indisponivel("janela_analise_insuficiente", periodos)

    totais_q1 = _totais(payload, inicio_q1, fim_q1_analisado)
    totais_q2 = _totais(payload, inicio_q2, fim_q2_analisado)
    valores_q1 = {
        **totais_q1,
        "saldo": totais_q1["receitas"] - totais_q1["despesas"],
    }
    valores_q2 = {
        **totais_q2,
        "saldo": totais_q2["receitas"] - totais_q2["despesas"],
    }
    campos = ("receitas", "despesas", "saldo")

    return {
        "disponivel": True,
        "motivo": None,
        "parcial": parcial,
        "periodos": periodos,
        "trimestre1": _serializar(totais_q1),
        "trimestre2": _serializar(totais_q2),
        "variacaoAbsoluta": {
            campo: _formatar(valores_q2[campo] - valores_q1[campo])
            for campo in campos
        },
        "variacaoPercentual": {
            campo: _variacao_percentual(valores_q2[campo], valores_q1[campo])
            for campo in campos
        },
    }
