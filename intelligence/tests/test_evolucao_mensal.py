import unittest

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.evolucao import calcular_evolucao_mensal


def transacao(id, tipo, valor, estado="realizada", data="2026-01-15T12:00:00.000Z"):
    return {
        "id": id,
        "origem": "transacao",
        "tipo": tipo,
        "valor": valor,
        "dataLancamento": data,
        "vencimento": None,
        "estado": estado,
        "categoriaId": None,
        "categoria": None,
    }


def payload_com(transacoes, inicio="2025-12-01T03:00:00.000Z",
                fim="2026-03-01T03:00:00.000Z", time_zone="America/Sao_Paulo"):
    return PayloadRelatorioAnaliticoSchema.model_validate({
        "versaoContrato": "2.0",
        "contexto": {
            "modalidade": "personalizado",
            "tipoAnalise": "retrospectiva",
            "periodoCompleto": True,
            "granularidade": "mensal",
            "periodoSolicitado": {
                "inicio": "2026-01-01T00:00:00.000Z",
                "fimExclusivo": "2026-02-01T00:00:00.000Z",
            },
            "janelaAnalise": {"inicio": inicio, "fimExclusivo": fim},
            "timeZone": time_zone,
            "referencia": "2026-03-01T12:00:00.000Z",
        },
        "transacoes": transacoes,
    })


class TestEvolucaoMensal(unittest.TestCase):
    def test_agrupa_receitas_despesas_e_saldo_em_todos_os_meses(self):
        payload = payload_com([
            transacao("r1", "receita", "1000.10", data="2025-12-15T12:00:00.000Z"),
            transacao("d1", "despesa", "250.05", data="2025-12-20T12:00:00.000Z"),
            transacao("r2", "receita", "500.00", data="2026-02-15T12:00:00.000Z"),
        ])
        resultado = calcular_evolucao_mensal(payload)

        self.assertEqual([item["mes"] for item in resultado["meses"]],
                         ["2025-12", "2026-01", "2026-02"])
        self.assertEqual(resultado["meses"][0]["receitas"], "1000.10")
        self.assertEqual(resultado["meses"][0]["despesas"], "250.05")
        self.assertEqual(resultado["meses"][0]["saldo"], "750.05")
        self.assertEqual(resultado["meses"][1]["saldo"], "0.00")
        self.assertEqual(resultado["meses"][1]["quantidadeReceitas"], 0)
        self.assertEqual(resultado["meses"][2]["receitas"], "500.00")
        self.assertTrue(all(not item["parcial"] for item in resultado["meses"]))

    def test_exclui_estados_nao_realizados_transferencias_e_inativas(self):
        resultado = calcular_evolucao_mensal(payload_com([
            transacao("r", "receita", "100.00"),
            transacao("p", "despesa", "20.00", estado="pendente"),
            transacao("f", "receita", "30.00", estado="futura"),
            transacao("t", "transferencia", "40.00", estado="transferencia"),
            transacao("i", "despesa", "50.00", estado="inativa"),
            transacao("pr", "despesa", "60.00", estado="projecao"),
        ]))
        janeiro = resultado["meses"][1]
        self.assertEqual(janeiro["receitas"], "100.00")
        self.assertEqual(janeiro["despesas"], "0.00")
        self.assertEqual(janeiro["quantidadeDespesas"], 0)

    def test_respeita_inicio_inclusivo_e_fim_exclusivo_da_janela(self):
        resultado = calcular_evolucao_mensal(payload_com([
            transacao("inicio", "receita", "10.00", data="2025-12-01T03:00:00.000Z"),
            transacao("fim", "receita", "20.00", data="2026-03-01T03:00:00.000Z"),
        ]))
        self.assertEqual(resultado["meses"][0]["receitas"], "10.00")
        self.assertEqual(resultado["meses"][-1]["receitas"], "0.00")

    def test_mes_e_definido_no_fuso_local(self):
        # 01/01 às 00:30 em São Paulo ainda é 31/12 em UTC.
        resultado = calcular_evolucao_mensal(payload_com(
            [transacao("virada", "receita", "75.00",
                       data="2026-01-01T03:30:00.000Z")],
            inicio="2025-12-01T03:00:00.000Z",
            fim="2026-02-01T03:00:00.000Z",
        ))
        self.assertEqual(resultado["meses"][1]["mes"], "2026-01")
        self.assertEqual(resultado["meses"][1]["receitas"], "75.00")

    def test_meses_parciais_somam_apenas_registros_dentro_da_janela(self):
        resultado = calcular_evolucao_mensal(payload_com(
            [
                transacao("antes", "receita", "10.00", data="2025-12-15T02:59:59.000Z"),
                transacao("dentro", "receita", "20.00", data="2025-12-15T03:00:00.000Z"),
                transacao("depois", "receita", "30.00", data="2026-01-15T03:00:00.000Z"),
            ],
            inicio="2025-12-15T03:00:00.000Z",
            fim="2026-01-15T03:00:00.000Z",
        ))
        self.assertEqual(len(resultado["meses"]), 2)
        self.assertEqual(resultado["meses"][0]["receitas"], "20.00")
        self.assertTrue(all(item["parcial"] for item in resultado["meses"]))

    def test_preserva_precisao_decimal_ate_arredondamento_final(self):
        resultado = calcular_evolucao_mensal(payload_com([
            transacao("r1", "receita", "0.105"),
            transacao("r2", "receita", "0.105"),
        ], inicio="2026-01-01T03:00:00.000Z",
           fim="2026-02-01T03:00:00.000Z"))
        self.assertEqual(resultado["meses"][0]["receitas"], "0.21")


if __name__ == "__main__":
    unittest.main()
