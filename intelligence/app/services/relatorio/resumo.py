"""Cálculo determinístico do resumo financeiro do período solicitado."""

from decimal import Decimal, ROUND_HALF_UP

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.periodo import fim_observado

_CENTAVO = Decimal("0.01")


def _formatar_valor(valor: Decimal) -> str:
    return str(valor.quantize(_CENTAVO, rounding=ROUND_HALF_UP))


def _totais_vazios() -> dict:
    return {
        "receitas": Decimal("0"),
        "despesas": Decimal("0"),
        "quantidadeReceitas": 0,
        "quantidadeDespesas": 0,
    }


def _adicionar(totais: dict, tipo: str, valor: Decimal) -> None:
    if tipo not in ("receita", "despesa"):
        return
    chave_valor = "receitas" if tipo == "receita" else "despesas"
    chave_quantidade = "quantidadeReceitas" if tipo == "receita" else "quantidadeDespesas"
    totais[chave_valor] += valor
    totais[chave_quantidade] += 1


def _serializar_totais(totais: dict) -> dict:
    receitas = totais["receitas"]
    despesas = totais["despesas"]
    return {
        "receitas": _formatar_valor(receitas),
        "despesas": _formatar_valor(despesas),
        "saldo": _formatar_valor(receitas - despesas),
        "quantidadeReceitas": totais["quantidadeReceitas"],
        "quantidadeDespesas": totais["quantidadeDespesas"],
    }


def calcular_resumo_financeiro(payload: PayloadRelatorioAnaliticoSchema) -> dict:
    """Calcula totais por estado, usando dataLancamento no intervalo [início, fim).

    Realizadas compõem o resumo efetivado. Despesas pendentes/atrasadas,
    ocorrências futuras e projeções ficam separadas. Receitas não realizadas
    também são exibidas separadamente. Transferências e ocorrências inativas
    não compõem os totais de receitas e despesas.
    """
    periodo = payload.contexto.periodoSolicitado
    fim_realizado = fim_observado(payload.contexto)
    realizadas = _totais_vazios()
    futuras = _totais_vazios()
    projecoes = _totais_vazios()
    despesas_pendentes = {
        "valorPendente": Decimal("0"),
        "quantidadePendente": 0,
        "valorAtrasado": Decimal("0"),
        "quantidadeAtrasada": 0,
    }
    receitas_nao_realizadas = Decimal("0")
    quantidade_receitas_nao_realizadas = 0
    quantidade_fora_periodo = 0

    for transacao in payload.transacoes:
        if not (periodo.inicio <= transacao.dataLancamento < periodo.fimExclusivo):
            quantidade_fora_periodo += 1
            continue

        valor = Decimal(transacao.valor)
        estado = transacao.estado

        if estado == "realizada":
            if transacao.dataLancamento < fim_realizado:
                _adicionar(realizadas, transacao.tipo, valor)
        elif estado == "pendente" and transacao.tipo == "despesa":
            despesas_pendentes["valorPendente"] += valor
            despesas_pendentes["quantidadePendente"] += 1
        elif estado == "atrasada" and transacao.tipo == "despesa":
            despesas_pendentes["valorAtrasado"] += valor
            despesas_pendentes["quantidadeAtrasada"] += 1
        elif estado == "futura":
            _adicionar(futuras, transacao.tipo, valor)
        elif estado == "projecao":
            _adicionar(projecoes, transacao.tipo, valor)
        elif estado == "nao_realizada" and transacao.tipo == "receita":
            receitas_nao_realizadas += valor
            quantidade_receitas_nao_realizadas += 1

    return {
        "periodo": {
            "inicio": periodo.inicio.isoformat(),
            "fimExclusivo": periodo.fimExclusivo.isoformat(),
        },
        "realizado": _serializar_totais(realizadas),
        "despesasPendentes": {
            "valorPendente": _formatar_valor(despesas_pendentes["valorPendente"]),
            "quantidadePendente": despesas_pendentes["quantidadePendente"],
            "valorAtrasado": _formatar_valor(despesas_pendentes["valorAtrasado"]),
            "quantidadeAtrasada": despesas_pendentes["quantidadeAtrasada"],
        },
        "futuro": _serializar_totais(futuras),
        "projecoes": _serializar_totais(projecoes),
        "receitasNaoRealizadas": {
            "valor": _formatar_valor(receitas_nao_realizadas),
            "quantidade": quantidade_receitas_nao_realizadas,
        },
        "quantidadeTransacoesForaPeriodo": quantidade_fora_periodo,
    }
