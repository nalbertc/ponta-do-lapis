import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import { calcularValoresParcelas } from "../src/utils/calcularValoresParcelas";

const decimal = (valor: string) => new Prisma.Decimal(valor);

test("distribui o resíduo de centavos na última parcela", () => {
  const parcelas = calcularValoresParcelas(decimal("100.00"), 3);
  assert.deepEqual(parcelas.map((valor) => valor.toFixed(2)), [
    "33.33",
    "33.33",
    "33.34",
  ]);
  assert.equal(
    parcelas.reduce((total, valor) => total.plus(valor), decimal("0")).toFixed(2),
    "100.00",
  );
});

test("divide valores sem resíduo igualmente", () => {
  const parcelas = calcularValoresParcelas(decimal("120.00"), 4);
  assert.deepEqual(parcelas.map((valor) => valor.toFixed(2)), [
    "30.00",
    "30.00",
    "30.00",
    "30.00",
  ]);
});

test("mantém uma parcela igual ao valor total", () => {
  const parcelas = calcularValoresParcelas(decimal("12.34"), 1);
  assert.deepEqual(parcelas.map((valor) => valor.toFixed(2)), ["12.34"]);
});

test("rejeita quantidade inválida", () => {
  assert.throws(() => calcularValoresParcelas(decimal("10.00"), 0));
  assert.throws(() => calcularValoresParcelas(decimal("10.00"), 1.5));
});

test("rejeita valor com mais de duas casas decimais", () => {
  assert.throws(() => calcularValoresParcelas(decimal("10.001"), 2));
});

test("rejeita valores que não permitem uma parcela positiva por ocorrência", () => {
  assert.throws(() => calcularValoresParcelas(decimal("0.02"), 3));
});

test("rejeita valor total não positivo", () => {
  assert.throws(() => calcularValoresParcelas(decimal("0.00"), 1));
});
