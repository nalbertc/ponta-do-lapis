import os
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routes.relatorio import router


def payload_valido():
    return {
        "versaoContrato": "1.0",
        "contexto": {
            "periodoSolicitado": {
                "inicio": "2026-01-01T00:00:00.000Z",
                "fimExclusivo": "2026-02-01T00:00:00.000Z",
            },
            "janelaAnalise": {
                "inicio": "2025-02-01T00:00:00.000Z",
                "fimExclusivo": "2026-02-01T00:00:00.000Z",
            },
            "timeZone": "America/Sao_Paulo",
            "referencia": "2026-02-01T12:00:00.000Z",
        },
        "transacoes": [
            {
                "id": "transacao-1",
                "origem": "transacao",
                "tipo": "despesa",
                "valor": "125.50",
                "dataLancamento": "2026-01-15T12:00:00.000Z",
                "vencimento": "2026-01-20T12:00:00.000Z",
                "estado": "realizada",
                "categoriaId": "categoria-1",
                "categoria": "Alimentação",
            }
        ],
    }


class TestEndpointRelatorioAnalitico(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(router)
        self.client = TestClient(app)

    def test_recebe_payload_valido_com_token(self):
        with patch.dict(os.environ, {"RELATORIO_API_TOKEN": "segredo-de-teste"}):
            resposta = self.client.post(
                "/relatorio-analitico",
                json=payload_valido(),
                headers={"X-Internal-Token": "segredo-de-teste"},
            )

        self.assertEqual(resposta.status_code, 202)
        self.assertEqual(
            resposta.json(),
            {
                "status": "recebido",
                "versaoContrato": "1.0",
                "quantidadeTransacoes": 1,
            },
        )

    def test_rejeita_token_invalido(self):
        with patch.dict(os.environ, {"RELATORIO_API_TOKEN": "segredo-correto"}):
            resposta = self.client.post(
                "/relatorio-analitico",
                json=payload_valido(),
                headers={"X-Internal-Token": "token-incorreto"},
            )

        self.assertEqual(resposta.status_code, 401)

    def test_rejeita_chamada_sem_token(self):
        with patch.dict(os.environ, {"RELATORIO_API_TOKEN": "segredo-correto"}):
            resposta = self.client.post("/relatorio-analitico", json=payload_valido())

        self.assertEqual(resposta.status_code, 401)

    def test_nao_habilita_endpoint_sem_token_configurado(self):
        with patch.dict(os.environ, {}, clear=True):
            resposta = self.client.post(
                "/relatorio-analitico",
                json=payload_valido(),
                headers={"X-Internal-Token": "qualquer-token"},
            )

        self.assertEqual(resposta.status_code, 503)

    def test_rejeita_payload_invalido(self):
        dados = payload_valido()
        dados["versaoContrato"] = "2.0"

        with patch.dict(os.environ, {"RELATORIO_API_TOKEN": "segredo-de-teste"}):
            resposta = self.client.post(
                "/relatorio-analitico",
                json=dados,
                headers={"X-Internal-Token": "segredo-de-teste"},
            )

        self.assertEqual(resposta.status_code, 422)


if __name__ == "__main__":
    unittest.main()
