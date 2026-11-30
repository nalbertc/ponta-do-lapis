# api/index.py
import logging
import os
import sys

# Adiciona o diretório app ao path do Python
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app.main import app

# Handler para Vercel - IMPORTANTE: use o app diretamente
handler = app

logging.basicConfig(level=logging.DEBUG)

print("=== DEBUG: Python Path ===")
for path in sys.path:
    print(path)