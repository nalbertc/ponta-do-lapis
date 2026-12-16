import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import { calcularParcelaSeguinte } from "../src/utils/calcularParcelaSeguinte";
import { FUSO_PARCELAMENTO } from "../src/utils/datasParcelamento";

const decimal = (valor: string) => new Prisma.Decimal(valor);

function dataLocal(data: Date): string {
  const partes = new Intl.DateTimeFormat("sv-SE", {
    timeZone: FUSO_PARCELAMENTO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value;
  return `${valor("year")}-${valor("month")}-${valor("day")} ${valor("hour")}:${valor("minute")}`;
}

test("calcula valor e índice da próxima parcela com resíduo na última", () => {
  const dataInicial = fromZonedTime("2026-01-10T12:00:00", FUSO_PARCELAMENTO);
  const primeira = calcularParcelaSeguinte(dataInicial, decimal("100.00"), 3, 1);
  const segunda = calcularParcelaSeguinte(dataInicial, decimal("100.00"), 3, 2);

  assert.equal(primeira?.numeroParcela, 2);
  assert.equal(primeira?.valor.toFixed(2), "33.33");
  assert.equal(dataLocal(primeira!.dataExecucao), "2026-02-10 12:00");

  assert.equal(segunda?.numeroParcela, 3);
  assert.equal(segunda?.valor.toFixed(2), "33.34");
  assert.equal(dataLocal(segunda!.dataExecucao), "2026-03-10 12:00");
});

test("calcula cada parcela a partir da data original, sem deriva após fevereiro", () => {
  const dataInicial = fromZonedTime("2025-01-31T10:00:00", FUSO_PARCELAMENTO);

  const fevereiro = calcularParcelaSeguinte(dataInicial, decimal("90.00"), 3, 1);
  const marco = calcularParcelaSeguinte(dataInicial, decimal("90.00"), 3, 2);

  assert.equal(dataLocal(fevereiro!.dataExecucao), "2025-02-28 10:00");
  assert.equal(dataLocal(marco!.dataExecucao), "2025-03-31 10:00");
});

test("respeita 29 de fevereiro em ano bissexto", () => {
  const dataInicial = fromZonedTime("2024-01-31T10:00:00", FUSO_PARCELAMENTO);
  const fevereiro = calcularParcelaSeguinte(dataInicial, decimal("90.00"), 3, 1);

  assert.equal(dataLocal(fevereiro!.dataExecucao), "2024-02-29 10:00");
});

test("não cria parcela depois da última", () => {
  assert.equal(
    calcularParcelaSeguinte(
      fromZonedTime("2026-01-10T00:05:00", FUSO_PARCELAMENTO),
      decimal("100.00"),
      3,
      3,
    ),
    null,
  );
});

test("rejeita metadados inválidos", () => {
  assert.throws(() =>
    calcularParcelaSeguinte(new Date(), decimal("100.00"), 1, 1),
  );
  assert.throws(() =>
    calcularParcelaSeguinte(new Date(), decimal("100.00"), 3, 0),
  );
});
