import unittest

from pydantic import ValidationError

from app.schemas.relatorio_analitico import PayloadRelatorioAnaliticoSchema


def payload_valido():
    return {
        "versaoContrato": "2.0",
        "contexto": {
            "modalidade": "mensal",
            "tipoAnalise": "retrospectiva",
            "periodoCompleto": True,
            "granularidade": "semanal",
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
        "transacoes": [
            {
                "id": "transacao-1",
                "origem": "transacao",
                "tipo": "despesa",
                "valor": "125.50",
                "dataLancamento": "2026-01-15T12:00:00.000Z",
                "vencimento": "2026-01-20T12:00:00.000Z",
                "estado": "realizada",
                "categoriaId": "categoria-1",
                "categoria": "Alimentação",
            }
        ],
    }


class TestPayloadRelatorioAnaliticoSchema(unittest.TestCase):
    def test_aceita_payload_compativel_com_dto_node(self):
        payload = PayloadRelatorioAnaliticoSchema.model_validate(payload_valido())
        self.assertEqual(payload.versaoContrato, "2.0")
        self.assertEqual(payload.transacoes[0].valor, "125.50")
        self.assertEqual(payload.transacoes[0].estado, "realizada")

    def test_preserva_valor_em_notacao_cientifica_como_string(self):
        dados = payload_valido()
        dados["transacoes"][0]["valor"] = "1.25e+2"
        payload = PayloadRelatorioAnaliticoSchema.model_validate(dados)
        self.assertEqual(payload.transacoes[0].valor, "1.25e+2")

    def test_rejeita_modalidade_desconhecida(self):
        dados = payload_valido()
        dados["contexto"]["modalidade"] = "anual"
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_tipo_analise_incoerente_com_periodo(self):
        dados = payload_valido()
        dados["contexto"]["tipoAnalise"] = "acompanhamento"
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_versao_desconhecida(self):
        dados = payload_valido()
        dados["versaoContrato"] = "1.0"
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_valor_decimal_invalido(self):
        dados = payload_valido()
        dados["transacoes"][0]["valor"] = "R$ 125,50"
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_estado_nao_previsto_no_contrato(self):
        dados = payload_valido()
        dados["transacoes"][0]["estado"] = "cancelada"
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_intervalo_invertido(self):
        dados = payload_valido()
        dados["contexto"]["periodoSolicitado"] = {
            "inicio": "2026-02-01T00:00:00Z",
            "fimExclusivo": "2026-01-01T00:00:00Z",
        }
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_timezone_invalido(self):
        dados = payload_valido()
        dados["contexto"]["timeZone"] = "America/Lugar-Inexistente"
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_data_sem_fuso_horario(self):
        dados = payload_valido()
        dados["transacoes"][0]["dataLancamento"] = "2026-01-15T12:00:00"
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_campos_nao_previstos(self):
        dados = payload_valido()
        dados["transacoes"][0]["usuarioId"] = "nao-deveria-estar-no-payload"
        with self.assertRaises(ValidationError):
            PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_aceita_combinacoes_validas_de_tipo_e_estado(self):
        combinacoes = [
            ("receita", "realizada"),
            ("receita", "futura"),
            ("receita", "nao_realizada"),
            ("receita", "projecao"),
            ("receita", "inativa"),
            ("despesa", "realizada"),
            ("despesa", "futura"),
            ("despesa", "pendente"),
            ("despesa", "atrasada"),
            ("despesa", "projecao"),
            ("despesa", "inativa"),
            ("transferencia", "transferencia"),
        ]

        for tipo, estado in combinacoes:
            with self.subTest(tipo=tipo, estado=estado):
                dados = payload_valido()
                dados["transacoes"][0]["tipo"] = tipo
                dados["transacoes"][0]["estado"] = estado
                PayloadRelatorioAnaliticoSchema.model_validate(dados)

    def test_rejeita_combinacoes_invalidas_de_tipo_e_estado(self):
        combinacoes = [
            ("receita", "pendente"),
            ("receita", "atrasada"),
            ("despesa", "nao_realizada"),
            ("despesa", "transferencia"),
            ("transferencia", "realizada"),
            ("transferencia", "inativa"),
        ]

        for tipo, estado in combinacoes:
            with self.subTest(tipo=tipo, estado=estado):
                dados = payload_valido()
                dados["transacoes"][0]["tipo"] = tipo
                dados["transacoes"][0]["estado"] = estado
                with self.assertRaises(ValidationError):
                    PayloadRelatorioAnaliticoSchema.model_validate(dados)


if __name__ == "__main__":
    unittest.main()
