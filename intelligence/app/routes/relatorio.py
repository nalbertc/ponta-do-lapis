"""Endpoint autenticado para geração de relatórios financeiros analíticos."""

import os
import secrets

from fastapi import APIRouter, Header, HTTPException, status

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.categorias import calcular_despesas_por_categoria
from app.services.relatorio.comparacao import calcular_comparacao_periodos
from app.services.relatorio.comparacao_trimestres import calcular_comparacao_trimestres
from app.services.relatorio.evolucao import calcular_evolucao
from app.services.relatorio.evolucao_categorias import calcular_evolucao_categorias
from app.services.relatorio.indicadores import calcular_indicadores_financeiros
from app.services.relatorio.resumo import calcular_resumo_financeiro

router = APIRouter()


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
    status_code=status.HTTP_200_OK,
)
def gerar_relatorio_analitico(
    payload: PayloadRelatorioAnaliticoSchema,
    x_internal_token: str | None = Header(default=None, alias="X-Internal-Token"),
) -> dict:
    """Valida a chamada e executa os cálculos determinísticos do relatório."""
    validar_token_interno(x_internal_token)

    resumo = calcular_resumo_financeiro(payload)
    categorias = calcular_despesas_por_categoria(payload)
    comparacao = calcular_comparacao_periodos(payload)
    comparacao_trimestres = calcular_comparacao_trimestres(payload)
    evolucao = calcular_evolucao(payload)
    evolucao_categorias = calcular_evolucao_categorias(payload)
    indicadores = calcular_indicadores_financeiros(payload)

    return {
        "status": "concluido",
        "versaoContrato": payload.versaoContrato,
        "resumo": resumo,
        "categorias": categorias,
        "indicadores": indicadores,
        "comparacaoPeriodos": comparacao,
        "comparacaoTrimestres": comparacao_trimestres,
        "evolucao": evolucao,
        "evolucaoCategorias": evolucao_categorias,
    }
