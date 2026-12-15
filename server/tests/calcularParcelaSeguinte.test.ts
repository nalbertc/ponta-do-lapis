import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import { calcularParcelaSeguinte } from "../src/utils/calcularParcelaSeguinte";

const decimal = (valor: string) => new Prisma.Decimal(valor);

test("calcula o valor e o índice da próxima parcela com resíduo na última", () => {
  const primeira = calcularParcelaSeguinte(
    new Date(2026, 0, 10, 12),
    decimal("100.00"),
    3,
    1,
  );
  const segunda = calcularParcelaSeguinte(
    new Date(2026, 0, 10, 12),
    decimal("100.00"),
    3,
    2,
  );

  assert.equal(primeira?.numeroParcela, 2);
  assert.equal(primeira?.valor.toFixed(2), "33.33");
  assert.equal(primeira?.dataExecucao.getMonth(), 1);

  assert.equal(segunda?.numeroParcela, 3);
  assert.equal(segunda?.valor.toFixed(2), "33.34");
  assert.equal(segunda?.dataExecucao.getMonth(), 2);
});

test("calcula datas a partir da data original, sem deriva após fevereiro", () => {
  const dataInicial = new Date(2025, 0, 31, 10);

  const fevereiro = calcularParcelaSeguinte(
    dataInicial,
    decimal("90.00"),
    3,
    1,
  );
  const marco = calcularParcelaSeguinte(
    dataInicial,
    decimal("90.00"),
    3,
    2,
  );

  assert.equal(fevereiro?.dataExecucao.getFullYear(), 2025);
  assert.equal(fevereiro?.dataExecucao.getMonth(), 1);
  assert.equal(fevereiro?.dataExecucao.getDate(), 28);

  assert.equal(marco?.dataExecucao.getFullYear(), 2025);
  assert.equal(marco?.dataExecucao.getMonth(), 2);
  assert.equal(marco?.dataExecucao.getDate(), 31);
});

test("não cria parcela depois da última", () => {
  assert.equal(
    calcularParcelaSeguinte(
      new Date(2026, 0, 10),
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
