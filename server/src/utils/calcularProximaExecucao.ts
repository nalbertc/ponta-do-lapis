import { Repeticao } from "@prisma/client";
import {
  addDays,
  addMonths,
  addQuarters,
  addWeeks,
  addYears,
  isBefore,
} from "date-fns";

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
      proximaExecucao = addMonths(proximaExecucao, 1);
      break;
    case "BIMESTRAL":
      proximaExecucao = addMonths(proximaExecucao, 2);
      break;
    case "TRIMESTRAL":
      proximaExecucao = addQuarters(proximaExecucao, 1);
      break;
    case "SEMESTRAL":
      proximaExecucao = addMonths(proximaExecucao, 6);
      break;
    case "ANUAL":
      proximaExecucao = addYears(proximaExecucao, 1);
      break;
    default:
      throw new Error("Frequência não suportada.");
  }

  // Verifica se a próxima execução está antes da data limite
  if (repetirAte && isBefore(repetirAte, proximaExecucao)) {
    proximaExecucao = null; // Não agendar se passou da data limite
  }

  return proximaExecucao;
}

export function calcularProximaExecucaoAgendamento(
  frequencia: Repeticao,
  dataAtual: Date
): Date {
  switch (frequencia) {
    case "DIARIA":
      return new Date(dataAtual.setDate(dataAtual.getDate() + 1));
    case "SEMANAL":
      return new Date(dataAtual.setDate(dataAtual.getDate() + 7));
    case "QUINZENAL":
      return new Date(dataAtual.setDate(dataAtual.getDate() + 14));
    case "MENSAL":
      return new Date(dataAtual.setMonth(dataAtual.getMonth() + 1));
    case "BIMESTRAL":
      return new Date(dataAtual.setMonth(dataAtual.getMonth() + 2));
    case "TRIMESTRAL":
      return new Date(dataAtual.setMonth(dataAtual.getMonth() + 3));
    case "SEMESTRAL":
      return new Date(dataAtual.setMonth(dataAtual.getMonth() + 6));
    case "ANUAL":
      return new Date(dataAtual.setFullYear(dataAtual.getFullYear() + 1));
    default:
      throw new Error("Frequência inválida");
  }
}
