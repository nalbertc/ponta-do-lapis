import unittest

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema
from app.services.relatorio.categorias import calcular_despesas_por_categoria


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


def transacao(
    id, tipo="despesa", valor="100.00", estado="realizada",
    categoria_id=None, categoria=None, data="2026-01-15T12:00:00.000Z",
):
    return {
        "id": id, "origem": "transacao", "tipo": tipo, "valor": valor,
        "dataLancamento": data, "vencimento": None, "estado": estado,
        "categoriaId": categoria_id, "categoria": categoria,
    }


class TestDespesasPorCategoria(unittest.TestCase):
    def test_agrupa_por_id_e_soma_valores_e_quantidades(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", valor="100.00", categoria_id="cat-1", categoria="Moradia"),
            transacao("2", valor="50.25", categoria_id="cat-1", categoria="Moradia"),
            transacao("3", valor="30.00", categoria_id="cat-2", categoria="Transporte"),
        ]))
        self.assertEqual(resultado["totalDespesasRealizadas"], "180.25")
        self.assertEqual(resultado["quantidadeCategorias"], 2)
        moradia = next(c for c in resultado["categorias"] if c["categoriaId"] == "cat-1")
        self.assertEqual(moradia["valor"], "150.25")
        self.assertEqual(moradia["quantidade"], 2)

    def test_calcula_percentual_sobre_total_de_despesas_realizadas(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", valor="75.00", categoria_id="cat-1", categoria="Moradia"),
            transacao("2", valor="25.00", categoria_id="cat-2", categoria="Transporte"),
        ]))
        percentuais = {c["categoria"]: c["percentual"] for c in resultado["categorias"]}
        self.assertEqual(percentuais["Moradia"], "75.00")
        self.assertEqual(percentuais["Transporte"], "25.00")

    def test_ordena_por_valor_decrescente(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", valor="20.00", categoria_id="cat-1", categoria="Alimentação"),
            transacao("2", valor="80.00", categoria_id="cat-2", categoria="Moradia"),
            transacao("3", valor="50.00", categoria_id="cat-3", categoria="Transporte"),
        ]))
        self.assertEqual(
            [c["categoria"] for c in resultado["categorias"]],
            ["Moradia", "Transporte", "Alimentação"],
        )

    def test_agrupa_transacoes_sem_categoria(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", valor="10.00"),
            transacao("2", valor="15.00"),
        ]))
        self.assertEqual(resultado["quantidadeCategorias"], 1)
        self.assertEqual(resultado["categorias"][0]["categoria"], "Sem categoria")
        self.assertIsNone(resultado["categorias"][0]["categoriaId"])
        self.assertEqual(resultado["categorias"][0]["valor"], "25.00")

    def test_usa_nome_normalizado_quando_nao_ha_id(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", valor="10.00", categoria="  Alimentação "),
            transacao("2", valor="20.00", categoria="alimentação"),
        ]))
        self.assertEqual(resultado["quantidadeCategorias"], 1)
        self.assertEqual(resultado["categorias"][0]["quantidade"], 2)

    def test_exclui_pendentes_atrasadas_futuras_projecoes_e_nao_realizadas(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", valor="10.00", estado="realizada", categoria="Moradia"),
            transacao("2", valor="20.00", estado="pendente", categoria="Moradia"),
            transacao("3", valor="30.00", estado="atrasada", categoria="Moradia"),
            transacao("4", valor="40.00", estado="futura", categoria="Moradia"),
            transacao("5", valor="50.00", estado="projecao", categoria="Moradia"),
            transacao("6", tipo="receita", valor="60.00", estado="nao_realizada", categoria="Moradia"),
        ]))
        self.assertEqual(resultado["totalDespesasRealizadas"], "10.00")
        self.assertEqual(resultado["categorias"][0]["quantidade"], 1)

    def test_exclui_receitas_transferencias_e_inativas(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", tipo="receita", valor="100.00", categoria="Salário"),
            transacao("2", tipo="transferencia", valor="50.00", estado="transferencia", categoria="Transferência"),
            transacao("3", estado="inativa", valor="20.00", categoria="Moradia"),
        ]))
        self.assertEqual(resultado["totalDespesasRealizadas"], "0.00")
        self.assertEqual(resultado["categorias"], [])

    def test_respeita_limites_do_periodo(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", valor="10.00", data="2026-01-01T00:00:00.000Z", categoria="Dentro"),
            transacao("2", valor="20.00", data="2026-02-01T00:00:00.000Z", categoria="Fim"),
            transacao("3", valor="30.00", data="2025-12-31T23:59:59.999Z", categoria="Antes"),
        ]))
        self.assertEqual(resultado["totalDespesasRealizadas"], "10.00")
        self.assertEqual([c["categoria"] for c in resultado["categorias"]], ["Dentro"])

    def test_preserva_precisao_decimal_e_arredonda_percentual(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("1", valor="0.105", categoria_id="cat-1", categoria="A"),
            transacao("2", valor="0.105", categoria_id="cat-2", categoria="B"),
        ]))
        self.assertEqual(resultado["totalDespesasRealizadas"], "0.21")
        self.assertEqual(
            [c["percentual"] for c in resultado["categorias"]],
            ["50.00", "50.00"],
        )

    def test_acompanhamento_exclui_despesas_realizadas_apos_referencia(self):
        resultado = calcular_despesas_por_categoria(payload_com([
            transacao("antes", valor="25.00", categoria="Moradia",
                      data="2026-01-15T11:00:00.000Z"),
            transacao("depois", valor="75.00", categoria="Lazer",
                      data="2026-01-20T12:00:00.000Z"),
        ], tipo_analise="acompanhamento", referencia="2026-01-15T12:00:00.000Z"))

        self.assertEqual(resultado["totalDespesasRealizadas"], "25.00")
        self.assertEqual([c["categoria"] for c in resultado["categorias"]], ["Moradia"])

    def test_lista_vazia_retorna_estrutura_zerada(self):
        resultado = calcular_despesas_por_categoria(payload_com([]))
        self.assertEqual(resultado, {
            "totalDespesasRealizadas": "0.00",
            "quantidadeCategorias": 0,
            "categorias": [],
        })


if __name__ == "__main__":
    unittest.main()
