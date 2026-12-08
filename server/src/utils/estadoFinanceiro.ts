import { TipoTransacao } from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";

export type OrigemFinanceira = "transacao" | "agendamento" | "projecao";

export interface EntradaFinanceira {
  tipo: TipoTransacao;
  pago: boolean;
  ativa?: boolean;
  dataLancamento: Date;
  pagarAte?: Date | null;
  origem: OrigemFinanceira;
}

export type EstadoFinanceiro =
  | "realizada"
  | "futura"
  | "pendente"
  | "atrasada"
  | "nao_realizada"
  | "projecao"
  | "transferencia"
  | "inativa";

export interface ClassificacaoFinanceira {
  estado: EstadoFinanceiro;
  vencimento: Date | null;
}

/**
 * Classifica uma ocorrência financeira sem alterar o registro de origem.
 * Datas de lançamento e vencimento são comparadas como datas-calendário
 * no timezone informado, preservando o dia local inteiro para pagamento.
 */
export function classificarEstadoFinanceiro(
  entrada: EntradaFinanceira,
  referencia = new Date(),
  timeZone = "UTC",
): ClassificacaoFinanceira {
  if (entrada.tipo === TipoTransacao.transferencia) {
    return { estado: "transferencia", vencimento: null };
  }

  if (entrada.origem === "projecao") {
    return {
      estado: "projecao",
      vencimento: entrada.pagarAte ?? null,
    };
  }

  if (entrada.origem === "agendamento" && entrada.ativa === false) {
    return { estado: "inativa", vencimento: null };
  }

  if (entrada.pago) {
    return {
      estado: "realizada",
      vencimento: entrada.pagarAte ?? entrada.dataLancamento,
    };
  }

  const vencimento = entrada.pagarAte ?? entrada.dataLancamento;
  const hojeLocal = formatInTimeZone(referencia, timeZone, "yyyy-MM-dd");
  const lancamentoLocal = formatInTimeZone(
    entrada.dataLancamento,
    timeZone,
    "yyyy-MM-dd",
  );

  if (lancamentoLocal > hojeLocal) {
    return { estado: "futura", vencimento };
  }

  if (entrada.tipo !== TipoTransacao.despesa) {
    return { estado: "nao_realizada", vencimento };
  }

  const vencimentoLocal = formatInTimeZone(
    vencimento,
    timeZone,
    "yyyy-MM-dd",
  );

  return {
    estado: vencimentoLocal < hojeLocal ? "atrasada" : "pendente",
    vencimento,
  };
}
