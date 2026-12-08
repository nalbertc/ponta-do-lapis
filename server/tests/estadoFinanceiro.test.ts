import assert from "node:assert/strict";
import test from "node:test";
import { classificarEstadoFinanceiro } from "../src/utils/estadoFinanceiro";

const referencia = new Date("2026-12-08T02:30:00.000Z");
const base = {
  tipo: "despesa" as const,
  pago: false,
  dataLancamento: new Date("2026-12-01T12:00:00.000Z"),
  pagarAte: new Date("2026-12-08T02:59:59.000Z"),
  origem: "transacao" as const,
};

test("classifica despesa não paga como pendente durante todo o dia local do vencimento", () => {
  const resultado = classificarEstadoFinanceiro(
    base,
    referencia,
    "America/Sao_Paulo",
  );
  assert.equal(resultado.estado, "pendente");
  assert.equal(resultado.vencimento, base.pagarAte);
});

test("classifica como atrasada somente após o dia local do vencimento", () => {
  const resultado = classificarEstadoFinanceiro(
    { ...base, pagarAte: new Date("2026-12-07T02:59:59.000Z") },
    referencia,
    "America/Sao_Paulo",
  );
  assert.equal(resultado.estado, "atrasada");
});

test("classifica lançamento futuro antes de avaliar vencimento", () => {
  const resultado = classificarEstadoFinanceiro(
    {
      ...base,
      dataLancamento: new Date("2026-12-09T04:30:00.000Z"),
      pagarAte: null,
      origem: "agendamento",
    },
    referencia,
    "America/Sao_Paulo",
  );
  assert.equal(resultado.estado, "futura");
});

test("classifica registros pagos como realizados", () => {
  const resultado = classificarEstadoFinanceiro(
    { ...base, pago: true },
    referencia,
    "UTC",
  );
  assert.equal(resultado.estado, "realizada");
});

test("mantém projeções como estado próprio, sem tratá-las como obrigação persistida", () => {
  const resultado = classificarEstadoFinanceiro(
    { ...base, origem: "projecao" },
    referencia,
    "UTC",
  );
  assert.equal(resultado.estado, "projecao");
});

test("identifica transferências e marcadores inativos antes dos estados de pagamento", () => {
  const transferencia = classificarEstadoFinanceiro(
    { ...base, tipo: "transferencia" },
    referencia,
    "UTC",
  );
  const inativa = classificarEstadoFinanceiro(
    { ...base, origem: "agendamento", ativa: false, pago: true },
    referencia,
    "UTC",
  );
  assert.equal(transferencia.estado, "transferencia");
  assert.equal(inativa.estado, "inativa");
});

test("não classifica receita não recebida como obrigação de despesa", () => {
  const resultado = classificarEstadoFinanceiro(
    { ...base, tipo: "receita" },
    referencia,
    "UTC",
  );
  assert.equal(resultado.estado, "nao_realizada");
});
