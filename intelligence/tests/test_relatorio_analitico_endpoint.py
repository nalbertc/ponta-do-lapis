import os
import unittest
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routes.relatorio import router


def payload_valido():
    return {
        "versaoContrato": "2.0",
        "contexto": {
            "modalidade": "mensal",
            "tipoAnalise": "retrospectiva",
            "periodoCompleto": True,
            "granularidade": "semanal",
            "periodoSolicitado": {
                "inicio": "2026-01-01T03:00:00.000Z",
                "fimExclusivo": "2026-02-01T03:00:00.000Z",
            },
            "janelaAnalise": {
                "inicio": "2025-12-01T03:00:00.000Z",
                "fimExclusivo": "2026-02-01T03:00:00.000Z",
            },
            "timeZone": "America/Sao_Paulo",
            "referencia": "2026-02-01T15:00:00.000Z",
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

    def test_gera_relatorio_com_resumo_e_categorias(self):
        with patch.dict(os.environ, {"RELATORIO_API_TOKEN": "segredo-de-teste"}):
            resposta = self.client.post(
                "/relatorio-analitico",
                json=payload_valido(),
                headers={"X-Internal-Token": "segredo-de-teste"},
            )

        self.assertEqual(resposta.status_code, 200)
        dados = resposta.json()
        self.assertEqual(dados["status"], "concluido")
        self.assertEqual(dados["versaoContrato"], "2.0")

        self.assertEqual(dados["resumo"]["realizado"]["receitas"], "0.00")
        self.assertEqual(dados["resumo"]["realizado"]["despesas"], "125.50")
        self.assertEqual(dados["resumo"]["realizado"]["saldo"], "-125.50")

        self.assertEqual(dados["categorias"]["totalDespesasRealizadas"], "125.50")
        self.assertEqual(dados["categorias"]["quantidadeCategorias"], 1)
        self.assertIsNone(dados["indicadores"]["taxaPoupancaPercentual"])
        self.assertIsNone(dados["indicadores"]["comprometimentoRendaPercentual"])
        self.assertEqual(dados["indicadores"]["concentracaoTop3CategoriasPercentual"], "100.00")
        self.assertEqual(dados["indicadores"]["mediaMensalDespesas"], "125.50")
        self.assertIsNone(dados["indicadores"]["volatilidadeMensalDespesasPercentual"])
        self.assertEqual(dados["indicadores"]["quantidadeMesesCompletos"], 1)
        self.assertTrue(dados["comparacaoPeriodos"]["disponivel"])
        self.assertFalse(dados["comparacaoTrimestres"]["disponivel"])
        self.assertEqual(dados["comparacaoTrimestres"]["motivo"], "modalidade_nao_semestral")
        self.assertEqual(dados["comparacaoPeriodos"]["atual"]["despesas"], "125.50")
        mes_atual = next(item for item in dados["evolucao"]["agrupamentos"] if item["quantidadeDespesas"] == 1)
        self.assertEqual(mes_atual["despesas"], "125.50")
        self.assertEqual(mes_atual["saldo"], "-125.50")
        categoria = dados["evolucaoCategorias"]["categorias"][0]
        self.assertEqual(categoria["categoria"], "Alimentação")
        self.assertEqual(categoria["total"], "125.50")
        self.assertEqual(sum(item["quantidade"] for item in categoria["agrupamentos"]), 1)
        self.assertEqual(
            dados["categorias"]["categorias"][0],
            {
                "categoriaId": "categoria-1",
                "categoria": "Alimentação",
                "valor": "125.50",
                "quantidade": 1,
                "percentual": "100.00",
            },
        )

    def test_respeita_limites_semiabertos_e_compara_mes_anterior(self):
        dados = payload_valido()
        dados["transacoes"] = [
            {
                "id": "antes-do-inicio",
                "origem": "transacao",
                "tipo": "despesa",
                "valor": "100.00",
                "dataLancamento": "2026-01-01T02:59:59.999Z",
                "vencimento": None,
                "estado": "realizada",
                "categoriaId": "categoria-anterior",
                "categoria": "Anterior",
            },
            {
                "id": "no-inicio",
                "origem": "transacao",
                "tipo": "despesa",
                "valor": "10.00",
                "dataLancamento": "2026-01-01T03:00:00.000Z",
                "vencimento": None,
                "estado": "realizada",
                "categoriaId": "categoria-atual",
                "categoria": "Atual",
            },
            {
                "id": "no-fim",
                "origem": "transacao",
                "tipo": "despesa",
                "valor": "200.00",
                "dataLancamento": "2026-02-01T03:00:00.000Z",
                "vencimento": None,
                "estado": "realizada",
                "categoriaId": "categoria-fim",
                "categoria": "Fim",
            },
        ]

        with patch.dict(os.environ, {"RELATORIO_API_TOKEN": "segredo-de-teste"}):
            resposta = self.client.post(
                "/relatorio-analitico",
                json=dados,
                headers={"X-Internal-Token": "segredo-de-teste"},
            )

        self.assertEqual(resposta.status_code, 200)
        resultado = resposta.json()
        self.assertEqual(resultado["resumo"]["realizado"]["despesas"], "10.00")
        self.assertEqual(resultado["resumo"]["realizado"]["quantidadeDespesas"], 1)
        self.assertEqual(resultado["resumo"]["quantidadeTransacoesForaPeriodo"], 2)
        self.assertEqual(resultado["categorias"]["totalDespesasRealizadas"], "10.00")
        self.assertEqual(resultado["comparacaoPeriodos"]["atual"]["despesas"], "10.00")
        self.assertEqual(resultado["comparacaoPeriodos"]["anterior"]["despesas"], "100.00")
        self.assertEqual(resultado["comparacaoPeriodos"]["variacaoAbsoluta"]["despesas"], "-90.00")
        self.assertEqual(resultado["comparacaoPeriodos"]["variacaoPercentual"]["despesas"], "-90.00")
        self.assertEqual(
            resultado["evolucao"]["periodo"]["inicio"],
            "2026-01-01T03:00:00+00:00",
        )
        self.assertEqual(
            resultado["evolucao"]["periodo"]["fimExclusivo"],
            "2026-02-01T03:00:00+00:00",
        )
        mes_atual = next(
            item for item in resultado["evolucao"]["agrupamentos"]
            if item["quantidadeDespesas"] == 1
        )
        self.assertEqual(mes_atual["despesas"], "10.00")
        self.assertEqual(mes_atual["quantidadeDespesas"], 1)

    def test_gera_relatorio_com_payload_sem_transacoes(self):
        dados = payload_valido()
        dados["transacoes"] = []

        with patch.dict(os.environ, {"RELATORIO_API_TOKEN": "segredo-de-teste"}):
            resposta = self.client.post(
                "/relatorio-analitico",
                json=dados,
                headers={"X-Internal-Token": "segredo-de-teste"},
            )

        self.assertEqual(resposta.status_code, 200)
        resultado = resposta.json()
        self.assertEqual(resultado["resumo"]["realizado"]["receitas"], "0.00")
        self.assertEqual(resultado["resumo"]["realizado"]["despesas"], "0.00")
        self.assertEqual(resultado["resumo"]["realizado"]["saldo"], "0.00")
        self.assertEqual(resultado["categorias"]["totalDespesasRealizadas"], "0.00")
        self.assertEqual(resultado["categorias"]["quantidadeCategorias"], 0)
        self.assertEqual(resultado["categorias"]["categorias"], [])
        self.assertEqual(resultado["evolucaoCategorias"]["categorias"], [])
        self.assertEqual(resultado["evolucaoCategorias"]["granularidade"], "semanal")
        self.assertIsNone(resultado["indicadores"]["taxaPoupancaPercentual"])
        self.assertIsNone(resultado["indicadores"]["comprometimentoRendaPercentual"])
        self.assertIsNone(resultado["indicadores"]["concentracaoTop3CategoriasPercentual"])
        self.assertEqual(resultado["indicadores"]["mediaMensalDespesas"], "0.00")
        self.assertIsNone(resultado["indicadores"]["volatilidadeMensalDespesasPercentual"])
        self.assertEqual(resultado["indicadores"]["quantidadeMesesCompletos"], 1)
        self.assertTrue(all(item["saldo"] == "0.00" for item in resultado["evolucao"]["agrupamentos"]))
        self.assertTrue(resultado["comparacaoPeriodos"]["disponivel"])
        self.assertEqual(resultado["comparacaoPeriodos"]["anterior"]["saldo"], "0.00")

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
        dados["versaoContrato"] = "1.0"

        with patch.dict(os.environ, {"RELATORIO_API_TOKEN": "segredo-de-teste"}):
            resposta = self.client.post(
                "/relatorio-analitico",
                json=dados,
                headers={"X-Internal-Token": "segredo-de-teste"},
            )

        self.assertEqual(resposta.status_code, 422)


if __name__ == "__main__":
    unittest.main()
