from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import List, Optional

from sqlmodel import Field, Relationship, SQLModel

# ------------------ ENUMS ------------------


class Sexo(str, Enum):
    MASCULINO = "MASCULINO"
    FEMININO = "FEMININO"
    OUTRO = "OUTRO"


class TipoTransacao(str, Enum):
    receita = "receita"
    despesa = "despesa"
    transferencia = "transferencia"


class Repeticao(str, Enum):
    DIARIA = "DIARIA"
    SEMANAL = "SEMANAL"
    QUINZENAL = "QUINZENAL"
    MENSAL = "MENSAL"
    BIMESTRAL = "BIMESTRAL"
    TRIMESTRAL = "TRIMESTRAL"
    SEMESTRAL = "SEMESTRAL"
    ANUAL = "ANUAL"


class InsightType(str, Enum):
    ALERTA = "ALERTA"
    INFO = "INFO"
    DICA = "DICA"
    TENDENCIA = "TENDENCIA"
    ANOMALIA = "ANOMALIA"
    POSITIVO = 'POSITIVO'
    NEGATIVO = "NEGATIVO"

# ------------------ MODELS ------------------


class Usuario(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    nome: str
    email: str
    senha: str
    sexo: Optional[Sexo] = None
    tokenRecuperacaoSenha: Optional[str] = None
    dataExpiracaoToken: Optional[datetime] = None
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    contas: List["Conta"] = Relationship(back_populates="usuario")
    transacoes: List["Transacao"] = Relationship(back_populates="usuario")
    categorias: List["Categoria"] = Relationship(back_populates="usuario")
    subcategorias: List["SubCategoria"] = Relationship(
        back_populates="usuario")
    metas: List["Meta"] = Relationship(back_populates="usuario")
    insights: List["Insight"] = Relationship(back_populates="usuario")


class Conta(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    nome: str
    descricao: Optional[str] = None
    valor: Decimal
    limiteGasto: Optional[Decimal] = None
    ehVisivel: bool = True
    ehCartao: bool = True
    diaFechaFatura: datetime
    diaPagamentoCartao: datetime
    usuarioId: str = Field(foreign_key="usuario.id")
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    usuario: Usuario = Relationship(back_populates="contas")

    transacoes: List["Transacao"] = Relationship(
        back_populates="conta",
        sa_relationship_kwargs={"foreign_keys": "Transacao.contaId"}
    )
    transacoesDestino: List["Transacao"] = Relationship(
        back_populates="contaDestino",
        sa_relationship_kwargs={"foreign_keys": "Transacao.contaDestinoId"}
    )
    metas: List["Meta"] = Relationship(back_populates="conta")


class Categoria(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    nome: str
    descricao: Optional[str] = None
    icone: str
    cor: str
    tipo: TipoTransacao
    limiteGastro: Optional[Decimal] = None
    usuarioId: Optional[str] = Field(default=None, foreign_key="usuario.id")
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    usuario: Optional[Usuario] = Relationship(back_populates="categorias")
    subcategorias: List["SubCategoria"] = Relationship(
        back_populates="categoria")
    transacoes: List["Transacao"] = Relationship(back_populates="categoria")


class SubCategoria(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    nome: str
    descricao: Optional[str] = None
    icone: str
    limiteGastro: Optional[Decimal] = None
    categoriaId: str = Field(foreign_key="categoria.id")
    usuarioId: str = Field(foreign_key="usuario.id")
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    categoria: Categoria = Relationship(back_populates="subcategorias")
    usuario: Usuario = Relationship(back_populates="subcategorias")
    transacoes: List["Transacao"] = Relationship(back_populates="subcategoria")


class Transacao(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    tipo: TipoTransacao
    valor: Decimal
    descricao: str
    dataLancamento: datetime
    pagarAte: datetime
    pago: bool
    usuarioId: str = Field(foreign_key="usuario.id")
    contaId: str = Field(foreign_key="conta.id")
    contaDestinoId: Optional[str] = Field(default=None, foreign_key="conta.id")
    categoriaId: Optional[str] = Field(
        default=None, foreign_key="categoria.id")
    subCategoriaId: Optional[str] = Field(
        default=None, foreign_key="subcategoria.id")
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    usuario: Usuario = Relationship(back_populates="transacoes")
    conta: Conta = Relationship(
        back_populates="transacoes",
        sa_relationship_kwargs={"foreign_keys": "Transacao.contaId"}
    )
    contaDestino: Optional[Conta] = Relationship(
        back_populates="transacoesDestino",
        sa_relationship_kwargs={"foreign_keys": "Transacao.contaDestinoId"}
    )
    categoria: Optional[Categoria] = Relationship(back_populates="transacoes")
    subcategoria: Optional[SubCategoria] = Relationship(
        back_populates="transacoes")
    agendamentos: List["Agendamento"] = Relationship(
        back_populates="transacao")


class Agendamento(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    frequencia: Repeticao
    proximaExecucao: datetime
    valor: Decimal
    repetirAte: Optional[datetime] = None
    ativa: bool = True
    pagarAte: datetime
    pago: bool = False
    agendamentoAnteriorId: Optional[str] = None
    proximoAgendamentoId: Optional[str] = None
    transacaoId: str = Field(foreign_key="transacao.id")
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    transacao: Transacao = Relationship(back_populates="agendamentos")


class Meta(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    descricao: str
    objetivo: Decimal
    dataConclusao: datetime
    usuarioId: str = Field(foreign_key="usuario.id")
    contaId: str = Field(foreign_key="conta.id")
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    usuario: Usuario = Relationship(back_populates="metas")
    conta: Conta = Relationship(back_populates="metas")


class Insight(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    periodo: Repeticao
    tipo: InsightType
    titulo: str
    descricao: str
    usuarioId: str = Field(foreign_key="usuario.id")
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataExpiracao: datetime
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    usuario: Usuario = Relationship(back_populates="insights")
