from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, TypedDict
from zoneinfo import ZoneInfo

from sqlalchemy import and_
from sqlalchemy.orm import Session, joinedload

from app.models.index import (Agendamento, ClassificacaoMovimentacao, Conta,
                              Transacao)
from app.utils.calcular_proxima_execucao import calcular_proxima_execucao
from app.utils.calcular_tags import TagsEssenciais, calcular_tags

BRASILIA = ZoneInfo("America/Sao_Paulo")


class TransacaoFormatada(TypedDict):
    id: str
    descricao: str
    tipo: str
    valor: float
    pago: bool
    categoriaId: str
    categoria: str
    dataLancamento: datetime
    classificacao: Optional[ClassificacaoMovimentacao]
    usuarioId: str
    contaId: str
    contaDestinoId: Optional[str]
    transacaoOrigem: str
    frequencia: Optional[str]
    origem: str
    pagarAte: Optional[datetime]


def calcular_numero_parcela(
    agendamento_id: str,
    data_execucao: datetime,
    data_primeira_parcela: datetime,
    frequencia: Optional[str]
) -> int:
    """Calcula o número da parcela baseado na frequência"""
    if not frequencia:
        return 1

    from dateutil.relativedelta import relativedelta

    if frequencia == "DIARIA":
        diferenca = (data_execucao - data_primeira_parcela).days
        return diferenca + 1

    elif frequencia == "SEMANAL":
        diferenca = (data_execucao - data_primeira_parcela).days // 7
        return diferenca + 1

    elif frequencia == "QUINZENAL":
        dias = (data_execucao - data_primeira_parcela).days
        return dias // 15 + 1

    elif frequencia == "MENSAL":
        anos = data_execucao.year - data_primeira_parcela.year
        meses = data_execucao.month - data_primeira_parcela.month
        return anos * 12 + meses + 1

    elif frequencia == "BIMESTRAL":
        anos = data_execucao.year - data_primeira_parcela.year
        meses = data_execucao.month - data_primeira_parcela.month
        total_meses = anos * 12 + meses
        return total_meses // 2 + 1

    elif frequencia == "TRIMESTRAL":
        anos = data_execucao.year - data_primeira_parcela.year
        meses = data_execucao.month - data_primeira_parcela.month
        total_meses = anos * 12 + meses
        return total_meses // 3 + 1

    elif frequencia == "SEMESTRAL":
        anos = data_execucao.year - data_primeira_parcela.year
        meses = data_execucao.month - data_primeira_parcela.month
        total_meses = anos * 12 + meses
        return total_meses // 6 + 1

    elif frequencia == "ANUAL":
        return data_execucao.year - data_primeira_parcela.year + 1

    else:
        return 1


def calcular_data_pagamento_simples(
    data_lancamento: datetime,
    conta: Conta
) -> Optional[datetime]:
    """Calcula data de pagamento para cartão de crédito"""
    if not conta or not conta.ehCartao or not conta.diaFechaFatura or not conta.diaPagamentoCartao:
        return None

    dia_compra = data_lancamento.day
    dia_fechamento = conta.diaFechaFatura
    dia_pagamento = conta.diaPagamentoCartao

    def criar_data_segura(ano: int, mes: int, dia_desejado: int) -> datetime:
        """Cria data segura considerando último dia do mês"""
        # Primeiro dia do mês
        data = datetime(ano, mes, 1, 12, 0, 0, 0)

        # Último dia do mês
        if mes == 12:
            ultimo_dia = datetime(ano + 1, 1, 1) - timedelta(days=1)
        else:
            ultimo_dia = datetime(ano, mes + 1, 1) - timedelta(days=1)

        # Ajusta para não passar do último dia
        dia_ajustado = min(dia_desejado, ultimo_dia.day)
        data = data.replace(day=dia_ajustado)
        return data

    # 1. Determinar data de fechamento
    mes_fechamento = data_lancamento.month
    ano_fechamento = data_lancamento.year

    if dia_compra > dia_fechamento:
        mes_fechamento += 1
        if mes_fechamento > 12:
            mes_fechamento = 1
            ano_fechamento += 1

    data_fechamento = criar_data_segura(
        ano_fechamento, mes_fechamento, dia_fechamento)

    # 2. Determinar data de pagamento
    mes_pagamento = mes_fechamento
    ano_pagamento = ano_fechamento

    if dia_pagamento <= dia_fechamento:
        mes_pagamento += 1
        if mes_pagamento > 12:
            mes_pagamento = 1
            ano_pagamento += 1

    data_pagamento = criar_data_segura(
        ano_pagamento, mes_pagamento, dia_pagamento)

    return data_pagamento


