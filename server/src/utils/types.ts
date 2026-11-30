import { Decimal } from "@prisma/client/runtime/library";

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
  usuarioId: string | null;
  dataCriacao: Date;
  dataAtualizacao: Date;
  subcategorias?: Subcategoria[] | null;
  Transacao?: Transacao[] | null;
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
  ehVisivel: boolean;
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
  limiteGasto?: number | null;
  ehVisivel: boolean;
  usuarioId: string;
  integracaoBancariaId?: string | null;
  dataCriacao: Date;
  dataAtualizacao: Date;
}

export interface Agendamentos {
  id: string;
  frequencia: string;
  proximaExecucao: Date;
  repetirAte: Date | null;
  ativa: boolean;
  pago: boolean;
  transacaoId: string;
  agendamentoAnteriorId: string | null;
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
  valor: number | Decimal;
  descricao?: string | null;
  dataLancamento: Date;
  pago: boolean;
  agendamentoAnteriorId?: string;
  usuarioId: string;
  contaId: string;
  contaDestinoId?: string | null;
  categoriaId: string | null;
  subCategoriaId?: string | null;
  dataCriacao: Date;
  dataAtualizacao: Date;
  Agendamentos: Agendamentos[];
  Categoria?: Categoria | null;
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
  };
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
    saldoAjustado: number;
    saldoProjetado: number;
    receitasAjustadas: number;
    receitas: number;
    despesasAjustadas: number;
    despesas: number;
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
