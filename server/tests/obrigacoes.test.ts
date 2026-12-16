import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import {
  getResumoObrigacoesUsuario,
  resumirObrigacoes,
  type ObrigacaoEntrada,
} from "../src/utils/obrigacoes";

test("classifica obrigações considerando o dia local inteiro como prazo", () => {
  const referencia = new Date("2026-12-08T02:30:00.000Z");
  const obrigacoes: ObrigacaoEntrada[] = [
    {
      id: "vence-hoje",
      tipo: "despesa",
      valor: 100,
      pago: false,
      dataLancamento: new Date("2026-12-01T12:00:00.000Z"),
      pagarAte: new Date("2026-12-08T02:59:59.000Z"),
      origem: "transacao",
    },
    {
      id: "atrasada",
      tipo: "despesa",
      valor: 50,
      pago: false,
      dataLancamento: new Date("2026-11-01T12:00:00.000Z"),
      pagarAte: new Date("2026-12-07T02:59:59.000Z"),
      origem: "transacao",
    },
    {
      id: "futura",
      tipo: "despesa",
      valor: 75,
      pago: false,
      dataLancamento: new Date("2026-12-09T04:30:00.000Z"),
      pagarAte: null,
      origem: "agendamento",
    },
    {
      id: "marcador-inativo",
      tipo: "despesa",
      valor: 999,
      pago: false,
      ativa: false,
      dataLancamento: new Date("2026-12-06T12:00:00.000Z"),
      pagarAte: null,
      origem: "agendamento",
    },
  ];

  const resumo = resumirObrigacoes(obrigacoes, referencia, "America/Sao_Paulo");

  assert.deepEqual(resumo.pendentes, { quantidade: 1, valor: 100 });
  assert.deepEqual(resumo.atrasadas, { quantidade: 1, valor: 50 });
  assert.deepEqual(resumo.futuras, { quantidade: 1, valor: 75 });
  assert.deepEqual(resumo.totalAberto, { quantidade: 3, valor: 225 });
});

test("usa dataLancamento como vencimento quando pagarAte é nulo", () => {
  const referencia = new Date("2026-12-08T15:00:00.000Z");
  const resumo = resumirObrigacoes(
    [
      {
        id: "sem-vencimento",
        tipo: "despesa",
        valor: 42,
        pago: false,
        dataLancamento: new Date("2026-12-08T12:00:00.000Z"),
        pagarAte: null,
        origem: "transacao",
      },
    ],
    referencia,
    "UTC",
  );

  assert.equal(resumo.pendentes.quantidade, 1);
  assert.equal(resumo.atrasadas.quantidade, 0);
});

test("ignora receitas, transferências, registros pagos e projeções", () => {
  const base = {
    valor: 20,
    pago: false,
    dataLancamento: new Date("2026-12-01T12:00:00.000Z"),
    pagarAte: null,
  };
  const resumo = resumirObrigacoes(
    [
      { ...base, id: "receita", tipo: "receita", origem: "transacao" },
      { ...base, id: "transferencia", tipo: "transferencia", origem: "transacao" },
      { ...base, id: "paga", tipo: "despesa", pago: true, origem: "transacao" },
      { ...base, id: "projecao", tipo: "despesa", origem: "projecao" },
    ] as ObrigacaoEntrada[],
    new Date("2026-12-08T12:00:00.000Z"),
    "UTC",
  );

  assert.deepEqual(resumo.totalAberto, { quantidade: 0, valor: 0 });
  assert.equal(resumo.itens.length, 0);
});

test("consulta transações e apenas agendamentos ativos não pagos", async () => {
  const consultas: { transacao?: unknown; agendamento?: unknown } = {};
  const db = {
    transacao: {
      findMany: async (args: unknown) => {
        consultas.transacao = args;
        return [];
      },
    },
    agendamento: {
      findMany: async (args: unknown) => {
        consultas.agendamento = args;
        return [];
      },
    },
  } as unknown as PrismaClient;

  const referencia = new Date("2026-12-08T12:00:00.000Z");
  const resultado = await getResumoObrigacoesUsuario(
    "usuario-1",
    "UTC",
    referencia,
    db,
  );

  assert.deepEqual(consultas.transacao, {
    where: {
      usuarioId: "usuario-1",
      tipo: "despesa",
      pago: false,
    },
    select: {
      id: true,
      descricao: true,
      tipo: true,
      valor: true,
      pago: true,
      dataLancamento: true,
      pagarAte: true,
    },
  });
  assert.deepEqual(consultas.agendamento, {
    where: {
      Transacao: {
        usuarioId: "usuario-1",
        tipo: "despesa",
      },
      pago: false,
      ativa: true,
    },
    select: {
      id: true,
      valor: true,
      pago: true,
      ativa: true,
      proximaExecucao: true,
      pagarAte: true,
      Transacao: { select: { descricao: true } },
    },
  });
  assert.deepEqual(resultado.totalAberto, { quantidade: 0, valor: 0 });
});


test("contabiliza separadamente a transação inicial não paga e a próxima recorrência", async () => {
  const dataInicial = new Date("2025-01-31T12:00:00.000Z");
  const proximaExecucao = new Date("2025-02-28T12:00:00.000Z");
  const db = {
    transacao: {
      findMany: async () => [
        {
          id: "transacao-inicial",
          descricao: "Aluguel",
          tipo: "despesa",
          valor: new Prisma.Decimal("100.00"),
          pago: false,
          dataLancamento: dataInicial,
          pagarAte: null,
        },
      ],
    },
    agendamento: {
      findMany: async () => [
        {
          id: "agendamento-proximo",
          valor: new Prisma.Decimal("100.00"),
          pago: false,
          ativa: true,
          proximaExecucao,
          pagarAte: null,
          Transacao: { descricao: "Aluguel" },
        },
      ],
    },
  } as unknown as PrismaClient;

  const resumo = await getResumoObrigacoesUsuario(
    "usuario-1",
    "UTC",
    new Date("2025-02-15T12:00:00.000Z"),
    db,
  );

  assert.deepEqual(resumo.totalAberto, {
    quantidade: 2,
    valor: 200,
  });
  assert.deepEqual(
    resumo.itens.map(({ id, origem }) => ({ id, origem })),
    [
      { id: "transacao-inicial", origem: "transacao" },
      { id: "agendamento-proximo", origem: "agendamento" },
    ],
  );
});
