import { Repeticao } from "@prisma/client";
import {
  differenceInCalendarMonths,
  addDays,
  addMonths,
  addQuarters,
  addWeeks,
  addYears,
  isBefore,
} from "date-fns";
import {
  calcularDataParcelaNoFuso,
  fimDoDiaNoFuso,
  FUSO_PARCELAMENTO,
} from "./datasParcelamento";
import { toZonedTime } from "date-fns-tz";

export async function calcularProximaExecucao(
  frequencia: string,
  dataLancamento: Date,
  repetirAte: Date | null | undefined
) {
  let proximaExecucao: Date | null = new Date(dataLancamento); // Começa com a data de lançamento

  switch (frequencia) {
    case "DIARIA":
      proximaExecucao = addDays(proximaExecucao, 1);
      break;
    case "SEMANAL":
      proximaExecucao = addWeeks(proximaExecucao, 1);
      break;
    case "QUINZENAL":
      proximaExecucao = addDays(proximaExecucao, 14);
      break;
    case "MENSAL":
      proximaExecucao = calcularDataParcelaNoFuso(dataLancamento, 1);
      break;
    case "BIMESTRAL":
      proximaExecucao = calcularDataParcelaNoFuso(dataLancamento, 2);
      break;
    case "TRIMESTRAL":
      proximaExecucao = calcularDataParcelaNoFuso(dataLancamento, 3);
      break;
    case "SEMESTRAL":
      proximaExecucao = calcularDataParcelaNoFuso(dataLancamento, 6);
      break;
    case "ANUAL":
      proximaExecucao = calcularDataParcelaNoFuso(dataLancamento, 12);
      break;
    default:
      throw new Error("Frequência não suportada.");
  }

  // repetirAte representa uma data civil inclusiva; compara até o
  // último instante desse dia no calendário de São Paulo.
  const limiteInclusivo = repetirAte
    ? fimDoDiaNoFuso(repetirAte)
    : null;

  if (limiteInclusivo && isBefore(limiteInclusivo, proximaExecucao)) {
    proximaExecucao = null;
  }

  return proximaExecucao;
}

export function calcularProximaExecucaoAgendamento(
  frequencia: Repeticao,
  dataAtual: Date,
  dataInicial?: Date,
): Date {
  const intervaloMeses: Partial<Record<Repeticao, number>> = {
    MENSAL: 1,
    BIMESTRAL: 2,
    TRIMESTRAL: 3,
    SEMESTRAL: 6,
    ANUAL: 12,
  };

  const intervalo = intervaloMeses[frequencia];
  if (intervalo && dataInicial) {
    if (
      Number.isNaN(dataAtual.getTime()) ||
      Number.isNaN(dataInicial.getTime()) ||
      dataAtual < dataInicial
    ) {
      throw new Error("Datas da recorrência inválidas");
    }

    // A diferença é calculada no calendário de São Paulo. A próxima ocorrência
    // é sempre derivada da data original, evitando perder o dia 29, 30 ou 31
    // após um mês que não possui esse dia.
    const mesesDecorridos = differenceInCalendarMonths(
      toZonedTime(dataAtual, FUSO_PARCELAMENTO),
      toZonedTime(dataInicial, FUSO_PARCELAMENTO),
    );

    return calcularDataParcelaNoFuso(
      dataInicial,
      mesesDecorridos + intervalo,
    );
  }

  switch (frequencia) {
    case "DIARIA":
      return addDays(dataAtual, 1);
    case "SEMANAL":
      return addWeeks(dataAtual, 1);
    case "QUINZENAL":
      return addDays(dataAtual, 14);
    case "MENSAL":
      return addMonths(dataAtual, 1);
    case "BIMESTRAL":
      return addMonths(dataAtual, 2);
    case "TRIMESTRAL":
      return addQuarters(dataAtual, 1);
    case "SEMESTRAL":
      return addMonths(dataAtual, 6);
    case "ANUAL":
      return addYears(dataAtual, 1);
    default:
      throw new Error("Frequência inválida");
  }
}
