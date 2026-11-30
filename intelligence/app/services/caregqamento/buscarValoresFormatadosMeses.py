from collections import defaultdict
from datetime import datetime, timezone
from typing import Dict, List, Optional, TypedDict


def agrupar_transacoes_por_mes(transacoes: List[Dict]) -> Dict[str, List[Dict]]:
    """
    Agrupa transações por mês ('YYYY-MM') tratando conversões de data
    e prevenindo distorções de fuso horário.
    """
    agrupado = defaultdict(list)

    for transacao in transacoes:
        data_bruta = transacao["dataLancamento"]

        # 1. Conversão segura para objeto datetime
        if isinstance(data_bruta, str):
            # Substitui 'Z' por '+00:00' para compatibilidade do fromisoformat se houver UTC
            data_str = data_bruta.replace("Z", "+00:00")
            data_dt = datetime.fromisoformat(data_str)
        elif isinstance(data_bruta, datetime):
            data_dt = data_bruta
        else:
            continue

        # 2. Tratamento de Timestamp e Fuso Horário
        # Se as datas possuírem timezone diferente e houver risco de virada de mês
        # (ex: 31/12 23:00 UTC virando 01/01 no fuso local), normalize para UTC ou para o fuso do usuário:
        if data_dt.tzinfo is not None:
            # Padroniza para UTC para evitar deslocamentos indesejados
            data_dt = data_dt.astimezone(timezone.utc)

        # 3. Geração da chave do mês ('YYYY-MM')
        chave_mes = data_dt.strftime("%Y-%m")

        # Garante que a transação salve a data já convertida
        tx_formatada = transacao.copy()
        tx_formatada["dataLancamento"] = data_dt

        agrupado[chave_mes].append(tx_formatada)

    return dict(agrupado)