def get_transacoes_periodo(
    db: Session,
    usuario_id: str,
    # data_inicio: Optional[datetime] = None,
    # data_fim: Optional[datetime] = None,
) -> List[TransacaoFormatada]:

    # now = datetime.now(BRASILIA)

    # Define datas padrão se não informadas
    # if not data_inicio:
    #     data_inicio = datetime(now.year, 1, 1, 0, 0, 0)
    # if not data_fim:
    #     data_fim = now

    resultado: List[TransacaoFormatada] = []

    # -----------------------------------------------------
    # 🔹 1. TRANSACOES DO PERÍODO
    # -----------------------------------------------------
    transacoes = (
        db.query(Transacao)
        .filter(
            and_(
                Transacao.usuarioId == usuario_id,
                # Transacao.dataLancamento >= data_inicio,
                # Transacao.dataLancamento <= data_fim,
            )
        )
        .options(
            joinedload(Transacao.categoria),
            joinedload(Transacao.agendamentos),
            joinedload(Transacao.conta)
        )
        .all()
    )

    for t in transacoes:
        quant_parcelas = 0
        if t.agendamentos and len(t.agendamentos) > 0:
            ag = t.agendamentos[0]
            if ag.repetirAte:
                quant_parcelas = calcular_numero_parcela(
                    ag.id,
                    ag.repetirAte,
                    t.dataLancamento,
                    ag.frequencia
                )

        descricao = t.descricao
        if t.agendamentos and len(t.agendamentos) > 0:
            descricao = f"{t.descricao} 1"
            if t.agendamentos[0].repetirAte:
                descricao += f"/{quant_parcelas}"
            else:
                descricao += "x"

        # Calcular data de pagamento se for cartão
        pagar_ate = None
        if t.conta:
            pagar_ate = calcular_data_pagamento_simples(
                t.dataLancamento, t.conta)

        resultado.append({
            "id": t.id,
            "descricao": descricao,
            "tipo": t.tipo,
            "valor": float(t.valor),
            "pago": t.pago,
            "categoriaId": t.categoria.id if t.categoria else "",
            "categoria": t.categoria.nome if t.categoria else "",
            "dataLancamento": t.dataLancamento,
            "classificacao": t.classificacao,
            "pagarAte": pagar_ate or t.pagarAte,
            "usuarioId": t.usuarioId,
            "contaId": t.contaId,
            "contaDestinoId": t.contaDestinoId,
            "transacaoOrigem": t.id,
            "frequencia": None,
            "origem": "transacao"
        })

    # -----------------------------------------------------
    # 🔹 2. AGENDAMENTOS
    # -----------------------------------------------------
    agendamentos = (
        db.query(Agendamento)
        .join(Agendamento.transacao)
        .filter(
            and_(
                Agendamento.transacao.has(Transacao.usuarioId == usuario_id),
                # Agendamento.proximaExecucao >= data_inicio,
                # Agendamento.proximaExecucao <= data_fim,
            )
        )
        .order_by(Agendamento.proximaExecucao.asc())
        .options(
            joinedload(Agendamento.transacao).joinedload(Transacao.categoria),
            joinedload(Agendamento.transacao).joinedload(Transacao.conta)
        )
        .all()
    )

    for ag in agendamentos:
        primeira_parcela = ag.transacao.dataLancamento
        numero_parcela = calcular_numero_parcela(
            ag.id,
            ag.proximaExecucao,
            primeira_parcela,
            ag.frequencia
        )

        quant_parcelas = 0
        if ag.repetirAte:
            quant_parcelas = calcular_numero_parcela(
                ag.id,
                ag.repetirAte,
                primeira_parcela,
                ag.frequencia
            )

        descricao = f"{ag.transacao.descricao} {numero_parcela}"
        if ag.repetirAte:
            descricao += f"/{quant_parcelas}"
        else:
            descricao += "x"

        # Calcular data de pagamento se for cartão
        pagar_ate = None
        if ag.transacao.conta:
            pagar_ate = calcular_data_pagamento_simples(
                ag.proximaExecucao, ag.transacao.conta)

        resultado.append({
            "id": ag.id,
            "descricao": descricao,
            "tipo": ag.transacao.tipo,
            "valor": float(ag.transacao.valor),
            "pago": ag.pago,
            "categoriaId": ag.transacao.categoria.id if ag.transacao.categoria else "",
            "categoria": ag.transacao.categoria.nome if ag.transacao.categoria else "",
            "dataLancamento": ag.proximaExecucao,
            "classificacao": ag.transacao.classificacao,
            "pagarAte": pagar_ate or ag.pagarAte,
            "usuarioId": ag.transacao.usuarioId,
            "contaId": ag.transacao.contaId,
            "contaDestinoId": ag.transacao.contaDestinoId,
            "frequencia": ag.frequencia,
            "transacaoOrigem": ag.transacao.id,
            "origem": "agendamento"
        })

    # -----------------------------------------------------
    # 🔹 3. PROJEÇÕES FUTURAS
    # -----------------------------------------------------
    projecoes = (
        db.query(Agendamento)
        .join(Agendamento.transacao)
        .filter(
            and_(
                Agendamento.transacao.has(Transacao.usuarioId == usuario_id),
                Agendamento.repetirAte >= data_inicio,
                Agendamento.proximaExecucao <= data_fim,
                Agendamento.proximoAgendamentoId == None,
            )
        )
        .options(
            joinedload(Agendamento.transacao).joinedload(Transacao.categoria),
            joinedload(Agendamento.transacao).joinedload(Transacao.conta)
        )
        .all()
    )

    for ag in projecoes:
        # Começa DEPOIS da próxima execução real
        data_execucao = calcular_proxima_execucao(
            ag.frequencia, ag.proximaExecucao)

        repetir_ate = ag.repetirAte
        primeira_parcela = ag.transacao.dataLancamento

        quant_parcelas = calcular_numero_parcela(
            ag.id,
            repetir_ate,
            primeira_parcela,
            ag.frequencia
        )

        while data_execucao <= repetir_ate and data_execucao <= data_fim:
            if data_execucao >= data_inicio:
                numero_parcela = calcular_numero_parcela(
                    ag.id,
                    data_execucao,
                    primeira_parcela,
                    ag.frequencia
                )

                # Calcular data de pagamento se for cartão
                pagar_ate = None
                if ag.transacao.conta:
                    pagar_ate = calcular_data_pagamento_simples(
                        data_execucao, ag.transacao.conta)

                resultado.append({
                    "id": f"proj-{ag.id}-{int(data_execucao.timestamp())}",
                    "descricao": f"{ag.transacao.descricao} {numero_parcela}/{quant_parcelas}",
                    "tipo": ag.transacao.tipo,
                    "valor": float(ag.valor) if ag.valor else float(ag.transacao.valor),
                    "pago": False,
                    "usuarioId": usuario_id,
                    "categoria": ag.transacao.categoria.nome if ag.transacao.categoria else "",
                    "categoriaId": ag.transacao.categoria.id if ag.transacao.categoria else "",
                    "dataLancamento": data_execucao,
                    "classificacao": ag.transacao.classificacao,
                    "pagarAte": pagar_ate,
                    "contaId": ag.transacao.contaId,
                    "contaDestinoId": ag.transacao.contaDestinoId,
                    "frequencia": ag.frequencia,
                    "transacaoOrigem": ag.id,
                    "origem": "projecao"
                })

            data_execucao = calcular_proxima_execucao(
                ag.frequencia, data_execucao)

    return resultado
