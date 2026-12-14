"""Regras temporais compartilhadas pelos cálculos do relatório."""

from datetime import datetime
from zoneinfo import ZoneInfo


def fim_observado(contexto) -> datetime:
    """Retorna o limite exclusivo dos dados observados no relatório.

    Retrospectivas usam o fim solicitado. Acompanhamentos são limitados
    à referência, sem ultrapassar o início do período.
    """
    periodo = contexto.periodoSolicitado
    if contexto.tipoAnalise != "acompanhamento":
        return periodo.fimExclusivo

    fuso = ZoneInfo(contexto.timeZone)
    inicio = periodo.inicio.astimezone(fuso)
    fim = periodo.fimExclusivo.astimezone(fuso)
    referencia = contexto.referencia.astimezone(fuso)
    return max(inicio, min(fim, referencia))
