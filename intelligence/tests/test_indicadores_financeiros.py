import unittest

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.indicadores import calcular_indicadores_financeiros


def transacao(
    id, tipo, valor, categoria_id=None, categoria=None, estado="realizada",
    data="2026-01-15T12:00:00.000Z",
):
    return {
        "id": id,
        "origem": "transacao",
        "tipo": tipo,
        "valor": valor,
        "dataLancamento": data,
        "vencimento": None,
        "estado": estado,
        "categoriaId": categoria_id,
        "categoria": categoria,
    }


def payload_com(
    transacoes,
    inicio="2026-01-01T03:00:00.000Z",
    fim="2026-02-01T03:00:00.000Z",
    tipo_analise="retrospectiva",
    referencia="2026-02-01T12:00:00.000Z",
    time_zone="America/Sao_Paulo",
):
    return PayloadRelatorioAnaliticoSchema.model_validate({
        "versaoContrato": "2.0",
        "contexto": {
            "modalidade": "personalizado",
            "tipoAnalise": tipo_analise,
            "periodoCompleto": tipo_analise == "retrospectiva",
            "granularidade": "mensal",
            "periodoSolicitado": {
                "inicio": inicio,
                "fimExclusivo": fim,
            },
            "janelaAnalise": {
                "inicio": "2025-02-01T03:00:00.000Z",
                "fimExclusivo": fim,
            },
            "timeZone": time_zone,
            "referencia": referencia,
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
        self.assertEqual(resultado["mediaMensalDespesas"], "3000.00")
        self.assertIsNone(resultado["volatilidadeMensalDespesasPercentual"])
        self.assertEqual(resultado["quantidadeMesesCompletos"], 1)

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
        fora["dataLancamento"] = "2026-02-01T03:00:00.000Z"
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

    def test_media_mensal_inclui_mes_completo_sem_despesas_como_zero(self):
        payload = payload_com(
            [
                transacao("jan", "despesa", "100.00", data="2026-01-15T12:00:00.000Z"),
                transacao("mar", "despesa", "300.00", data="2026-03-15T12:00:00.000Z"),
            ],
            inicio="2026-01-01T03:00:00.000Z",
            fim="2026-04-01T03:00:00.000Z",
            referencia="2026-04-01T12:00:00.000Z",
        )

        resultado = calcular_indicadores_financeiros(payload)

        self.assertEqual(resultado["quantidadeMesesCompletos"], 3)
        self.assertEqual(resultado["mediaMensalDespesas"], "133.33")
        self.assertEqual(resultado["volatilidadeMensalDespesasPercentual"], "93.54")

    def test_exclui_meses_parciais_nas_extremidades(self):
        payload = payload_com(
            [
                transacao("dez", "despesa", "900.00", data="2025-12-20T12:00:00.000Z"),
                transacao("jan", "despesa", "100.00", data="2026-01-15T12:00:00.000Z"),
                transacao("fev", "despesa", "800.00", data="2026-02-10T12:00:00.000Z"),
            ],
            inicio="2025-12-15T03:00:00.000Z",
            fim="2026-02-15T03:00:00.000Z",
            referencia="2026-03-01T12:00:00.000Z",
        )

        resultado = calcular_indicadores_financeiros(payload)

        self.assertEqual(resultado["quantidadeMesesCompletos"], 1)
        self.assertEqual(resultado["mediaMensalDespesas"], "100.00")
        self.assertIsNone(resultado["volatilidadeMensalDespesasPercentual"])

    def test_acompanhamento_nao_considera_mes_atual_incompleto(self):
        payload = payload_com(
            [
                transacao("jan", "despesa", "100.00", data="2026-01-15T12:00:00.000Z"),
                transacao("fev", "despesa", "300.00", data="2026-02-15T12:00:00.000Z"),
                transacao("mar", "despesa", "900.00", data="2026-03-10T12:00:00.000Z"),
            ],
            inicio="2026-01-01T03:00:00.000Z",
            fim="2026-04-01T03:00:00.000Z",
            tipo_analise="acompanhamento",
            referencia="2026-03-15T12:00:00.000Z",
        )

        resultado = calcular_indicadores_financeiros(payload)

        self.assertEqual(resultado["quantidadeMesesCompletos"], 2)
        self.assertEqual(resultado["mediaMensalDespesas"], "200.00")
        self.assertIsNone(resultado["volatilidadeMensalDespesasPercentual"])

    def test_acompanhamento_limita_indicadores_a_data_de_referencia(self):
        payload = payload_com([
            transacao("r-antes", "receita", "100.00",
                      data="2026-01-15T11:00:00.000Z"),
            transacao("d-antes", "despesa", "20.00", "a", "Moradia",
                      data="2026-01-15T11:00:00.000Z"),
            transacao("r-depois", "receita", "900.00",
                      data="2026-01-20T12:00:00.000Z"),
            transacao("d-depois", "despesa", "800.00", "b", "Lazer",
                      data="2026-01-20T12:00:00.000Z"),
        ], tipo_analise="acompanhamento",
           referencia="2026-01-15T12:00:00.000Z")

        resultado = calcular_indicadores_financeiros(payload)

        self.assertEqual(resultado["taxaPoupancaPercentual"], "80.00")
        self.assertEqual(resultado["comprometimentoRendaPercentual"], "20.00")
        self.assertEqual(resultado["concentracaoTop3CategoriasPercentual"], "100.00")

    def test_volatilidade_exige_tres_meses_completos_e_media_positiva(self):
        dois_meses = payload_com(
            [
                transacao("jan", "despesa", "100.00", data="2026-01-15T12:00:00.000Z"),
                transacao("fev", "despesa", "200.00", data="2026-02-15T12:00:00.000Z"),
            ],
            inicio="2026-01-01T03:00:00.000Z",
            fim="2026-03-01T03:00:00.000Z",
            referencia="2026-03-01T12:00:00.000Z",
        )
        resultado_dois = calcular_indicadores_financeiros(dois_meses)
        self.assertIsNone(resultado_dois["volatilidadeMensalDespesasPercentual"])

        tres_meses_zerados = payload_com(
            [],
            inicio="2026-01-01T03:00:00.000Z",
            fim="2026-04-01T03:00:00.000Z",
            referencia="2026-04-01T12:00:00.000Z",
        )
        resultado_zero = calcular_indicadores_financeiros(tres_meses_zerados)
        self.assertIsNone(resultado_zero["volatilidadeMensalDespesasPercentual"])


if __name__ == "__main__":
    unittest.main()
