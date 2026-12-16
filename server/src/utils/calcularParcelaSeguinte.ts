import { Prisma } from "@prisma/client";
import { calcularValoresParcelas } from "./calcularValoresParcelas";
import { calcularDataParcelaNoFuso } from "./datasParcelamento";

export interface ParcelaSeguinte {
  numeroParcela: number;
  valor: Prisma.Decimal;
  dataExecucao: Date;
}

/**
 * Calcula a próxima parcela a partir da data original da compra.
 * O cálculo ancorado evita deriva de datas em meses com durações diferentes.
 */
export function calcularParcelaSeguinte(
  dataInicial: Date,
  valorTotal: Prisma.Decimal,
  quantidadeParcelas: number,
  parcelaAtual: number,
): ParcelaSeguinte | null {
  if (
    !Number.isInteger(quantidadeParcelas) ||
    quantidadeParcelas < 2 ||
    !Number.isInteger(parcelaAtual) ||
    parcelaAtual < 1 ||
    parcelaAtual > quantidadeParcelas
  ) {
    throw new Error("Metadados de parcelamento inválidos");
  }

  if (Number.isNaN(dataInicial.getTime())) {
    throw new Error("Data inicial do parcelamento inválida");
  }

  if (parcelaAtual === quantidadeParcelas) {
    return null;
  }

  const numeroParcela = parcelaAtual + 1;
  const valores = calcularValoresParcelas(valorTotal, quantidadeParcelas);

  return {
    numeroParcela,
    valor: valores[numeroParcela - 1],
    dataExecucao: calcularDataParcelaNoFuso(dataInicial, numeroParcela - 1),
  };
}
