import unittest

from app.services.relatorio.indicadores import calcular_indicadores_financeiros


class TestIndicadoresFinanceiros(unittest.TestCase):
    def test_calcula_taxa_poupanca_comprometimento_e_concentracao(self):
        resumo = {
            "realizado": {
                "receitas": "5000.00",
                "despesas": "3000.00",
                "saldo": "2000.00",
            }
        }
        categorias = {
            "totalDespesasRealizadas": "3000.00",
            "categorias": [
                {"categoria": "Moradia", "valor": "1500.00"},
                {"categoria": "Alimentação", "valor": "900.00"},
                {"categoria": "Transporte", "valor": "300.00"},
                {"categoria": "Lazer", "valor": "200.00"},
                {"categoria": "Saúde", "valor": "100.00"},
            ],
        }

        resultado = calcular_indicadores_financeiros(resumo, categorias)

        self.assertEqual(resultado["taxaPoupancaPercentual"], "40.00")
        self.assertEqual(resultado["comprometimentoRendaPercentual"], "60.00")
        self.assertEqual(resultado["concentracaoTop3CategoriasPercentual"], "90.00")

    def test_denominadores_zero_retorna_indisponivel(self):
        resumo = {
            "realizado": {"receitas": "0.00", "despesas": "0.00", "saldo": "0.00"}
        }
        categorias = {"totalDespesasRealizadas": "0.00", "categorias": []}

        resultado = calcular_indicadores_financeiros(resumo, categorias)

        self.assertIsNone(resultado["taxaPoupancaPercentual"])
        self.assertIsNone(resultado["comprometimentoRendaPercentual"])
        self.assertIsNone(resultado["concentracaoTop3CategoriasPercentual"])

    def test_taxa_de_poupanca_pode_ser_negativa(self):
        resumo = {
            "realizado": {
                "receitas": "1000.00",
                "despesas": "1200.00",
                "saldo": "-200.00",
            }
        }
        categorias = {"totalDespesasRealizadas": "1200.00", "categorias": [
            {"categoria": "A", "valor": "1200.00"}
        ]}

        resultado = calcular_indicadores_financeiros(resumo, categorias)

        self.assertEqual(resultado["taxaPoupancaPercentual"], "-20.00")
        self.assertEqual(resultado["comprometimentoRendaPercentual"], "120.00")
        self.assertEqual(resultado["concentracaoTop3CategoriasPercentual"], "100.00")

    def test_concentracao_considera_no_maximo_tres_maiores_categorias(self):
        resumo = {
            "realizado": {
                "receitas": "1000.00",
                "despesas": "100.00",
                "saldo": "900.00",
            }
        }
        categorias = {
            "totalDespesasRealizadas": "100.00",
            "categorias": [
                {"categoria": "A", "valor": "40.00"},
                {"categoria": "B", "valor": "30.00"},
                {"categoria": "C", "valor": "20.00"},
                {"categoria": "D", "valor": "10.00"},
            ],
        }

        resultado = calcular_indicadores_financeiros(resumo, categorias)

        self.assertEqual(resultado["concentracaoTop3CategoriasPercentual"], "90.00")

    def test_arredonda_somente_resultado_final(self):
        resumo = {
            "realizado": {
                "receitas": "3.00",
                "despesas": "1.00",
                "saldo": "2.00",
            }
        }
        categorias = {
            "totalDespesasRealizadas": "1.00",
            "categorias": [{"categoria": "A", "valor": "1.00"}],
        }

        resultado = calcular_indicadores_financeiros(resumo, categorias)

        self.assertEqual(resultado["taxaPoupancaPercentual"], "66.67")
        self.assertEqual(resultado["comprometimentoRendaPercentual"], "33.33")


if __name__ == "__main__":
    unittest.main()
