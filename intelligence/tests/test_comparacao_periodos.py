import unittest
from datetime import datetime

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.comparacao import calcular_comparacao_periodos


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


def payload_com(transacoes, inicio_janela="2025-02-01T00:00:00.000Z"):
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
            "janelaAnalise": {
                "inicio": inicio_janela,
                "fimExclusivo": "2026-02-01T00:00:00.000Z",
            },
            "timeZone": "America/Sao_Paulo",
            "referencia": "2026-02-01T12:00:00.000Z",
        },
        "transacoes": transacoes,
    })


class TestComparacaoPeriodos(unittest.TestCase):
    def test_compara_periodos_consecutivos_e_calcula_variacoes(self):
        payload = payload_com([
            transacao("atual-r", "receita", "200.00"),
            transacao("atual-d", "despesa", "100.00"),
            transacao("anterior-r", "receita", "100.00", data="2025-12-15T12:00:00.000Z"),
            transacao("anterior-d", "despesa", "80.00", data="2025-12-15T12:00:00.000Z"),
        ])

        resultado = calcular_comparacao_periodos(payload)

        self.assertTrue(resultado["disponivel"])
        self.assertEqual(resultado["atual"], {
            "receitas": "200.00", "despesas": "100.00", "saldo": "100.00"
        })
        self.assertEqual(resultado["anterior"], {
            "receitas": "100.00", "despesas": "80.00", "saldo": "20.00"
        })
        self.assertEqual(resultado["variacaoAbsoluta"], {
            "receitas": "100.00", "despesas": "20.00", "saldo": "80.00"
        })
        self.assertEqual(resultado["variacaoPercentual"], {
            "receitas": "100.00", "despesas": "25.00", "saldo": "400.00"
        })
        self.assertEqual(
            resultado["periodos"]["anterior"]["inicio"],
            "2025-12-01T00:00:00+00:00",
        )
        self.assertEqual(
            resultado["periodos"]["anterior"]["fimExclusivo"],
            "2026-01-01T00:00:00+00:00",
        )

    def test_percentual_indefinido_quando_base_anterior_e_zero(self):
        payload = payload_com([
            transacao("atual-r", "receita", "50.00"),
        ])
        resultado = calcular_comparacao_periodos(payload)

        self.assertEqual(resultado["variacaoAbsoluta"]["receitas"], "50.00")
        self.assertIsNone(resultado["variacaoPercentual"]["receitas"])
        self.assertEqual(resultado["variacaoPercentual"]["despesas"], "0.00")

    def test_nao_disponibiliza_comparacao_sem_cobertura_da_janela(self):
        payload = payload_com(
            [transacao("atual-r", "receita", "50.00")],
            inicio_janela="2026-01-01T00:00:00.000Z",
        )
        resultado = calcular_comparacao_periodos(payload)

        self.assertFalse(resultado["disponivel"])
        self.assertEqual(resultado["motivo"], "janela_analise_insuficiente")
        self.assertNotIn("atual", resultado)
        self.assertNotIn("anterior", resultado)

    def test_respeita_limites_inclusivo_e_exclusivo_do_periodo_anterior(self):
        payload = payload_com([
            transacao("inicio-anterior", "receita", "10.00", data="2025-12-01T00:00:00.000Z"),
            transacao("fim-anterior", "receita", "20.00", data="2026-01-01T00:00:00.000Z"),
        ])
        resultado = calcular_comparacao_periodos(payload)

        self.assertEqual(resultado["anterior"]["receitas"], "10.00")
        # O fim exclusivo do período anterior é o início inclusivo do atual.
        self.assertEqual(resultado["atual"]["receitas"], "20.00")

    def test_exclui_estados_nao_realizados_e_transferencias(self):
        payload = payload_com([
            transacao("pendente", "despesa", "30.00", estado="pendente"),
            transacao("futura", "receita", "40.00", estado="futura"),
            transacao("transferencia", "transferencia", "50.00", estado="transferencia"),
            transacao("inativa", "despesa", "60.00", estado="inativa"),
            transacao("anterior-pendente", "despesa", "70.00", estado="pendente", data="2025-12-15T12:00:00.000Z"),
        ])
        resultado = calcular_comparacao_periodos(payload)

        self.assertEqual(resultado["atual"], {
            "receitas": "0.00", "despesas": "0.00", "saldo": "0.00"
        })
        self.assertEqual(resultado["anterior"], {
            "receitas": "0.00", "despesas": "0.00", "saldo": "0.00"
        })

    def test_periodos_tem_mesma_duracao_e_sao_contiguos(self):
        resultado = calcular_comparacao_periodos(payload_com([]))
        atual = resultado["periodos"]["atual"]
        anterior = resultado["periodos"]["anterior"]

        self.assertEqual(anterior["fimExclusivo"], atual["inicio"])
        self.assertEqual(
            resultado["periodos"]["atual"]["fimExclusivo"],
            "2026-02-01T00:00:00+00:00",
        )

    def test_nao_disponibiliza_comparacao_quando_janela_nao_cobre_periodo_atual(self):
        dados = {
            "versaoContrato": "2.0",
            "contexto": {
                "modalidade": "mensal",
                "tipoAnalise": "retrospectiva",
                "periodoCompleto": True,
                "granularidade": "mensal",
                "periodoSolicitado": {
                    "inicio": "2026-01-01T00:00:00.000Z",
                    "fimExclusivo": "2026-02-01T00:00:00.000Z",
                },
                "janelaAnalise": {
                    "inicio": "2025-12-01T00:00:00.000Z",
                    "fimExclusivo": "2026-01-15T00:00:00.000Z",
                },
                "timeZone": "America/Sao_Paulo",
                "referencia": "2026-02-01T12:00:00.000Z",
            },
            "transacoes": [],
        }
        payload = PayloadRelatorioAnaliticoSchema.model_validate(dados)
        resultado = calcular_comparacao_periodos(payload)

        self.assertFalse(resultado["disponivel"])
        self.assertEqual(resultado["motivo"], "janela_analise_insuficiente")

    def test_compara_mes_calendario_anterior_mesmo_com_duracoes_diferentes(self):
        payload = PayloadRelatorioAnaliticoSchema.model_validate({
            "versaoContrato": "2.0",
            "contexto": {
                "modalidade": "mensal",
                "tipoAnalise": "retrospectiva",
                "periodoCompleto": True,
                "granularidade": "mensal",
                "periodoSolicitado": {
                    "inicio": "2026-02-01T03:00:00.000Z",
                    "fimExclusivo": "2026-03-01T03:00:00.000Z",
                },
                "janelaAnalise": {
                    "inicio": "2026-01-01T03:00:00.000Z",
                    "fimExclusivo": "2026-03-01T03:00:00.000Z",
                },
                "timeZone": "America/Sao_Paulo",
                "referencia": "2026-03-01T12:00:00.000Z",
            },
            "transacoes": [
                transacao(
                    "janeiro", "receita", "100.00",
                    data="2026-01-15T15:00:00.000Z",
                ),
                transacao(
                    "fevereiro", "receita", "200.00",
                    data="2026-02-15T15:00:00.000Z",
                ),
            ],
        })
        resultado = calcular_comparacao_periodos(payload)

        self.assertEqual(
            resultado["periodos"]["anterior"]["inicio"],
            "2026-01-01T03:00:00+00:00",
        )
        self.assertEqual(resultado["anterior"]["receitas"], "100.00")
        self.assertEqual(resultado["atual"]["receitas"], "200.00")
        self.assertEqual(resultado["variacaoPercentual"]["receitas"], "100.00")


    def test_acompanhamento_semanal_compara_mesmos_dias_da_semana_anterior(self):
        dados = {
            "versaoContrato": "2.0",
            "contexto": {
                "modalidade": "semanal",
                "tipoAnalise": "acompanhamento",
                "periodoCompleto": False,
                "granularidade": "diaria",
                "periodoSolicitado": {
                    "inicio": "2026-03-02T03:00:00.000Z",
                    "fimExclusivo": "2026-03-09T03:00:00.000Z",
                },
                "janelaAnalise": {
                    "inicio": "2026-02-23T03:00:00.000Z",
                    "fimExclusivo": "2026-03-09T03:00:00.000Z",
                },
                "timeZone": "America/Sao_Paulo",
                "referencia": "2026-03-05T15:00:00.000Z",
            },
            "transacoes": [
                transacao("anterior", "receita", "10.00", data="2026-02-24T12:00:00.000Z"),
                transacao("atual", "receita", "20.00", data="2026-03-03T12:00:00.000Z"),
                transacao("apos-referencia", "receita", "100.00", data="2026-03-06T12:00:00.000Z"),
            ],
        }
        resultado = calcular_comparacao_periodos(
            PayloadRelatorioAnaliticoSchema.model_validate(dados)
        )

        self.assertEqual(resultado["anterior"]["receitas"], "10.00")
        self.assertEqual(resultado["atual"]["receitas"], "20.00")
        self.assertEqual(
            resultado["periodos"]["atual"]["fimExclusivo"],
            "2026-03-05T15:00:00+00:00",
        )
        self.assertEqual(
            resultado["periodos"]["anterior"]["inicio"],
            "2026-02-23T03:00:00+00:00",
        )

    def test_acompanhamento_mensal_compara_mesmo_trecho_do_mes_anterior(self):
        dados = {
            "versaoContrato": "2.0",
            "contexto": {
                "modalidade": "mensal",
                "tipoAnalise": "acompanhamento",
                "periodoCompleto": False,
                "granularidade": "semanal",
                "periodoSolicitado": {
                    "inicio": "2026-03-01T03:00:00.000Z",
                    "fimExclusivo": "2026-04-01T03:00:00.000Z",
                },
                "janelaAnalise": {
                    "inicio": "2026-02-01T03:00:00.000Z",
                    "fimExclusivo": "2026-04-01T03:00:00.000Z",
                },
                "timeZone": "America/Sao_Paulo",
                "referencia": "2026-03-11T15:00:00.000Z",
            },
            "transacoes": [
                transacao("anterior-incluida", "receita", "10.00", data="2026-02-10T12:00:00.000Z"),
                transacao("anterior-excluida", "receita", "100.00", data="2026-02-12T12:00:00.000Z"),
                transacao("atual-incluida", "receita", "20.00", data="2026-03-10T12:00:00.000Z"),
                transacao("atual-futura", "receita", "200.00", data="2026-03-12T12:00:00.000Z"),
            ],
        }
        resultado = calcular_comparacao_periodos(
            PayloadRelatorioAnaliticoSchema.model_validate(dados)
        )

        self.assertEqual(resultado["anterior"]["receitas"], "10.00")
        self.assertEqual(resultado["atual"]["receitas"], "20.00")
        self.assertEqual(
            resultado["periodos"]["anterior"]["fimExclusivo"],
            "2026-02-11T15:00:00+00:00",
        )

    def test_acompanhamento_semestral_compara_trecho_equivalente_do_semestre_anterior(self):
        dados = {
            "versaoContrato": "2.0",
            "contexto": {
                "modalidade": "semestral",
                "tipoAnalise": "acompanhamento",
                "periodoCompleto": False,
                "granularidade": "mensal",
                "periodoSolicitado": {
                    "inicio": "2026-01-01T03:00:00.000Z",
                    "fimExclusivo": "2026-07-01T03:00:00.000Z",
                },
                "janelaAnalise": {
                    "inicio": "2025-07-01T03:00:00.000Z",
                    "fimExclusivo": "2026-07-01T03:00:00.000Z",
                },
                "timeZone": "America/Sao_Paulo",
                "referencia": "2026-03-11T15:00:00.000Z",
            },
            "transacoes": [
                transacao("anterior", "receita", "10.00", data="2025-08-01T12:00:00.000Z"),
                transacao("atual", "receita", "20.00", data="2026-03-01T12:00:00.000Z"),
                transacao("apos-referencia", "receita", "100.00", data="2026-04-01T12:00:00.000Z"),
            ],
        }
        resultado = calcular_comparacao_periodos(
            PayloadRelatorioAnaliticoSchema.model_validate(dados)
        )

        self.assertEqual(resultado["anterior"]["receitas"], "10.00")
        self.assertEqual(resultado["atual"]["receitas"], "20.00")
        self.assertEqual(
            resultado["periodos"]["anterior"]["inicio"],
            "2025-07-01T03:00:00+00:00",
        )
        self.assertLess(
            datetime.fromisoformat(resultado["periodos"]["anterior"]["fimExclusivo"]),
            datetime.fromisoformat("2026-01-01T03:00:00+00:00"),
        )

    def test_acompanhamento_personalizado_compara_duracao_efetiva_equivalente(self):
        dados = {
            "versaoContrato": "2.0",
            "contexto": {
                "modalidade": "personalizado",
                "tipoAnalise": "acompanhamento",
                "periodoCompleto": False,
                "granularidade": "diaria",
                "periodoSolicitado": {
                    "inicio": "2026-02-01T00:00:00.000Z",
                    "fimExclusivo": "2026-03-01T00:00:00.000Z",
                },
                "janelaAnalise": {
                    "inicio": "2026-01-23T00:00:00.000Z",
                    "fimExclusivo": "2026-03-01T00:00:00.000Z",
                },
                "timeZone": "UTC",
                "referencia": "2026-02-10T00:00:00.000Z",
            },
            "transacoes": [
                transacao("anterior", "receita", "10.00", data="2026-01-25T12:00:00.000Z"),
                transacao("atual", "receita", "20.00", data="2026-02-05T12:00:00.000Z"),
                transacao("apos-referencia", "receita", "100.00", data="2026-02-15T12:00:00.000Z"),
            ],
        }
        resultado = calcular_comparacao_periodos(
            PayloadRelatorioAnaliticoSchema.model_validate(dados)
        )

        self.assertEqual(resultado["anterior"]["receitas"], "10.00")
        self.assertEqual(resultado["atual"]["receitas"], "20.00")
        self.assertEqual(
            resultado["periodos"]["anterior"]["inicio"],
            "2026-01-23T00:00:00+00:00",
        )


if __name__ == "__main__":
    unittest.main()
