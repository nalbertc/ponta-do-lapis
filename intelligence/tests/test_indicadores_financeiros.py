import unittest

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.indicadores import calcular_indicadores_financeiros


def transacao(id, tipo, valor, categoria_id=None, categoria=None, estado="realizada"):
    return {
        "id": id,
        "origem": "transacao",
        "tipo": tipo,
        "valor": valor,
        "dataLancamento": "2026-01-15T12:00:00.000Z",
        "vencimento": None,
        "estado": estado,
        "categoriaId": categoria_id,
        "categoria": categoria,
    }


def payload_com(transacoes):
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
                "inicio": "2025-02-01T00:00:00.000Z",
                "fimExclusivo": "2026-02-01T00:00:00.000Z",
            },
            "timeZone": "America/Sao_Paulo",
            "referencia": "2026-02-01T12:00:00.000Z",
        },
        "transacoes": transacoes,
    })


class TestIndicadoresFinanceiros(unittest.TestCase):
    def test_calcula_taxa_poupanca_comprometimento_e_concentracao(self):
        payload = payload_com([
            transacao("r", "receita", "5000.00"),
            transacao("d1", "despesa", "1500.00", "a", "Moradia"),
            transacao("d2", "despesa", "900.00", "b", "Alimentação"),
            transacao("d3", "despesa", "300.00", "c", "Transporte"),
            transacao("d4", "despesa", "200.00", "d", "Lazer"),
            transacao("d5", "despesa", "100.00", "e", "Saúde"),
        ])

        resultado = calcular_indicadores_financeiros(payload)

        self.assertEqual(resultado["taxaPoupancaPercentual"], "40.00")
        self.assertEqual(resultado["comprometimentoRendaPercentual"], "60.00")
        self.assertEqual(resultado["concentracaoTop3CategoriasPercentual"], "90.00")

    def test_denominadores_zero_retorna_indisponivel(self):
        resultado = calcular_indicadores_financeiros(payload_com([]))

        self.assertIsNone(resultado["taxaPoupancaPercentual"])
        self.assertIsNone(resultado["comprometimentoRendaPercentual"])
        self.assertIsNone(resultado["concentracaoTop3CategoriasPercentual"])

    def test_taxa_de_poupanca_pode_ser_negativa(self):
        payload = payload_com([
            transacao("r", "receita", "1000.00"),
            transacao("d", "despesa", "1200.00", "a", "A"),
        ])
        resultado = calcular_indicadores_financeiros(payload)

        self.assertEqual(resultado["taxaPoupancaPercentual"], "-20.00")
        self.assertEqual(resultado["comprometimentoRendaPercentual"], "120.00")
        self.assertEqual(resultado["concentracaoTop3CategoriasPercentual"], "100.00")

    def test_concentracao_considera_no_maximo_tres_maiores_categorias(self):
        payload = payload_com([
            transacao("r", "receita", "1000.00"),
            transacao("a", "despesa", "40.00", "a", "A"),
            transacao("b", "despesa", "30.00", "b", "B"),
            transacao("c", "despesa", "20.00", "c", "C"),
            transacao("d", "despesa", "10.00", "d", "D"),
        ])
        resultado = calcular_indicadores_financeiros(payload)

        self.assertEqual(resultado["concentracaoTop3CategoriasPercentual"], "90.00")

    def test_exclui_nao_realizadas_transferencias_e_fora_do_periodo(self):
        dados = [
            transacao("r", "receita", "1000.00"),
            transacao("p", "despesa", "100.00", "p", "Pendente", estado="pendente"),
            transacao("t", "transferencia", "500.00", estado="transferencia"),
        ]
        fora = transacao("fora", "despesa", "900.00", "f", "Fora")
        fora["dataLancamento"] = "2026-02-01T00:00:00.000Z"
        dados.append(fora)

        resultado = calcular_indicadores_financeiros(payload_com(dados))

        self.assertEqual(resultado["taxaPoupancaPercentual"], "100.00")
        self.assertEqual(resultado["comprometimentoRendaPercentual"], "0.00")
        self.assertIsNone(resultado["concentracaoTop3CategoriasPercentual"])

    def test_agrupa_categoria_sem_id_por_nome_normalizado(self):
        payload = payload_com([
            transacao("r", "receita", "100.00"),
            transacao("a", "despesa", "20.00", categoria=" Alimentação "),
            transacao("b", "despesa", "30.00", categoria="alimentação"),
        ])
        resultado = calcular_indicadores_financeiros(payload)

        self.assertEqual(resultado["concentracaoTop3CategoriasPercentual"], "100.00")


if __name__ == "__main__":
    unittest.main()
