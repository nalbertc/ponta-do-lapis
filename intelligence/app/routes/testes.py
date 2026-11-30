import os

import pandas as pd
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.conection import SessionLocal
from app.models.index import Categoria, PerfilFinanceiro, Usuario
from app.services.caregqamento.buscarCategorias import get_categorias_usuario
from app.services.caregqamento.buscarDados import get_transacoes_tratadas
from app.services.caregqamento.buscarValoresFormatadosMeses import \
    agrupar_transacoes_por_mes
from app.services.caregqamento.dadosMensais import (
    agrupar_por_categoria, calcular_resumo_mes_especifico,
    total_categorias_ultimos_meses)

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/usuarios")
def listar_usuarios(db: Session = Depends(get_db)):
    users = (
        db.query(Usuario)
        .all()
    )

    return users


@router.get("/teste/{usuario_id}")
def previsao(usuario_id: str, db: Session = Depends(get_db)):
    transacoes = get_transacoes_tratadas(db, usuario_id)
    categorias = get_categorias_usuario(usuario_id, db)

    transacoes_agrupadas = agrupar_transacoes_por_mes(transacoes)

    transacoes_abril = transacoes_agrupadas.get("2025-04", [])

    # 3. Calcula os dados apenas para esse mês
    resumo_abril = calcular_resumo_mes_especifico(transacoes_abril)

    categoriasAgrupadas = agrupar_por_categoria(transacoes_abril, categorias)

    variacao_categoria = total_categorias_ultimos_meses(
        transacoes_agrupadas, categorias)

    return resumo_abril, categoriasAgrupadas, variacao_categoria, categorias
