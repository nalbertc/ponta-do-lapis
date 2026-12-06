import os

from fastapi.concurrency import run_in_threadpool
from openai import OpenAI

client = OpenAI(
    api_key="",
    base_url="https://api.groq.com/openai/v1"
)


async def perguntar_llm(prompt: str) -> str:
    """
    Envia prompt para LLM (Groq) de forma segura e compatível com FastAPI.
    """

    def call_llm():
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {
                    "role": "system",
                    "content": "Você é um analista financeiro especialista em finanças pessoais."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.3,
            max_tokens=1000
        )

        return response.choices[0].message.content

    return await run_in_threadpool(call_llm)
