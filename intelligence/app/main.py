# app/main.py
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database.conection import SessionLocal
from app.routes import relatorio, testes

app = FastAPI(
    title="API Financeira Python",
    description="Microserviço para análise financeira",
    version="1.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Dependência do banco
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Rotas ativas
# As rotas antigas de previsão foram desacopladas da aplicação.
# O módulo de regressão permanece no projeto para uso explícito futuro.
app.include_router(testes.router)
app.include_router(relatorio.router)


@app.get("/")
def read_root():
    return {"message": "API Financeira Online no Render!"}


@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "api-financeira"}


# Adicione para debug
if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
