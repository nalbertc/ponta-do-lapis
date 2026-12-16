import assert from "node:assert/strict";
import test from "node:test";
import { Repeticao } from "@prisma/client";
import { fromZonedTime } from "date-fns-tz";
import { FUSO_PARCELAMENTO } from "../src/utils/datasParcelamento";
import {
  calcularProximaExecucao,
  calcularProximaExecucaoAgendamento,
} from "../src/utils/calcularProximaExecucao";

const data = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 12, 0, 0, 0);

const parts = (value: Date) => {
  const values = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_PARCELAMENTO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => Number(values.find((item) => item.type === type)?.value);
  return [part("year"), part("month"), part("day")];
};

const dataSaoPaulo = (value: string) =>
  fromZonedTime(value, FUSO_PARCELAMENTO);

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

test("recorrência mensal preserva o dia original após fevereiro", () => {
  const inicio = dataSaoPaulo("2025-01-31T09:30:00");
  const fevereiro = dataSaoPaulo("2025-02-28T09:30:00");

  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(Repeticao.MENSAL, fevereiro, inicio)),
    [2025, 3, 31],
  );
});

test("recorrência mensal preserva o dia 31 ao atravessar meses curtos", () => {
  const inicio = dataSaoPaulo("2025-01-31T09:30:00");
  const ocorrencias = [
    dataSaoPaulo("2025-02-28T09:30:00"),
    dataSaoPaulo("2025-03-31T09:30:00"),
    dataSaoPaulo("2025-04-30T09:30:00"),
  ];

  assert.deepEqual(
    ocorrencias.map((atual) =>
      parts(calcularProximaExecucaoAgendamento(Repeticao.MENSAL, atual, inicio)),
    ),
    [[2025, 3, 31], [2025, 4, 30], [2025, 5, 31]],
  );
});

test("recorrência mensal preserva dias 29 e 30", () => {
  const inicio29 = dataSaoPaulo("2025-01-29T08:00:00");
  const inicio30 = dataSaoPaulo("2025-01-30T08:00:00");

  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(
      Repeticao.MENSAL,
      dataSaoPaulo("2025-02-28T08:00:00"),
      inicio29,
    )),
    [2025, 3, 29],
  );
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(
      Repeticao.MENSAL,
      dataSaoPaulo("2025-02-28T08:00:00"),
      inicio30,
    )),
    [2025, 3, 30],
  );
});

test("recorrência mensal preserva 31 de janeiro em ano bissexto", () => {
  const inicio = dataSaoPaulo("2024-01-31T10:00:00");
  assert.deepEqual(
    parts(calcularProximaExecucaoAgendamento(
      Repeticao.MENSAL,
      dataSaoPaulo("2024-02-29T10:00:00"),
      inicio,
    )),
    [2024, 3, 31],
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

test("cria a primeira recorrência mensal no calendário de São Paulo perto da meia-noite", async () => {
  const inicio = dataSaoPaulo("2025-01-31T23:30:00");
  const limiteCivil = new Date("2025-02-28T00:00:00.000Z");

  const resultado = await calcularProximaExecucao(
    Repeticao.MENSAL,
    inicio,
    limiteCivil,
  );

  assert.ok(resultado);
  assert.equal(
    resultado.toISOString(),
    dataSaoPaulo("2025-02-28T23:30:00").toISOString(),
  );
  assert.deepEqual(parts(resultado), [2025, 2, 28]);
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
