import { TipoTransacao } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "../database";

export type StatusObrigacao = "futura" | "pendente" | "atrasada";
export type OrigemObrigacao = "transacao" | "agendamento" | "projecao";

export interface ObrigacaoEntrada {
  id: string;
  descricao?: string;
  tipo: TipoTransacao;
  valor: number;
  pago: boolean;
  ativa?: boolean;
  dataLancamento: Date;
  pagarAte?: Date | null;
  origem: OrigemObrigacao;
}

export interface ObrigacaoClassificada extends ObrigacaoEntrada {
  vencimento: Date;
  status: StatusObrigacao;
}

export interface GrupoObrigacoes {
  quantidade: number;
  valor: number;
}

export interface ResumoObrigacoes {
  futuras: GrupoObrigacoes;
  pendentes: GrupoObrigacoes;
  atrasadas: GrupoObrigacoes;
  totalAberto: GrupoObrigacoes;
  itens: ObrigacaoClassificada[];
}

export function classificarObrigacao(
  obrigacao: ObrigacaoEntrada,
  referencia: Date,
  timeZone: string,
): ObrigacaoClassificada | null {
  if (
    obrigacao.tipo !== TipoTransacao.despesa ||
    obrigacao.pago ||
    obrigacao.origem === "projecao" ||
    (obrigacao.origem === "agendamento" && obrigacao.ativa === false)
  ) {
    return null;
  }

  const vencimento = obrigacao.pagarAte ?? obrigacao.dataLancamento;
  const hojeLocal = formatInTimeZone(referencia, timeZone, "yyyy-MM-dd");
  const lancamentoLocal = formatInTimeZone(
    obrigacao.dataLancamento,
    timeZone,
    "yyyy-MM-dd",
  );
  const vencimentoLocal = formatInTimeZone(vencimento, timeZone, "yyyy-MM-dd");

  const status: StatusObrigacao =
    lancamentoLocal > hojeLocal
      ? "futura"
      : vencimentoLocal < hojeLocal
        ? "atrasada"
        : "pendente";

  return { ...obrigacao, vencimento, status };
}

export function resumirObrigacoes(
  obrigacoes: ObrigacaoEntrada[],
  referencia = new Date(),
  timeZone = "UTC",
): ResumoObrigacoes {
  const itens = obrigacoes
    .map((obrigacao) => classificarObrigacao(obrigacao, referencia, timeZone))
    .filter((item): item is ObrigacaoClassificada => item !== null)
    .sort((a, b) => a.vencimento.getTime() - b.vencimento.getTime());

  const criarGrupo = (status: StatusObrigacao): GrupoObrigacoes => {
    const registros = itens.filter((item) => item.status === status);
    return {
      quantidade: registros.length,
      valor: registros.reduce((total, item) => total + Number(item.valor), 0),
    };
  };

  const futuras = criarGrupo("futura");
  const pendentes = criarGrupo("pendente");
  const atrasadas = criarGrupo("atrasada");

  return {
    futuras,
    pendentes,
    atrasadas,
    totalAberto: {
      quantidade: itens.length,
      valor: itens.reduce((total, item) => total + Number(item.valor), 0),
    },
    itens,
  };
}

export async function getResumoObrigacoesUsuario(
  usuarioId: string,
  timeZone: string,
  referencia = new Date(),
  db: typeof prisma = prisma,
): Promise<ResumoObrigacoes> {
  const [transacoes, agendamentos] = await Promise.all([
    db.transacao.findMany({
      where: {
        usuarioId,
        tipo: TipoTransacao.despesa,
        pago: false,
      },
      select: {
        id: true,
        descricao: true,
        tipo: true,
        valor: true,
        pago: true,
        dataLancamento: true,
        pagarAte: true,
      },
    }),
    db.agendamento.findMany({
      where: {
        Transacao: {
          usuarioId,
          tipo: TipoTransacao.despesa,
        },
        pago: false,
        ativa: true,
      },
      select: {
        id: true,
        valor: true,
        pago: true,
        ativa: true,
        proximaExecucao: true,
        Transacao: { select: { descricao: true } },
        pagarAte: true,
      },
    }),
  ]);

  const entradas: ObrigacaoEntrada[] = [
    ...transacoes.map((item) => ({
      ...item,
      valor: Number(item.valor),
      origem: "transacao" as const,
    })),
    ...agendamentos.map((item) => ({
      id: item.id,
      descricao: item.Transacao.descricao,
      tipo: TipoTransacao.despesa,
      valor: Number(item.valor),
      pago: item.pago,
      ativa: item.ativa,
      dataLancamento: item.proximaExecucao,
      pagarAte: item.pagarAte,
      origem: "agendamento" as const,
    })),
  ];

  return resumirObrigacoes(entradas, referencia, timeZone);
}
