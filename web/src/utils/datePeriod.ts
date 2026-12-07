import { addDays, startOfDay } from "date-fns";

/**
 * Interpreta valores de input date como datas do calendário local.
 * Strings com horário são interpretadas como instantes já definidos no navegador.
 */
export function parseLocalDate(value: string): Date {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (dateOnly) {
    const [, year, month, day] = dateOnly;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day));
    if (
      parsed.getFullYear() !== Number(year) ||
      parsed.getMonth() !== Number(month) - 1 ||
      parsed.getDate() !== Number(day)
    ) {
      throw new Error("Período contém uma data inválida.");
    }
    return parsed;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Período contém uma data inválida.");
  }

  return date;
}

/**
 * Converte um intervalo visual inclusivo para instantes ISO [início, fim).
 * O fim enviado é o início do dia seguinte no calendário local do navegador.
 */
export function toApiPeriod(dataInicio: string, dataFim: string) {
  const inicio = parseLocalDate(dataInicio);
  const fim = parseLocalDate(dataFim);

  if (inicio > fim) {
    throw new Error("A data inicial não pode ser posterior à data final.");
  }

  const fimExclusivo = startOfDay(addDays(fim, 1));

  return {
    dataInicio: inicio.toISOString(),
    dataFim: fimExclusivo.toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}
