export interface Transacao {
  id: string | null;
  tipo: "receita" | "despesa" | "transferencia";
  valor: number;
  descricao?: string | null;
  dataLancamento: Date;
  pago: boolean;
  usuarioId: string;
  contaId: string;
  contaDestinoId?: string | null;
  categoriaId: string;
  subCategoriaId?: string | null;
  dataCriacao: Date;
  dataAtualizacao: Date;
  Agendamentos: Agendamentos[];
  Categoria?: Categoria;
  Subcategoria?: Subcategoria;
  Conta?: Conta;
}

export interface Categoria {
  id: string;
  nome: string;
  descricao?: string | null;
  icone: string;
  tipo: string;
  cor: string;
  usuarioId: string;
  dataCriacao: Date;
  dataAtualizacao: Date;
  subcategorias?: Subcategoria[];
  Transacao: Transacao[];
}

export interface Subcategoria {
  id: string;
  nome: string;
  descricao?: string | null;
  icone: string;
  categoriaId: string;
  usuarioId: string;
  dataCriacao: Date;
  dataAtualizacao: Date;
}

export interface Contas {
  id: string;
  nome: string;
  descricao?: string | null;
  limiteGasto?: number | null;
  valor: number;
  cor: string;
  ehVisivel: boolean;
  ehCartao: boolean;
  icone: string;
  dataCriacao: Date;
  dataAtualizacao: Date;
  usuarioId: string;
  integracaoBancariaId: null;
  Transacoes?: Transacao[];
}

export interface Conta {
  id: string;
  nome: string;
  descricao?: string | null;
  valor: number;
  cor: string;
  icone?: string;
  limiteGasto?: number | null;
  ehVisivel: boolean;
  usuarioId: string;
  integracaoBancariaId?: string | null;
  dataCriacao: Date;
  dataAtualizacao: Date;
  ehCartao: boolean;
  diaFechaFatura?: number | null;
  diaPagamentoCartao?: number | null;
}

export interface Agendamentos {
  id: string;
  frequencia: string;
  proximaExecucao: Date;
  repetirAte?: Date;
  ativa: boolean;
  pago: boolean;
  transacaoId: string;
  agendamentoAnteriorId?: string;
  dataCriacao: Date;
  dataAtualizacao: Date;
}

export type Frequencia =
  | "DIARIA"
  | "SEMANAL"
  | "QUINZENAL"
  | "MENSAL"
  | "BIMESTRAL"
  | "TRIMESTRAL"
  | "SEMESTRAL"
  | "ANUAL";

export interface TransacaoVirtual {
  id: string | null;
  tipo: "receita" | "despesa" | "transferencia";
  valor: number;
  descricao?: string | null;
  dataLancamento: Date;
  pago: boolean;
  agendamentoAnteriorId?: string;
  usuarioId: string;
  contaId: string;
  contaDestinoId?: string | null;
  categoriaId: string;
  subCategoriaId?: string | null;
  dataCriacao: Date;
  dataAtualizacao: Date;
  Agendamentos: Agendamentos[];
  Categoria?: Categoria;
  Subcategoria?: Subcategoria;
  Conta?: Conta;
}

export interface Rest {
  valorDespesas: number;
  valorReceitas: number;
  transacoes: TransacaoVirtual[];
  valorFuturoDespesas: number;
  valorFuturoReceitas: number;
  balanco: number;
  projecao: number;
  patrimonio: number;
  recentes: {
    id: string;
    data: Date;
    tipo: "transacao" | "conta" | "categoria" | "subcategoria";
    desc: string;
    icone?: string | undefined;
    cor?: string | undefined;
    transacao?: "receita" | "despesa" | "transferencia" | undefined;
  }[];
  insights: Insights[];
  categorias: {
    id: string;
    nome: string;
    valor: number;
    cor: string;
    tipo: "despesa" | "receita";
  }[];
  values: {
    labels: string[];
    receitas: [];
    despesas: [];
    saldoAcumulado: [];
    values: {
      labels: string[];
      receitas: number[];
      despesas: number[];
      saldoAcumulado: number[];
    };
  };
}

export interface GrupoObrigacoes {
  quantidade: number;
  valor: number;
}

export interface ObrigacaoClassificada {
  id: string;
  descricao?: string;
  tipo: "despesa";
  valor: number;
  pago: false;
  dataLancamento: string;
  pagarAte?: string | null;
  vencimento: string;
  origem: "transacao" | "agendamento";
  status: "futura" | "pendente" | "atrasada";
}

export interface ResumoObrigacoes {
  futuras: GrupoObrigacoes;
  pendentes: GrupoObrigacoes;
  atrasadas: GrupoObrigacoes;
  totalAberto: GrupoObrigacoes;
  itens: ObrigacaoClassificada[];
}

