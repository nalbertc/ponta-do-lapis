import json

from app.services.previsao.estruturacao import (dados_estruturados,
                                                resumir_previsao)
from app.services.previsao.llm_groq import perguntar_llm


def gerar_input_llm(dados):
    return {
        "resumo": dados["resumo"],
        "metricas": dados["metricas"],
        "tendencia": dados["tendencia"],
        "variacao": dados["variacao"],
        "risco": dados["risco"],
        "sazonalidade": dados["sazonalidade"],
        "previsao": dados["previsao"],
        "anomalias": dados["anomalias"]
    }


async def get_dados_persona():

    # dados já estruturados
    dados = dados_estruturados

    # reduz dados para LLM
    dados_llm = gerar_input_llm(dados)

    # transforma em JSON string
    dados_json = json.dumps(dados_llm, ensure_ascii=False)

    # prompt final
    prompt = f"""
Você é um consultor financeiro pessoal.

Analise os dados e gere um relatório útil e personalizado.

⚠️ Responda APENAS com JSON válido (sem ``` ou texto fora)

Formato:

{{
  "descritivo": "...",
  "diagnostico": "...",
  "preditivo": "...",
  "prescritivo": "..."
}}

REGRAS IMPORTANTES:

🔹 Seja específico
- Sempre conecte a análise aos dados fornecidos
- Cite valores quando fizer sentido
- Evite frases genéricas

🔹 Descritivo
- Explique a situação atual com base nos dados
- Mostre se está estável, melhorando ou piorando

🔹 Diagnóstico
- Explique claramente o que está causando a mudança
- Ex: queda de receita + aumento de despesa

🔹 Preditivo
- Use os valores previstos
- Mostre direção (queda, alta)
- Mostre impacto no saldo

🔹 Prescritivo (MUITO IMPORTANTE)
- Baseie-se diretamente no comportamento dos dados
- Ex: se despesas estão subindo → sugerir controle de gastos
- Ex: se saldo está caindo → sugerir proteger margem
- NÃO diga "ganhe mais dinheiro"
- NÃO dê conselhos genéricos
- NÃO invente números


🚫 PROIBIDO:
- respostas genéricas
- repetir frases padrão
- ignorar os dados
- Não use termos técnicos como "ISF", "variação percentual", "estrutura financeira"
- Prefira explicar com frases simples do dia a dia
- Pense que o usuário não entende finanças

Dados:
{dados_json}
"""

    # resposta = await perguntar_llm(prompt)

    return {
        "dados": dados,
        # "dados_llm": dados_llm,
        # "analise": resposta
    }
