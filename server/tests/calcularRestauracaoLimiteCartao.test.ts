import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import { calcularRestauracaoLimiteCartao } from "../src/utils/calcularRestauracaoLimiteCartao";

const decimal = (valor: string) => new Prisma.Decimal(valor);

test("restaura o valor integral quando nenhuma parcela foi paga", () => {
  const resultado = calcularRestauracaoLimiteCartao(decimal("100.00"), []);
  assert.equal(resultado?.toFixed(2), "100.00");
});

test("desconta do estorno as parcelas cujo pagamento já devolveu limite", () => {
  const resultado = calcularRestauracaoLimiteCartao(decimal("100.00"), [
    decimal("25.00"),
  ]);
  assert.equal(resultado?.toFixed(2), "75.00");
});

test("considera todas as parcelas pagas sem devolver limite duas vezes", () => {
  const resultado = calcularRestauracaoLimiteCartao(decimal("100.00"), [
    decimal("25.00"),
    decimal("25.00"),
    decimal("25.00"),
  ]);
  assert.equal(resultado?.toFixed(2), "25.00");
});

test("não restaura limite quando todas as parcelas já foram pagas", () => {
  const resultado = calcularRestauracaoLimiteCartao(decimal("100.00"), [
    decimal("50.00"),
    decimal("50.00"),
  ]);
  assert.equal(resultado?.toFixed(2), "0.00");
});

test("sinaliza inconsistência quando parcelas pagas excedem o total original", () => {
  const resultado = calcularRestauracaoLimiteCartao(decimal("100.00"), [
    decimal("60.00"),
    decimal("50.00"),
  ]);
  assert.equal(resultado, null);
});


test("desconta também a parcela inicial quando a transação principal já foi paga", () => {
  const resultado = calcularRestauracaoLimiteCartao(decimal("100.00"), [
    decimal("33.33"),
    decimal("33.33"),
  ]);
  assert.equal(resultado?.toFixed(2), "33.34");
});

test("não restaura novamente a parcela inicial quando todas foram pagas", () => {
  const resultado = calcularRestauracaoLimiteCartao(decimal("100.00"), [
    decimal("33.33"),
    decimal("33.33"),
    decimal("33.34"),
  ]);
  assert.equal(resultado?.toFixed(2), "0.00");
});
