from fastapi import APIRouter, Depends
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session, joinedload

from app.models.index import Categoria, PerfilFinanceiro, Usuario


def get_categorias_usuario(usuario_id: str, db: Session):
    categorias = db.query(Categoria).filter(
        or_(
            Categoria.usuarioId == usuario_id,
            Categoria.usuarioId == None
        )).all()

    return categorias
