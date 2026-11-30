from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


def calcular_resumo_mes_especifico(transacoes_do_mes: List[Dict]) -> Dict[str, float]:
    """
    Calcula o total de receitas, despesas e saldo para uma lista de transações de um único mês.
    """
    total_receitas = 0.0
    total_despesas = 0.0

    for transacao in transacoes_do_mes:
        tipo = transacao.get("tipo", "").lower()
        valor = float(transacao.get("valor", 0.0))

        if tipo == "receita":
            total_receitas += valor
        elif tipo == "despesa":
            total_despesas += valor

    saldo = total_receitas - total_despesas

    return calcular_valor_transacoes(transacoes_do_mes)


def calcular_valor_transacoes(transacoes: List[Dict]) -> Dict[str, float]:
    # Garante que a lista não é None
    lista_tx = transacoes if transacoes is not None else []

    valor_receitas = sum(
        float(t.get("valor", 0))
        for t in lista_tx
        if t.get("tipo") == "receita" and t.get("pago") is True
    )

    valor_despesas = sum(
        float(t.get("valor", 0))
        for t in lista_tx
        if t.get("tipo") == "despesa" and t.get("pago") is True
    )

    valor_receitas_futuras = sum(
        float(t.get("valor", 0))
        for t in lista_tx
        if t.get("tipo") == "receita" and t.get("pago") is False
    )

    valor_despesas_futuras = sum(
        float(t.get("valor", 0))
        for t in lista_tx
        if t.get("tipo") == "despesa" and t.get("pago") is False
    )

    balanco = valor_receitas - valor_despesas
    projecao = balanco + (valor_receitas_futuras - valor_despesas_futuras)

    return {
        "valorReceitas": round(valor_receitas, 2),
        "valorReceitasFuturas": round(valor_receitas_futuras, 2),
        "valorDespesas": round(valor_despesas, 2),
        "valorDespesasFuturas": round(valor_despesas_futuras, 2),
        "balanco": round(balanco, 2),
        "projecao": round(projecao, 2),
    }


def agrupar_por_categoria(
    transacoes: List[Any],
    categorias: List[Any]
) -> List[Dict[str, Any]]:
    # Cria um dicionário rápido para buscar a cor da categoria por ID (suportando Pydantic ou Dict)
    cor_por_id = {}
    for cat in (categorias if categorias is not None else []):
        if hasattr(cat, "get"):
            cat_id = cat.get("id")
            cat_cor = cat.get("cor")
        else:
            cat_id = getattr(cat, "id", None)
            cat_cor = getattr(cat, "cor", None)
        if cat_id is not None:
            cor_por_id[cat_id] = cat_cor

    categorias_map = {}

    for transacao in (transacoes if transacoes is not None else []):
        # Suporta tanto dicionários quanto objetos Pydantic/Classes para transações
        if hasattr(transacao, "get"):
            categoria_id = transacao.get("categoriaId")
            categoria_nome = transacao.get("categoria")
            valor = float(transacao.get("valor", 0.0))
            tipo = transacao.get("tipo")
        else:
            categoria_id = getattr(transacao, "categoriaId", None)
            categoria_nome = getattr(transacao, "categoria", None)
            valor = float(getattr(transacao, "valor", 0.0))
            tipo = getattr(transacao, "tipo", None)

        if not categoria_id:
            continue

        if categoria_id not in categorias_map:
            categorias_map[categoria_id] = {
                "id": categoria_id,
                "nome": categoria_nome,
                "valor": valor,
                "cor": cor_por_id.get(categoria_id),
                "tipo": tipo,
            }
        else:
            categorias_map[categoria_id]["valor"] += valor

    for cat_resumo in categorias_map.values():
        cat_resumo["valor"] = round(cat_resumo["valor"], 2)

    return list(categorias_map.values())


def total_categorias_ultimos_meses(
    transacoes_agrupadas: Dict[str, List[Dict]],
    categorias: Optional[List[Any]] = None,
    n_meses: int = 6
) -> List[Dict[str, Any]]:
    """
    Retorna um array com os últimos N meses, onde cada objeto contém
    o mês e o resumo das categorias daquele mês específico.
    Perfeito para acompanhar a variação mês a mês.
    """
    # 1. Pega as chaves dos meses ordenadas cronologicamente
    meses_ordenados = sorted(transacoes_agrupadas.keys())

    # 2. Seleciona apenas os últimos N meses
    ultimos_meses = meses_ordenados[-n_meses:]

    resultado = []

    # 3. Itera sobre cada mês para isolar os dados individualmente
    for mes in ultimos_meses:
        transacoes_mes = transacoes_agrupadas.get(mes, [])

        # Agrupa as categorias apenas para este mês específico
        if categorias is not None:
            categorias_mes = agrupar_por_categoria(transacoes_mes, categorias)
        else:
            categorias_mes = agrupar_por_categoria(transacoes_mes)

        # Adiciona o objeto estruturado para o array final
        resultado.append({
            "mes": mes,
            "categorias": categorias_mes
        })

    return resultado
