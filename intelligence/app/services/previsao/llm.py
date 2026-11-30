import httpx


async def perguntar_llm(prompt: str):
    url = "http://localhost:11434/api/generate"

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(url, json={
                "model": "llama3",
                "prompt": prompt,
                "stream": False
            })

        return response.json()["response"]

    except httpx.ReadTimeout:
        return "LLM demorou muito para responder."
