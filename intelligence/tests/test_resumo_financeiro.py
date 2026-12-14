import unittest

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.resumo import calcular_resumo_financeiro


def payload_com(transacoes, tipo_analise='retrospectiva', referencia='2026-02-01T12:00:00.000Z'):
    return PayloadRelatorioAnaliticoSchema.model_validate({
        "versaoContrato": "2.0",
        "contexto": {
            "modalidade": "personalizado",
            "tipoAnalise": tipo_analise,
            "periodoCompleto": tipo_analise == "retrospectiva",
            "granularidade": "mensal",
            "periodoSolicitado": {
                "inicio": "2026-01-01T00:00:00.000Z",
                "fimExclusivo": "2026-02-01T00:00:00.000Z",
            },
            "janelaAnalise": {
                "inicio": "2025-02-01T00:00:00.000Z",
                "fimExclusivo": "2026-02-01T00:00:00.000Z",
            },
            "timeZone": "America/Sao_Paulo",
            "referencia": referencia,
        },
        "transacoes": transacoes,
    })


def transacao(id, tipo, valor, estado, data="2026-01-15T12:00:00.000Z"):
    return {
        "id": id, "origem": "transacao", "tipo": tipo, "valor": valor,
        "dataLancamento": data, "vencimento": None, "estado": estado,
        "categoriaId": None, "categoria": None,
    }


