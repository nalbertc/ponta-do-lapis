import os

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import sessionmaker

# Só carrega .env localmente, no Vercel usa variáveis de ambiente
if os.path.exists('.env'):
    load_dotenv()

# Para Vercel, use a variável de ambiente diretamente
DATABASE_URL = os.environ.get('DATABASE_URL')

# Se a URL vier com "postgresql://", converte para "postgresql+psycopg2://"
if DATABASE_URL and DATABASE_URL.startswith('postgresql://'):
    DATABASE_URL = DATABASE_URL.replace('postgresql://', 'postgresql+psycopg2://', 1)

print(f"🔗 Tentando conectar com: {DATABASE_URL.split('@')[1] if DATABASE_URL and '@' in DATABASE_URL else 'URL não disponível'}")

try:
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_recycle=300,
        # Configurações para Vercel
        connect_args={
            "keepalives": 1,
            "keepalives_idle": 30,
            "keepalives_interval": 10,
            "keepalives_count": 5,
        }
    )

    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    # Teste de conexão mais robusto
    with engine.connect() as conn:
        result = conn.execute(text("SELECT version();"))
        db_version = result.fetchone()[0]
        print(f"✅ Conexão com o banco OK: {db_version}")

    print("🚀 Função executada com sucesso!")

except SQLAlchemyError as e:
    print(f"❌ Erro de banco de dados: {e}")
    raise
except Exception as e:
    print(f"💥 Erro inesperado: {e}")
    raise