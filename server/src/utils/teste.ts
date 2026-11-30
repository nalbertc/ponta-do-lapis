import { Agendamento, Categoria, Conta, SubCategoria } from "@prisma/client";
import { Decimal } from "@prisma/client/runtime/library";
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  isAfter,
  isBefore,
} from "date-fns";
import { Frequencia } from "./types";

export function verTransacoesDinamicamente3(
  transacoes: TransacaoVirtual[] | undefined,
  inicioPeriodo: Date,
  fimPeriodo: Date
) {
  const lancamentosFuturos: TransacaoVirtual[] = [];

  // Verifica se há transações
  if (transacoes && transacoes.length > 0) {
    for (let i = 0; i < transacoes.length; i++) {
      if (transacoes[i].Agendamentos && transacoes[i].Agendamentos.length > 0) {
        for (let j = 0; j < transacoes[i].Agendamentos?.length; j++) {
          let proximaExecucao = new Date(
            transacoes[i].Agendamentos[j].proximaExecucao
          );

          while (
            transacoes[i].Agendamentos[j].ativa &&
            isBefore(proximaExecucao, fimPeriodo) &&
            (transacoes[i].Agendamentos[j].repetirAte === null ||
              isBefore(
                proximaExecucao,
                transacoes[i].Agendamentos[j].repetirAte!
              ))
          ) {
            if (isAfter(proximaExecucao, inicioPeriodo)) {
              if (transacoes[i].Agendamentos[j].pago) {
                const lancamentoPago = {
                  ...transacoes[i],
                  dataLancamento: transacoes[i].Agendamentos[j].proximaExecucao,
                  pago: true,
                  id: transacoes[i].Agendamentos[j].id,
                };
                lancamentosFuturos.push(lancamentoPago);
                break;
              }

              if (
                !transacoes[i].Agendamentos[j].pago ||
                transacoes[i].Agendamentos[j + 1].agendamentoAnteriorId ===
                  transacoes[i].Agendamentos[j].id
              ) {
                break;
              }
            }

            proximaExecucao = calcularProximaExecucao(
              transacoes[i].Agendamentos[j].frequencia as Frequencia,
              proximaExecucao
            );
          }
        }
      }
    }
  }

  return lancamentosFuturos;
}

function calcularProximaExecucao(frequencia: Frequencia, ultimaExecucao: Date) {
  switch (frequencia) {
    case "DIARIA":
      return addDays(ultimaExecucao, 1);
    case "SEMANAL":
      return addWeeks(ultimaExecucao, 1);
    case "QUINZENAL":
      return addDays(ultimaExecucao, 14);
    case "MENSAL":
      return addMonths(ultimaExecucao, 1);
    case "BIMESTRAL":
      return addMonths(ultimaExecucao, 2);
    case "TRIMESTRAL":
      return addMonths(ultimaExecucao, 3);
    case "SEMESTRAL":
      return addMonths(ultimaExecucao, 6);
    case "ANUAL":
      return addYears(ultimaExecucao, 1);
    default:
      return ultimaExecucao;
  }
}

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
  Agendamentos: Agendamento[];
  Categoria?: Categoria | null;
  Subcategoria?: SubCategoria;
  Conta?: Conta;
}
