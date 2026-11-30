import os

import pandas as pd
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.database.conection import SessionLocal
from app.services.intelligense.dados import gerar_dados
from app.services.previsao.index import get_dados_persona

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/previsao")
async def previsao():
    return await get_dados_persona()


@router.get("/dados")
async def previsao():
    return gerar_dados()
