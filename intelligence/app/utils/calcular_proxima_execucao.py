from datetime import datetime, timedelta

from dateutil.relativedelta import relativedelta

from app.models.index import Repeticao


def calcular_proxima_execucao(frequencia: str, data: datetime) -> datetime:
    match frequencia:
        case Repeticao.DIARIA:
            return data + timedelta(days=1)
        case Repeticao.SEMANAL:
            return data + timedelta(weeks=1)
        case Repeticao.MENSAL:
            return data + relativedelta(months=1)
        case Repeticao.ANUAL:
            return data + relativedelta(years=1)
        case _:
            raise ValueError(f"Frequência desconhecida: {frequencia}")