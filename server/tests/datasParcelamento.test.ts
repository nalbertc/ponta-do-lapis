import assert from "node:assert/strict";
import test from "node:test";
import { fromZonedTime } from "date-fns-tz";
import {
  calcularDataParcelaNoFuso,
  fimDoDiaNoFuso,
  FUSO_PARCELAMENTO,
} from "../src/utils/datasParcelamento";

function dataLocal(data: Date): string {
  const partes = new Intl.DateTimeFormat("sv-SE", {
    timeZone: FUSO_PARCELAMENTO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value;
  return `${valor("year")}-${valor("month")}-${valor("day")} ${valor("hour")}:${valor("minute")}:${valor("second")}`;
}

test("preserva o calendário de São Paulo ao atravessar fevereiro sem deriva", () => {
  const inicio = fromZonedTime("2025-01-31T10:15:00", FUSO_PARCELAMENTO);

  assert.equal(dataLocal(calcularDataParcelaNoFuso(inicio, 1)), "2025-02-28 10:15:00");
  assert.equal(dataLocal(calcularDataParcelaNoFuso(inicio, 2)), "2025-03-31 10:15:00");
});

test("considera 29 de fevereiro em ano bissexto", () => {
  const inicio = fromZonedTime("2024-01-31T08:30:00", FUSO_PARCELAMENTO);

  assert.equal(dataLocal(calcularDataParcelaNoFuso(inicio, 1)), "2024-02-29 08:30:00");
  assert.equal(dataLocal(calcularDataParcelaNoFuso(inicio, 2)), "2024-03-31 08:30:00");
});

test("preserva horário próximo da meia-noite no fuso de referência", () => {
  const inicio = fromZonedTime("2026-05-10T00:05:00", FUSO_PARCELAMENTO);

  assert.equal(dataLocal(calcularDataParcelaNoFuso(inicio, 1)), "2026-06-10 00:05:00");
});

test("converte a data final civil para o último milissegundo em São Paulo", () => {
  const fim = fimDoDiaNoFuso(new Date("2026-03-10T00:00:00.000Z"));
  const partes = new Intl.DateTimeFormat("sv-SE", {
    timeZone: FUSO_PARCELAMENTO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
    hourCycle: "h23",
  }).formatToParts(fim);
  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value;

  assert.equal(
    `${valor("year")}-${valor("month")}-${valor("day")} ${valor("hour")}:${valor("minute")}:${valor("second")}.${valor("fractionalSecond")}`,
    "2026-03-10 23:59:59.999",
  );
});

test("rejeita data ou deslocamento de mês inválidos", () => {
  assert.throws(() => calcularDataParcelaNoFuso(new Date(Number.NaN), 1));
  assert.throws(() => calcularDataParcelaNoFuso(new Date(), -1));
  assert.throws(() => fimDoDiaNoFuso(new Date(Number.NaN)));
});
