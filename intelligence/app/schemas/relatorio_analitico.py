"""Schemas de entrada do contrato Node -> serviço analítico para relatórios."""

import re
from datetime import datetime
from decimal import Decimal, InvalidOperation
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, field_validator, model_validator


OrigemFinanceira = Literal["transacao", "agendamento", "projecao"]
TipoTransacao = Literal["receita", "despesa", "transferencia"]
EstadoFinanceiro = Literal[
    "realizada",
    "futura",
    "pendente",
    "atrasada",
    "nao_realizada",
    "projecao",
    "transferencia",
    "inativa",
]

# Mantém a mesma gramática aceita pelo DTO TypeScript, incluindo notação
# científica. A conversão para Decimal valida o valor sem usar ponto flutuante.
_PADRAO_DECIMAL = re.compile(r"^-?\d+(\.\d+)?([eE][+-]?\d+)?$")


class ContratoBase(BaseModel):
    model_config = ConfigDict(extra="forbid")


class IntervaloRelatorioSchema(ContratoBase):
    inicio: datetime
    fimExclusivo: datetime

    @field_validator("inicio", "fimExclusivo")
    @classmethod
    def validar_data_com_fuso(cls, valor: datetime) -> datetime:
        if valor.tzinfo is None or valor.utcoffset() is None:
            raise ValueError("A data deve conter informação de fuso horário")
        return valor

    @model_validator(mode="after")
    def validar_ordem_intervalo(self):
        if self.inicio >= self.fimExclusivo:
            raise ValueError("inicio deve ser anterior a fimExclusivo")
        return self


class ContextoRelatorioSchema(ContratoBase):
    modalidade: Literal["semanal", "mensal", "semestral", "personalizado"]
    tipoAnalise: Literal["acompanhamento", "retrospectiva"]
    periodoCompleto: bool
    granularidade: Literal["diaria", "semanal", "mensal"]
    periodoSolicitado: IntervaloRelatorioSchema
    janelaAnalise: IntervaloRelatorioSchema
    timeZone: str
    referencia: datetime

    @model_validator(mode="after")
    def validar_classificacao_periodo(self):
        if self.periodoCompleto != (self.tipoAnalise == "retrospectiva"):
            raise ValueError("tipoAnalise deve ser coerente com periodoCompleto")
        return self

    @field_validator("timeZone")
    @classmethod
    def validar_time_zone_iana(cls, valor: str) -> str:
        try:
            ZoneInfo(valor)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError("timeZone deve ser um identificador IANA válido")
        return valor

    @field_validator("referencia")
    @classmethod
    def validar_referencia_com_fuso(cls, valor: datetime) -> datetime:
        if valor.tzinfo is None or valor.utcoffset() is None:
            raise ValueError("referencia deve conter informação de fuso horário")
        return valor


class TransacaoRelatorioSchema(ContratoBase):
    id: str
    origem: OrigemFinanceira
    tipo: TipoTransacao
    valor: str
    dataLancamento: datetime
    vencimento: datetime | None
    estado: EstadoFinanceiro
    categoriaId: str | None
    categoria: str | None

    @field_validator("id")
    @classmethod
    def validar_id_nao_vazio(cls, valor: str) -> str:
        if not valor.strip():
            raise ValueError("id não pode ser vazio")
        return valor

    @field_validator("valor")
    @classmethod
    def validar_valor_decimal(cls, valor: str) -> str:
        if not _PADRAO_DECIMAL.fullmatch(valor):
            raise ValueError("valor deve ser uma string decimal válida")
        try:
            numero = Decimal(valor)
        except InvalidOperation:
            raise ValueError("valor decimal inválido")
        if not numero.is_finite():
            raise ValueError("valor deve ser finito")
        return valor

    @field_validator("dataLancamento", "vencimento")
    @classmethod
    def validar_datas_com_fuso(cls, valor: datetime | None) -> datetime | None:
        if valor is not None and (
            valor.tzinfo is None or valor.utcoffset() is None
        ):
            raise ValueError("As datas devem conter informação de fuso horário")
        return valor

    @model_validator(mode="after")
    def validar_combinacao_tipo_estado(self):
        combinacoes_validas = {
            "receita": {
                "realizada",
                "futura",
                "nao_realizada",
                "projecao",
                "inativa",
            },
            "despesa": {
                "realizada",
                "futura",
                "pendente",
                "atrasada",
                "projecao",
                "inativa",
            },
            "transferencia": {"transferencia"},
        }

        if self.estado not in combinacoes_validas[self.tipo]:
            raise ValueError(
                f"Combinação inválida de tipo e estado: "
                f"{self.tipo}/{self.estado}"
            )
        return self


class PayloadRelatorioAnaliticoSchema(ContratoBase):
    versaoContrato: Literal["2.0"]
    contexto: ContextoRelatorioSchema
    transacoes: list[TransacaoRelatorioSchema]