export interface IDashboard {
  isf: number;
  avanco: {
    meses: {
      labels: string[];
      receitas: number[];
      despesas: number[];
      saldoAcumulado: number[];
    };
    dias: {
      labels: string[];
      receitas: number[];
      despesas: number[];
      saldoAcumulado: number[];
    };
  };
  obrigacoesPeriodo: ResumoObrigacoes;
  balancoPeriodo: {
    valorReceitas: number;
    valorReceitasFuturas: number;
    valorDespesas: number;
    valorDespesasFuturas: number;
    balanco: number;
    projecao: number;
  };
  patrimonio: number;
  categorias: {
    id: string;
    nome: string;
    valor: number;
    cor: string;
    tipo: "despesa" | "receitas";
  }[];
  atividadesRecentes: IAtividadesRecentes[];
  transacoes: TransacaoFiltradas[];
  insights: Insights[];
}

export interface Analise {
  saldoInicial: number;
  periodo: {
    inicio: Date;
    fim: Date;
  };
  ajustes: {
    ajusteDespesa: number;
    ajusteReceita: number;
  };
  resultados: {
    receita: number;
    receitaPrevista: number;
    despesa: number;
    despesaPrevista: number;
    saldo: number;
    saldoPrevisto: number;
    receitasApuradasAjustadas: number;
    receitasPrevistaAjustadas: number;
    despesasaAPuradasAjustadas: number;
    despesasPrevistaAjustadas: number;
    saldoApuradoAjustado: number;
    saldoprevistoAjustado: number;
  };
  criterios: Criterio[];
}

export interface TransacaoAjustada {
  descricao: string;
  valor: number;
  pago: boolean;
  categoria: string;
}

export interface Criterio {
  campo: keyof TransacaoAjustada;
  condicao:
    | "igual"
    | "diferente"
    | "maiorQue"
    | "menorQue"
    | "entre"
    | "contém";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  valor: any; // Pode ser string, número, ou array dependendo do critério
}

export interface Insights {
  id: string;
  tipo:
    | "ALERTA"
    | "INFO"
    | "DICA"
    | "TENDENCIA"
    | "ANOMALIA"
    | "POSITIVO"
    | "NEGATIVO";
  titulo: string;
  descricao: string;
  dataCriacao: string;
}

export interface TransacaoFiltradas {
  id: string;
  descricao: string;
  tipo: "despesa" | "receita" | "transferencia";
  valor: number;
  pago: boolean;
  categoriaId: string;
  categoria: "Pet";
  dataLancamento: Date;
  usuarioId: string;
  contaId: string;
  contaDestinoId?: string | null;
  transacaoOrigem: string;
  origem: "transacao" | "agendamento" | "projecao";
}

export interface IAtividadesRecentes {
  id: string;
  data: Date;
  tipo: "transacao" | "conta" | "categoria" | "subcategoria";
  desc: string;
  icone?: string;
  cor?: string;
  transacao?: "receita" | "despesa" | "transferencia";
}

export interface IQuestionario {
  dinamicaRecebimento: DinamicaRecebimento;
  estiloPagamento: EstiloPagamento;
  previsibilidadeGastosMaiores: PrevisibilidadeGastosMaiores;
  sensibilidadeOrcamento: SensibilidadeOrcamento;
  comprometimentoRenda: ComprometimentoRenda;
}

export type DinamicaRecebimento =
  | "FIXO_DATAS_CERTAS" // salário/valores fixos
  | "FIXO_COM_EXTRAS" // base fixa + extras
  | "MUITO_VARIAVEL"; // autônomo/variável

export type EstiloPagamento =
  | "A_VISTA" // pix/débito
  | "CARTAO_SEM_PARCELAR" // cartão mas evita parcelar
  | "PARCELA_FREQUENTE"; // parcela para distribuir

export type PrevisibilidadeGastosMaiores =
  | "SEI_OS_MESES" // sabe em quais meses
  | "SEI_QUE_EXISTE_SURPREENDE" // sabe que existe mas surpreende
  | "NAO_PENSA_ATE_CHEGAR"; // não planeja

export type SensibilidadeOrcamento =
  | "FIXOS_ALTOS" // aluguel/financiamento
  | "MICROGASTOS" // delivery/café/lazer
  | "IMPREVISTOS"; // saúde/manutenção

export type ComprometimentoRenda =
  | "QUASE_TUDO" // muito preso
  | "METADE" // equilibrado
  | "POUCO"; // decide no mês

export interface IRelatorio {
  id: string;
  titulo: string;
  descricao: string;
}
