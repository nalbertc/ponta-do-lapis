import unittest
from datetime import datetime

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.comparacao_trimestres import calcular_comparacao_trimestres


def transacao(id, tipo, valor, data, estado="realizada"):
    return {
        "id": id, "origem": "transacao", "tipo": tipo, "valor": valor,
        "dataLancamento": data, "vencimento": None, "estado": estado,
        "categoriaId": None, "categoria": None,
    }


def payload(transacoes, *, tipo="retrospectiva", referencia="2026-07-01T12:00:00-03:00",
            inicio_janela="2026-01-01T00:00:00-03:00", modalidade="semestral"):
    return PayloadRelatorioAnaliticoSchema.model_validate({
        "versaoContrato": "2.0",
        "contexto": {
            "modalidade": modalidade,
            "tipoAnalise": tipo,
            "periodoCompleto": tipo == "retrospectiva",
            "granularidade": "mensal",
            "periodoSolicitado": {
                "inicio": "2026-01-01T00:00:00-03:00",
                "fimExclusivo": "2026-07-01T00:00:00-03:00",
            },
            "janelaAnalise": {
                "inicio": inicio_janela,
                "fimExclusivo": "2026-07-01T00:00:00-03:00",
            },
            "timeZone": "America/Sao_Paulo",
            "referencia": referencia,
        },
        "transacoes": transacoes,
    })


class TestComparacaoTrimestres(unittest.TestCase):
    def test_compara_trimestres_completos(self):
        dados = payload([
            transacao("r1", "receita", "1000.00", "2026-02-10T12:00:00-03:00"),
            transacao("d1", "despesa", "400.00", "2026-03-10T12:00:00-03:00"),
            transacao("r2", "receita", "1500.00", "2026-05-10T12:00:00-03:00"),
            transacao("d2", "despesa", "600.00", "2026-06-10T12:00:00-03:00"),
        ])
        resultado = calcular_comparacao_trimestres(dados)
        self.assertTrue(resultado["disponivel"])
        self.assertFalse(resultado["parcial"])
        self.assertEqual(resultado["trimestre1"], {
            "receitas": "1000.00", "despesas": "400.00", "saldo": "600.00"
        })
        self.assertEqual(resultado["trimestre2"], {
            "receitas": "1500.00", "despesas": "600.00", "saldo": "900.00"
        })
        self.assertEqual(resultado["variacaoAbsoluta"]["saldo"], "300.00")
        self.assertEqual(resultado["variacaoPercentual"]["receitas"], "50.00")

    def test_acompanhamento_no_primeiro_trimestre_indisponivel(self):
        dados = payload([], tipo="acompanhamento",
                        referencia="2026-03-15T12:00:00-03:00")
        resultado = calcular_comparacao_trimestres(dados)
        self.assertFalse(resultado["disponivel"])
        self.assertEqual(resultado["motivo"], "primeiro_trimestre_em_andamento")

    def test_acompanhamento_no_segundo_compara_mesmo_trecho(self):
        dados = payload([
            transacao("q1", "receita", "100.00", "2026-02-10T12:00:00-03:00"),
            transacao("q1-fora", "receita", "900.00", "2026-03-25T12:00:00-03:00"),
            transacao("q2", "receita", "150.00", "2026-05-10T12:00:00-03:00"),
            transacao("q2-futura", "receita", "800.00", "2026-05-25T12:00:00-03:00"),
        ], tipo="acompanhamento", referencia="2026-05-15T12:00:00-03:00")
        resultado = calcular_comparacao_trimestres(dados)
        self.assertTrue(resultado["disponivel"])
        self.assertTrue(resultado["parcial"])
        self.assertEqual(resultado["trimestre1"]["receitas"], "100.00")
        self.assertEqual(resultado["trimestre2"]["receitas"], "150.00")
        periodos = resultado["periodos"]
        duracao_q1 = (
            datetime.fromisoformat(periodos["trimestre1"]["fimExclusivo"])
            - datetime.fromisoformat(periodos["trimestre1"]["inicio"])
        )
        duracao_q2 = (
            datetime.fromisoformat(periodos["trimestre2"]["fimExclusivo"])
            - datetime.fromisoformat(periodos["trimestre2"]["inicio"])
        )
        self.assertEqual(duracao_q1, duracao_q2)
        self.assertEqual(resultado["variacaoPercentual"]["receitas"], "50.00")

    def test_exclui_nao_realizadas_e_transferencias(self):
        dados = payload([
            transacao("pendente", "despesa", "20.00", "2026-05-10T12:00:00-03:00", "pendente"),
            transacao("transferencia", "transferencia", "30.00", "2026-05-10T12:00:00-03:00", "transferencia"),
        ])
        resultado = calcular_comparacao_trimestres(dados)
        self.assertEqual(resultado["trimestre2"]["despesas"], "0.00")
        self.assertEqual(resultado["trimestre2"]["receitas"], "0.00")

    def test_indisponivel_sem_cobertura_da_janela(self):
        dados = payload([], inicio_janela="2026-02-01T00:00:00-03:00")
        resultado = calcular_comparacao_trimestres(dados)
        self.assertFalse(resultado["disponivel"])
        self.assertEqual(resultado["motivo"], "janela_analise_insuficiente")

    def test_nao_semestral_nao_disponivel(self):
        dados = payload([], modalidade="mensal")
        resultado = calcular_comparacao_trimestres(dados)
        self.assertFalse(resultado["disponivel"])
        self.assertEqual(resultado["motivo"], "modalidade_nao_semestral")


if __name__ == "__main__":
    unittest.main()
