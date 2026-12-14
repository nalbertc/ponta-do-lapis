import unittest
from decimal import Decimal

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.evolucao_categorias import calcular_evolucao_categorias


def transacao(id, valor, categoria_id, categoria, data="2026-01-15T12:00:00.000Z",
              tipo="despesa", estado="realizada"):
    return {
        "id": id, "origem": "transacao", "tipo": tipo, "valor": valor,
        "dataLancamento": data, "vencimento": None, "estado": estado,
        "categoriaId": categoria_id, "categoria": categoria,
    }


def payload_com(transacoes, granularidade="semanal",
                tipo_analise="retrospectiva",
                referencia="2026-02-01T12:00:00.000Z"):
    return PayloadRelatorioAnaliticoSchema.model_validate({
        "versaoContrato": "2.0",
        "contexto": {
            "modalidade": "mensal", "tipoAnalise": tipo_analise,
            "periodoCompleto": tipo_analise == "retrospectiva",
            "granularidade": granularidade,
            "periodoSolicitado": {
                "inicio": "2026-01-01T03:00:00.000Z",
                "fimExclusivo": "2026-02-01T03:00:00.000Z",
            },
            "janelaAnalise": {
                "inicio": "2025-12-01T03:00:00.000Z",
                "fimExclusivo": "2026-02-01T03:00:00.000Z",
            },
            "timeZone": "America/Sao_Paulo", "referencia": referencia,
        },
        "transacoes": transacoes,
    })


class TestEvolucaoCategorias(unittest.TestCase):
    def test_distribui_valores_nos_agrupamentos_e_preserva_zeros(self):
        resultado = calcular_evolucao_categorias(payload_com([
            transacao("1", "100.00", "a", "Alimentação",
                      "2026-01-06T12:00:00.000Z"),
            transacao("2", "50.00", "a", "Alimentação",
                      "2026-01-20T12:00:00.000Z"),
            transacao("3", "30.00", "b", "Transporte",
                      "2026-01-20T12:00:00.000Z"),
        ]))
        alimentacao = next(c for c in resultado["categorias"] if c["categoria"] == "Alimentação")
        self.assertEqual(alimentacao["total"], "150.00")
        self.assertEqual(sum(Decimal(g["valor"]) for g in alimentacao["agrupamentos"]), Decimal("150.00"))
        self.assertTrue(any(g["valor"] == "0.00" for g in alimentacao["agrupamentos"]))
        self.assertEqual(resultado["granularidade"], "semanal")

    def test_limita_a_cinco_categorias_e_agrupa_demais_em_outras(self):
        transacoes = [
            transacao(str(i), str(100 - i), f"id-{i}", f"Categoria {i}")
            for i in range(1, 8)
        ]
        resultado = calcular_evolucao_categorias(payload_com(transacoes))
        self.assertEqual(len(resultado["categorias"]), 6)
        outras = resultado["categorias"][-1]
        self.assertEqual(outras["categoria"], "Outras")
        self.assertEqual(outras["total"], "187.00")

    def test_total_de_outras_corresponde_a_soma_dos_agrupamentos_temporais(self):
        transacoes = [
            transacao(str(i), str(100 - i), f"id-{i}", f"Categoria {i}")
            for i in range(1, 6)
        ]
        transacoes.extend([
            transacao("6", "94.00", "id-6", "Categoria 6",
                      "2026-01-06T12:00:00.000Z"),
            transacao("7", "93.00", "id-7", "Categoria 7",
                      "2026-01-20T12:00:00.000Z"),
        ])

        resultado = calcular_evolucao_categorias(payload_com(transacoes))
        outras = next(c for c in resultado["categorias"] if c["categoria"] == "Outras")

        self.assertEqual(outras["total"], "187.00")
        self.assertEqual(
            sum(Decimal(grupo["valor"]) for grupo in outras["agrupamentos"]),
            Decimal("187.00"),
        )
        valores_por_grupo = [
            Decimal(grupo["valor"]) for grupo in outras["agrupamentos"]
        ]
        self.assertEqual(sum(valores_por_grupo), Decimal("187.00"))
        self.assertEqual(sum(valor > 0 for valor in valores_por_grupo), 2)

    def test_considera_somente_despesas_realizadas_no_periodo(self):
        resultado = calcular_evolucao_categorias(payload_com([
            transacao("1", "20.00", "a", "Alimentação"),
            transacao("2", "30.00", "b", "Pendente", estado="pendente"),
            transacao("3", "40.00", "c", "Receita", tipo="receita"),
            transacao("4", "50.00", "d", "Fora", data="2026-02-01T03:00:00.000Z"),
        ]))
        self.assertEqual(len(resultado["categorias"]), 1)
        self.assertEqual(resultado["categorias"][0]["total"], "20.00")

    def test_categoria_sem_id_e_sem_nome_e_identificada(self):
        resultado = calcular_evolucao_categorias(payload_com([
            transacao("1", "10.00", None, None),
            transacao("2", "15.00", None, "  "),
        ]))
        self.assertEqual(resultado["categorias"][0]["categoria"], "Sem categoria")
        self.assertEqual(resultado["categorias"][0]["total"], "25.00")

    def test_usa_granularidade_diaria_e_mensal(self):
        diario = calcular_evolucao_categorias(payload_com(
            [transacao("1", "12.00", "a", "Alimentação")],
            granularidade="diaria",
        ))
        mensal = calcular_evolucao_categorias(payload_com(
            [transacao("1", "12.00", "a", "Alimentação")],
            granularidade="mensal",
        ))
        self.assertEqual(diario["granularidade"], "diaria")
        self.assertEqual(mensal["granularidade"], "mensal")
        self.assertEqual(
            diario["categorias"][0]["agrupamentos"][0]["valor"], "0.00"
        )
        self.assertEqual(
            sum(Decimal(g["valor"]) for g in mensal["categorias"][0]["agrupamentos"]),
            Decimal("12.00"),
        )

    def test_acompanhamento_corta_na_data_de_referencia(self):
        resultado = calcular_evolucao_categorias(payload_com(
            [transacao("1", "10.00", "a", "Alimentação",
                       "2026-01-20T12:00:00.000Z")],
            tipo_analise="acompanhamento",
            referencia="2026-01-10T12:00:00.000Z",
        ))
        self.assertEqual(resultado["categorias"], [])

    def test_acompanhamento_preserva_categoria_com_valores_antes_da_referencia(self):
        resultado = calcular_evolucao_categorias(payload_com(
            [
                transacao("1", "25.00", "a", "Alimentação",
                          "2026-01-08T12:00:00.000Z"),
                transacao("2", "40.00", "a", "Alimentação",
                          "2026-01-20T12:00:00.000Z"),
            ],
            tipo_analise="acompanhamento",
            referencia="2026-01-15T12:00:00.000Z",
        ))
        self.assertEqual(len(resultado["categorias"]), 1)
        categoria = resultado["categorias"][0]
        self.assertEqual(categoria["total"], "25.00")
        self.assertEqual(
            sum(Decimal(grupo["valor"]) for grupo in categoria["agrupamentos"]),
            Decimal("25.00"),
        )


if __name__ == "__main__":
    unittest.main()
