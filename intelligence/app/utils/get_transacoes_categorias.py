from collections import OrderedDict, defaultdict
from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, TypedDict
from zoneinfo import ZoneInfo

from sqlalchemy import and_, or_
from sqlalchemy.orm import Session, joinedload, with_loader_criteria

from app.models.index import Agendamento, Categoria, Conta, Transacao
from app.utils.calcular_proxima_execucao import calcular_proxima_execucao
from app.utils.calcular_tags import TagsEssenciais, calcular_tags

BRASILIA = ZoneInfo("America/Sao_Paulo")


class TransacaoTipo(TypedDict):
    id: str
    descricao: str
    tipo: str
    valor: float
    pago: bool
    categoriaId: str
    categoria: str
    dataLancamento: datetime
    usuarioId: str
    contaId: str
    contaDestinoId: Optional[str]
    # transacaoOrigem: str
    # frequencia: Optional[str]
    # origem: str
    pagarAte: Optional[datetime]

class CategoriaTipo(TypedDict):
    id: str
    descricao: str
    tipo: str
    nome: str
    usuarioId: str | None
    transacoes : List[TransacaoTipo]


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

    data_fechamento = criar_data_segura(ano_fechamento, mes_fechamento, dia_fechamento)

    # 2. Determinar data de pagamento
    mes_pagamento = mes_fechamento
    ano_pagamento = ano_fechamento

    if dia_pagamento <= dia_fechamento:
        mes_pagamento += 1
        if mes_pagamento > 12:
            mes_pagamento = 1
            ano_pagamento += 1

    data_pagamento = criar_data_segura(ano_pagamento, mes_pagamento, dia_pagamento)

    return data_pagamento

MESES = {
    1: "jan", 2: "fev", 3: "mar", 4: "abr",
    5: "mai", 6: "jun", 7: "jul", 8: "ago",
    9: "set", 10: "out", 11: "nov", 12: "dez"
}

MESES_INV = {v: k for k, v in MESES.items()}


def agrupar_transacoes_por_mes(transacoes):
    agrupado = defaultdict(list)

    # 1️⃣ Agrupa
    for t in transacoes:
        data = t.dataLancamento
        chave = f"{MESES[data.month]}/{data.year}"
        agrupado[chave].append(t)

    # 2️⃣ Ordena cronologicamente
    ordenado = OrderedDict(
        sorted(
            agrupado.items(),
            key=lambda item: (
                int(item[0].split("/")[1]),            # ano
                MESES_INV[item[0].split("/")[0]]        # mês
            )
        )
    )

    return dict(ordenado)



def get_transacoes_categoria(
    db: Session,
    usuario_id: str,
    categoria_id: str,
    data_inicio: Optional[datetime] = None,
    data_fim: Optional[datetime] = None,
) -> List[CategoriaTipo] :

    now = datetime.now(BRASILIA)

    # Define datas padrão se não informadas
    if not data_inicio:
        data_inicio = datetime(now.year, 1, 1, 0, 0, 0)
    if not data_fim:
        data_fim = now

    # todas as categorias e transações do usuário
    # categorias = (
    # db.query(Categoria)
    # .filter(
    #     or_(
    #         Categoria.usuarioId == usuario_id,
    #         Categoria.usuarioId.is_(None)
    #     )
    # )
    # .options(
    #     joinedload(Categoria.transacoes),
    #     with_loader_criteria(
    #         Transacao,
    #         Transacao.usuarioId == usuario_id,
    #         include_aliases=True
    #     )
    # )
    # .all())

    # categorias buscada por id
    categorias = (
    db.query(Categoria)
    .filter(
            Categoria.id == categoria_id,
    )
    .options(
        joinedload(Categoria.transacoes),
        with_loader_criteria(
            Transacao,
            Transacao.usuarioId == usuario_id,
            include_aliases=True
        )
    )
    .first())


    cat = {
        "id": categorias.id,
        "nome": categorias.nome,
        "tipo": categorias.tipo,
        "usuarioId" : categorias.usuarioId,
        "quantidade_transacoes" : len(categorias.transacoes),
        "transacoes": agrupar_transacoes_por_mes(categorias.transacoes)
    }

    return cat