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
    POSITIVO = "POSITIVO"
    NEGATIVO = "NEGATIVO"


class ClassificacaoMovimentacao(str, Enum):
    REGULAR = "REGULAR"
    SAZONAL = "SAZONAL"
    EXTRAORDINARIA = "EXTRAORDINARIA"


class DinamicaRecebimento(str, Enum):
    FIXO_DATAS_CERTAS = "FIXO_DATAS_CERTAS"
    FIXO_COM_EXTRAS = "FIXO_COM_EXTRAS"
    MUITO_VARIAVEL = "MUITO_VARIAVEL"


class EstiloPagamento(str, Enum):
    A_VISTA = "A_VISTA"
    CARTAO_SEM_PARCELAR = "CARTAO_SEM_PARCELAR"
    PARCELA_FREQUENTE = "PARCELA_FREQUENTE"


class PrevisibilidadeGastosMaiores(str, Enum):
    SEI_OS_MESES = "SEI_OS_MESES"
    SEI_QUE_EXISTE_SURPREENDE = "SEI_QUE_EXISTE_SURPREENDE"
    NAO_PENSA_ATE_CHEGAR = "NAO_PENSA_ATE_CHEGAR"


class SensibilidadeOrcamento(str, Enum):
    FIXOS_ALTOS = "FIXOS_ALTOS"
    MICROGASTOS = "MICROGASTOS"
    IMPREVISTOS = "IMPREVISTOS"


class ComprometimentoRenda(str, Enum):
    QUASE_TUDO = "QUASE_TUDO"
    METADE = "METADE"
    POUCO = "POUCO"


class PerfilUtilizador(str, Enum):
    METODICO = "METODICO"
    EQUILIBRANTE = "EQUILIBRANTE"
    DINAMICO = "DINAMICO"


# ------------------ MODELS ------------------

class Usuario(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    nome: str
    email: str
    senha: str
    sexo: Optional[Sexo] = None
    nascimento: Optional[datetime] = None
    descricao: Optional[str] = Field(default=None)  # Prisma: @db.Text
    tokenRecuperacaoSenha: Optional[str] = None
    dataExpiracaoToken: Optional[datetime] = None
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    # relations
    contas: List["Conta"] = Relationship(back_populates="usuario")
    transacaoes: List["Transacao"] = Relationship(back_populates="usuario")
    categorias: List["Categoria"] = Relationship(back_populates="usuario")
    subcategorias: List["SubCategoria"] = Relationship(
        back_populates="usuario")
    metas: List["Meta"] = Relationship(back_populates="usuario")
    insights: List["Insight"] = Relationship(back_populates="usuario")

    perfilFinanceiro: Optional["PerfilFinanceiro"] = Relationship(
        back_populates="usuario")


class PerfilFinanceiro(SQLModel, table=True):
    __tablename__ = "PerfilFinanceiro"
    id: str = Field(default=None, primary_key=True)

    usuarioId: str = Field(foreign_key="usuario.id", index=True)
    # Prisma: usuarioId @unique (faça unique no DDL/migration)
    usuario: Usuario = Relationship(back_populates="perfilFinanceiro")

    dinamicaRecebimento: Optional[DinamicaRecebimento] = None
    estiloPagamento: Optional[EstiloPagamento] = None
    previsibilidadeGastosMaiores: Optional[PrevisibilidadeGastosMaiores] = None
    sensibilidadeOrcamento: Optional[SensibilidadeOrcamento] = None
    comprometimentoRenda: Optional[ComprometimentoRenda] = None

    pontuacao: Optional[Decimal] = None
    classificacao: Optional[PerfilUtilizador] = None

    versao: int = Field(default=1)
    preenchidoEm: Optional[datetime] = None
    atualizadoEm: datetime = Field(default_factory=datetime.utcnow)
    criadoEm: datetime = Field(default_factory=datetime.utcnow)

    preenchidoNoOnboarding: bool = Field(default=False)


class Categoria(SQLModel, table=True):
    __tablename__ = "categoria"

    id: Optional[str] = Field(default=None, primary_key=True)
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
    Transacao: List["Transacao"] = Relationship(back_populates="categoria")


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
    transacao: List["Transacao"] = Relationship(back_populates="subcategoria")


class Conta(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    nome: str
    descricao: Optional[str] = None
    valor: Decimal
    icone: str
    limiteGasto: Optional[Decimal] = None
    ehVisivel: bool
    ehCartao: bool = Field(default=False)
    diaFechaFatura: Optional[int] = None
    diaPagamentoCartao: Optional[int] = None
    cor: str
    usuarioId: str = Field(foreign_key="usuario.id")
    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    usuario: Usuario = Relationship(back_populates="contas")

    metas: List["Meta"] = Relationship(back_populates="conta")

    # relações com nomes e chaves equivalentes ao Prisma
    transacoes: List["Transacao"] = Relationship(
        back_populates="conta",
        sa_relationship_kwargs={"foreign_keys": "Transacao.contaId"},
    )
    transacoesDestino: List["Transacao"] = Relationship(
        back_populates="contaDestino",
        sa_relationship_kwargs={"foreign_keys": "Transacao.contaDestinoId"},
    )


class Transacao(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    tipo: TipoTransacao
    valor: Decimal
    descricao: str
    pago: bool

    dataLancamento: datetime
    pagarAte: Optional[datetime] = None
    dataPagamento: Optional[datetime] = None

    usuarioId: str = Field(foreign_key="usuario.id")
    contaId: str = Field(foreign_key="conta.id")
    contaDestinoId: Optional[str] = Field(default=None, foreign_key="conta.id")
    categoriaId: Optional[str] = Field(
        default=None, foreign_key="categoria.id")
    subCategoriaId: Optional[str] = Field(
        default=None, foreign_key="subcategoria.id")

    classificacao: Optional[ClassificacaoMovimentacao] = None

    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    agendamentos: List["Agendamento"] = Relationship(
        back_populates="transacao")

    categoria: Optional[Categoria] = Relationship(back_populates="Transacao")
    conta: Conta = Relationship(
        back_populates="transacoes",
        sa_relationship_kwargs={"foreign_keys": "Transacao.contaId"},
    )
    contaDestino: Optional[Conta] = Relationship(
        back_populates="transacoesDestino",
        sa_relationship_kwargs={"foreign_keys": "Transacao.contaDestinoId"},
    )
    subcategoria: Optional[SubCategoria] = Relationship(
        back_populates="transacao")
    usuario: Usuario = Relationship(back_populates="transacaoes")


class Agendamento(SQLModel, table=True):
    __tablename__ = "agendamento"

    id: Optional[str] = Field(default=None, primary_key=True)
    frequencia: Repeticao
    proximaExecucao: datetime
    valor: Decimal
    repetirAte: Optional[datetime] = None
    ativa: bool = Field(default=True)

    pago: bool = Field(default=False)
    pagarAte: Optional[datetime] = None
    dataPagamento: Optional[datetime] = None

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
    __tablename__ = "insight"

    # Prisma usa cuid(); aqui fica string
    id: Optional[str] = Field(default=None, primary_key=True)
    periodo: Repeticao
    tipo: InsightType
    titulo: str
    descricao: str

    dataCriacao: datetime = Field(default_factory=datetime.utcnow)
    dataExpiracao: datetime
    dataAtualizacao: datetime = Field(default_factory=datetime.utcnow)

    usuarioId: str = Field(foreign_key="usuario.id")

    usuario: Usuario = Relationship(back_populates="insights")
