"""Endpoint de recebimento do contrato analítico enviado pelo Node."""

import os
import secrets

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema

router = APIRouter()


class RespostaRecebimentoRelatorio(BaseModel):
    status: str
    versaoContrato: str
    quantidadeTransacoes: int


def validar_token_interno(token_recebido: str | None) -> None:
    token_configurado = os.getenv("RELATORIO_API_TOKEN")

    # Falha fechada: não habilita o endpoint enquanto o segredo não estiver
    # configurado no ambiente do serviço.
    if not token_configurado:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Autenticacao do relatorio nao configurada",
        )

    if not token_recebido or not secrets.compare_digest(
        token_recebido, token_configurado
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token interno invalido",
        )


@router.post(
    "/relatorio-analitico",
    response_model=RespostaRecebimentoRelatorio,
    status_code=status.HTTP_202_ACCEPTED,
)
def receber_relatorio_analitico(
    payload: PayloadRelatorioAnaliticoSchema,
    x_internal_token: str | None = Header(default=None, alias="X-Internal-Token"),
) -> RespostaRecebimentoRelatorio:
    validar_token_interno(x_internal_token)

    # Nesta etapa, apenas validamos e confirmamos o recebimento.
    # A análise será implementada em um serviço separado na próxima etapa.
    return RespostaRecebimentoRelatorio(
        status="recebido",
        versaoContrato=payload.versaoContrato,
        quantidadeTransacoes=len(payload.transacoes),
    )