class TestResumoFinanceiro(unittest.TestCase):
    def test_soma_receitas_despesas_e_saldo_realizados(self):
        payload = payload_com([
            transacao("r1", "receita", "2500.10", "realizada"),
            transacao("d1", "despesa", "1000.05", "realizada"),
            transacao("d2", "despesa", "200.00", "realizada"),
        ])
        resultado = calcular_resumo_financeiro(payload)
        self.assertEqual(resultado["realizado"]["receitas"], "2500.10")
        self.assertEqual(resultado["realizado"]["despesas"], "1200.05")
        self.assertEqual(resultado["realizado"]["saldo"], "1300.05")
        self.assertEqual(resultado["realizado"]["quantidadeDespesas"], 2)

    def test_separa_despesas_pendentes_e_atrasadas(self):
        payload = payload_com([
            transacao("p1", "despesa", "100.00", "pendente"),
            transacao("a1", "despesa", "75.50", "atrasada"),
        ])
        resultado = calcular_resumo_financeiro(payload)
        self.assertEqual(resultado["realizado"]["despesas"], "0.00")
        self.assertEqual(resultado["despesasPendentes"]["valorPendente"], "100.00")
        self.assertEqual(resultado["despesasPendentes"]["valorAtrasado"], "75.50")

    def test_separa_futuras_e_projecoes(self):
        payload = payload_com([
            transacao("f1", "receita", "300.00", "futura"),
            transacao("f2", "despesa", "80.00", "futura"),
            transacao("pr1", "receita", "50.00", "projecao"),
        ])
        resultado = calcular_resumo_financeiro(payload)
        self.assertEqual(resultado["futuro"]["saldo"], "220.00")
        self.assertEqual(resultado["projecoes"]["receitas"], "50.00")
        self.assertEqual(resultado["realizado"]["receitas"], "0.00")

    def test_receita_nao_realizada_fica_separada(self):
        resultado = calcular_resumo_financeiro(payload_com([
            transacao("nr1", "receita", "99.90", "nao_realizada"),
        ]))
        self.assertEqual(resultado["receitasNaoRealizadas"]["valor"], "99.90")
        self.assertEqual(resultado["realizado"]["receitas"], "0.00")

    def test_exclui_transferencias_e_inativas(self):
        resultado = calcular_resumo_financeiro(payload_com([
            transacao("t1", "transferencia", "500.00", "transferencia"),
            transacao("i1", "despesa", "20.00", "inativa"),
        ]))
        self.assertEqual(resultado["realizado"]["receitas"], "0.00")
        self.assertEqual(resultado["realizado"]["despesas"], "0.00")

    def test_respeita_inicio_inclusivo_e_fim_exclusivo(self):
        resultado = calcular_resumo_financeiro(payload_com([
            transacao("dentro", "receita", "10.00", "realizada", "2026-01-01T00:00:00.000Z"),
            transacao("fim", "receita", "20.00", "realizada", "2026-02-01T00:00:00.000Z"),
            transacao("antes", "receita", "30.00", "realizada", "2025-12-31T23:59:59.999Z"),
        ]))
        self.assertEqual(resultado["realizado"]["receitas"], "10.00")
        self.assertEqual(resultado["quantidadeTransacoesForaPeriodo"], 2)

    def test_preserva_precisao_decimal_ate_arredondamento_final(self):
        resultado = calcular_resumo_financeiro(payload_com([
            transacao("r1", "receita", "0.105", "realizada"),
            transacao("r2", "receita", "0.105", "realizada"),
        ]))
        self.assertEqual(resultado["realizado"]["receitas"], "0.21")

    def test_classifica_cada_estado_em_uma_unica_secao_do_resumo(self):
        resultado = calcular_resumo_financeiro(payload_com([
            transacao("realizada-r", "receita", "100.00", "realizada"),
            transacao("realizada-d", "despesa", "20.00", "realizada"),
            transacao("pendente", "despesa", "30.00", "pendente"),
            transacao("atrasada", "despesa", "40.00", "atrasada"),
            transacao("futura-r", "receita", "50.00", "futura"),
            transacao("futura-d", "despesa", "60.00", "futura"),
            transacao("projecao-r", "receita", "70.00", "projecao"),
            transacao("projecao-d", "despesa", "80.00", "projecao"),
            transacao("nao-realizada", "receita", "90.00", "nao_realizada"),
            transacao("transferencia", "transferencia", "1000.00", "transferencia"),
            transacao("inativa", "despesa", "1100.00", "inativa"),
        ]))

        self.assertEqual(resultado["realizado"]["receitas"], "100.00")
        self.assertEqual(resultado["realizado"]["despesas"], "20.00")
        self.assertEqual(resultado["realizado"]["quantidadeReceitas"], 1)
        self.assertEqual(resultado["realizado"]["quantidadeDespesas"], 1)
        self.assertEqual(resultado["despesasPendentes"]["valorPendente"], "30.00")
        self.assertEqual(resultado["despesasPendentes"]["valorAtrasado"], "40.00")
        self.assertEqual(resultado["futuro"]["receitas"], "50.00")
        self.assertEqual(resultado["futuro"]["despesas"], "60.00")
        self.assertEqual(resultado["projecoes"]["receitas"], "70.00")
        self.assertEqual(resultado["projecoes"]["despesas"], "80.00")
        self.assertEqual(resultado["receitasNaoRealizadas"]["valor"], "90.00")
        self.assertEqual(resultado["quantidadeTransacoesForaPeriodo"], 0)

    def test_acompanhamento_limita_realizadas_mas_preserva_futuras_no_periodo(self):
        resultado = calcular_resumo_financeiro(payload_com([
            transacao("r-antes", "receita", "100.00", "realizada", "2026-01-15T11:00:00.000Z"),
            transacao("r-depois", "receita", "900.00", "realizada", "2026-01-20T12:00:00.000Z"),
            transacao("f-depois", "despesa", "80.00", "futura", "2026-01-20T12:00:00.000Z"),
            transacao("p-depois", "receita", "50.00", "projecao", "2026-01-21T12:00:00.000Z"),
        ], tipo_analise="acompanhamento", referencia="2026-01-15T12:00:00.000Z"))

        self.assertEqual(resultado["realizado"]["receitas"], "100.00")
        self.assertEqual(resultado["futuro"]["despesas"], "80.00")
        self.assertEqual(resultado["projecoes"]["receitas"], "50.00")

    def test_lista_vazia_retorna_totais_zerados(self):
        resultado = calcular_resumo_financeiro(payload_com([]))
        self.assertEqual(resultado["realizado"]["saldo"], "0.00")
        self.assertEqual(resultado["despesasPendentes"]["quantidadePendente"], 0)


if __name__ == "__main__":
    unittest.main()
