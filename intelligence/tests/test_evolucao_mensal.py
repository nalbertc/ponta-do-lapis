import unittest

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.evolucao import calcular_evolucao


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


def payload_com(
    transacoes,
    inicio="2026-01-01T03:00:00.000Z",
    fim="2026-02-01T03:00:00.000Z",
    granularidade="semanal",
    tipo_analise="retrospectiva",
    referencia="2026-03-01T12:00:00.000Z",
    time_zone="America/Sao_Paulo",
):
    return PayloadRelatorioAnaliticoSchema.model_validate({
        "versaoContrato": "2.0",
        "contexto": {
            "modalidade": "mensal",
            "tipoAnalise": tipo_analise,
            "periodoCompleto": tipo_analise == "retrospectiva",
            "granularidade": granularidade,
            "periodoSolicitado": {"inicio": inicio, "fimExclusivo": fim},
            "janelaAnalise": {
                "inicio": "2025-12-01T03:00:00.000Z",
                "fimExclusivo": "2026-03-01T03:00:00.000Z",
            },
            "timeZone": time_zone,
            "referencia": referencia,
        },
        "transacoes": transacoes,
    })


class TestEvolucao(unittest.TestCase):
    def test_agrupa_semana_com_saldo_quantidades_e_bordas_parciais(self):
        resultado = calcular_evolucao(payload_com([
            transacao("r1", "receita", "1000.10", data="2026-01-15T12:00:00.000Z"),
            transacao("d1", "despesa", "250.05", data="2026-01-16T12:00:00.000Z"),
        ]))
        grupos = resultado["agrupamentos"]
        self.assertEqual(len(grupos), 5)
        self.assertEqual(grupos[2]["receitas"], "1000.10")
        self.assertEqual(grupos[2]["despesas"], "250.05")
        self.assertEqual(grupos[2]["saldo"], "750.05")
        self.assertEqual(grupos[2]["quantidadeReceitas"], 1)
        self.assertEqual(grupos[2]["quantidadeDespesas"], 1)
        self.assertTrue(grupos[0]["parcial"])
        self.assertTrue(grupos[-1]["parcial"])
        self.assertTrue(all(not grupo["parcial"] for grupo in grupos[1:-1]))

    def test_agrupa_por_dia_e_respeita_fim_exclusivo(self):
        resultado = calcular_evolucao(payload_com(
            [
                transacao("inicio", "receita", "10.00", data="2026-01-05T03:00:00.000Z"),
                transacao("fim", "receita", "20.00", data="2026-01-08T03:00:00.000Z"),
            ],
            inicio="2026-01-05T03:00:00.000Z",
            fim="2026-01-08T03:00:00.000Z",
            granularidade="diaria",
        ))
        self.assertEqual(len(resultado["agrupamentos"]), 3)
        self.assertEqual(resultado["agrupamentos"][0]["receitas"], "10.00")
        self.assertEqual(resultado["agrupamentos"][-1]["receitas"], "0.00")
        self.assertEqual(resultado["periodo"]["fimExclusivo"], "2026-01-08T03:00:00+00:00")

    def test_agrupa_mes_calendario(self):
        resultado = calcular_evolucao(payload_com(
            [transacao("r", "receita", "75.00")],
            inicio="2025-12-15T03:00:00.000Z",
            fim="2026-02-15T03:00:00.000Z",
            granularidade="mensal",
        ))
        grupos = resultado["agrupamentos"]
        self.assertEqual([grupo["rotulo"] for grupo in grupos], ["12/2025", "01/2026", "02/2026"])
        self.assertTrue(grupos[0]["parcial"])
        self.assertTrue(grupos[-1]["parcial"])
        self.assertFalse(grupos[1]["parcial"])

    def test_acompanhamento_limita_evolucao_a_referencia(self):
        resultado = calcular_evolucao(payload_com(
            [transacao("r", "receita", "100.00", data="2026-01-20T12:00:00.000Z")],
            tipo_analise="acompanhamento",
            referencia="2026-01-15T12:00:00.000Z",
        ))
        self.assertEqual(
            resultado["periodo"]["fimExclusivo"],
            "2026-01-15T12:00:00+00:00",
        )
        self.assertEqual(
            sum(grupo["quantidadeReceitas"] for grupo in resultado["agrupamentos"]),
            0,
        )
        self.assertTrue(resultado["agrupamentos"][-1]["parcial"])

    def test_exclui_estados_nao_realizados_transferencias_e_inativas(self):
        resultado = calcular_evolucao(payload_com([
            transacao("r", "receita", "100.00"),
            transacao("p", "despesa", "20.00", estado="pendente"),
            transacao("f", "receita", "30.00", estado="futura"),
            transacao("t", "transferencia", "40.00", estado="transferencia"),
            transacao("i", "despesa", "50.00", estado="inativa"),
            transacao("pr", "despesa", "60.00", estado="projecao"),
        ]))
        grupo = next(g for g in resultado["agrupamentos"] if g["quantidadeReceitas"])
        self.assertEqual(grupo["receitas"], "100.00")
        self.assertEqual(grupo["despesas"], "0.00")
        self.assertEqual(grupo["quantidadeDespesas"], 0)

    def test_preserva_precisao_decimal_ate_arredondamento_final(self):
        resultado = calcular_evolucao(payload_com([
            transacao("r1", "receita", "0.105"),
            transacao("r2", "receita", "0.105"),
        ], granularidade="mensal"))
        self.assertEqual(resultado["agrupamentos"][0]["receitas"], "0.21")

    def test_periodo_sem_duracao_apos_referencia_retorna_serie_vazia(self):
        resultado = calcular_evolucao(payload_com(
            [],
            inicio="2026-01-15T03:00:00.000Z",
            fim="2026-02-01T03:00:00.000Z",
            tipo_analise="acompanhamento",
            referencia="2026-01-10T12:00:00.000Z",
        ))
        self.assertEqual(resultado["agrupamentos"], [])
        self.assertEqual(
            resultado["periodo"]["fimExclusivo"],
            resultado["periodo"]["inicio"],
        )


if __name__ == "__main__":
    unittest.main()
