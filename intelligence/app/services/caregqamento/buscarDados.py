from datetime import datetime, timedelta
from typing import TypedDict

from sqlalchemy import and_, or_
from sqlalchemy.orm import Session, joinedload

from app.models.index import Categoria, Transacao
from app.services.caregqamento.buscarTransacoesFormatadas import \
    get_transacoes_periodo


def get_transacoes_usuario(db: Session, usuario_id: str):
    transacoes = db.query(Transacao).filter(
        and_(
            Transacao.usuarioId == usuario_id,
            Transacao.tipo == "despesa",

        )
    ).options(joinedload(Transacao.categoria)) .all()

    return [{
            "id": t.id,
            "descricao": t.descricao,
            "valor": t.valor,
            "tipo": t.tipo,
            "pago": t.pago,
            "data": t.dataLancamento,
            "categoria": t.categoria.nome if t.categoria else None,
            "agendamentos": t.agendamentos,

            } for t in transacoes]


def get_transacoes_tratadas(db: Session, usuario_id: str):
    return get_transacoes_periodo(
        db, usuario_id)
