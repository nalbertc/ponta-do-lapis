import assert from "node:assert/strict";
import test from "node:test";
import { Repeticao } from "@prisma/client";
import {
  calcularProximaExecucao,
  calcularProximaExecucaoAgendamento,
} from "../src/utils/calcularProximaExecucao";

const data = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 12, 0, 0, 0);

const parts = (value: Date) => [
  value.getFullYear(),
  value.getMonth() + 1,
  value.getDate(),
];

test("calcula recorrência diária e semanal", () => {
  const base = data(2025, 3, 10);
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.DIARIA, base)),
    [2025, 3, 11],
  );
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.SEMANAL, base)),
    [2025, 3, 17],
  );
});

test("calcula recorrência quinzenal em 14 dias", () => {
  const base = data(2025, 3, 10);
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.QUINZENAL, base)),
    [2025, 3, 24],
  );
});

test("ajusta recorrência mensal no último dia do mês", () => {
  const base = data(2024, 1, 31);
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.MENSAL, base)),
    [2024, 2, 29],
  );
  // A função não deve alterar a data recebida.
  assert.deepEqual(parts(base), [2024, 1, 31]);
});

test("calcula recorrências bimestral, trimestral e semestral", () => {
  const base = data(2025, 1, 15);
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.BIMESTRAL, base)),
    [2025, 3, 15],
  );
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.TRIMESTRAL, base)),
    [2025, 4, 15],
  );
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.SEMESTRAL, base)),
    [2025, 7, 15],
  );
});

test("ajusta recorrência anual em ano não bissexto", () => {
  const base = data(2024, 2, 29);
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.ANUAL, base)),
    [2025, 2, 28],
  );
});

test("permite a próxima execução exatamente na data limite", async () => {
  const base = data(2025, 3, 10);
  const limite = data(2025, 3, 24);
  const result = await calcularProximaExecucao(
    Repeticao.QUINZENAL,
    base,
    limite,
  );
  assert.ok(result);
  assert.deepEqual(parts(result), [2025, 3, 24]);
});

test("não agenda execução posterior à data limite", async () => {
  const base = data(2025, 3, 10);
  const limite = data(2025, 3, 23);
  const result = await calcularProximaExecucao(
    Repeticao.QUINZENAL,
    base,
    limite,
  );
  assert.equal(result, null);
});

test("rejeita frequência não suportada", async () => {
  await assert.rejects(
    () => calcularProximaExecucao("INVALIDA", data(2025, 3, 10), null),
    /Frequência não suportada/,
  );
});
