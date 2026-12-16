import { addMonths } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

export const FUSO_PARCELAMENTO = "America/Sao_Paulo";

/**
 * Avança meses no calendário de São Paulo, preservando horário e ancoragem
 * na data original (por exemplo, 31/jan -> 28/fev -> 31/mar).
 */
export function calcularDataParcelaNoFuso(
  dataInicial: Date,
  meses: number,
): Date {
  if (Number.isNaN(dataInicial.getTime()) || !Number.isInteger(meses) || meses < 0) {
    throw new Error("Parâmetros de data do parcelamento inválidos");
  }

  const dataLocal = toZonedTime(dataInicial, FUSO_PARCELAMENTO);
  return fromZonedTime(addMonths(dataLocal, meses), FUSO_PARCELAMENTO);
}

/**
 * Recebe uma data civil (date-only interpretada pelo Zod como meia-noite UTC)
 * e retorna o último milissegundo desse dia no calendário de São Paulo.
 */
export function fimDoDiaNoFuso(dataCivil: Date): Date {
  if (Number.isNaN(dataCivil.getTime())) {
    throw new Error("Data final do parcelamento inválida");
  }

  const ano = dataCivil.getUTCFullYear();
  const mes = String(dataCivil.getUTCMonth() + 1).padStart(2, "0");
  const dia = String(dataCivil.getUTCDate()).padStart(2, "0");

  return fromZonedTime(
    `${ano}-${mes}-${dia}T23:59:59.999`,
    FUSO_PARCELAMENTO,
  );
}
