import assert from "node:assert/strict";
import test from "node:test";
import { Prisma, Repeticao } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { calcularProximaExecucaoAgendamento } from "../src/utils/calcularProximaExecucao";
import {
  calcularDataPagamentoSimples,
  getTransacoesFuturasPeriodo,
} from "../src/utils/transacaoes_futuras";

test("consulta transações futuras com início inclusivo e fim exclusivo", async () => {
  const dataInicio = new Date("2025-03-01T00:00:00.000Z");
  const dataFim = new Date("2025-04-01T00:00:00.000Z");
  const consultasTransacoes: unknown[] = [];
  const consultasAgendamentos: unknown[] = [];

  const db = {
    transacao: {
      findMany: async (args: unknown) => {
        consultasTransacoes.push(args);
        return [];
      },
    },
    agendamento: {
      findMany: async (args: unknown) => {
        consultasAgendamentos.push(args);
        return [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesFuturasPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    "UTC",
    db,
  );

  assert.deepEqual(consultasTransacoes[0], {
    where: {
      usuarioId: "usuario-1",
      OR: [
        { dataLancamento: { gte: dataInicio, lt: dataFim } },
        { pagarAte: { gte: dataInicio, lt: dataFim } },
      ],
      pago: false,
    },
    include: {
      Categoria: true,
      Agendamentos: true,
    },
  });

  assert.deepEqual(consultasAgendamentos[0], {
    where: {
      Transacao: { usuarioId: "usuario-1" },
      OR: [{ proximaExecucao: { gte: dataInicio, lt: dataFim } }],
      pago: false,
      ativa: true,
    },
    orderBy: { proximaExecucao: "asc" },
    include: {
      Transacao: { include: { Categoria: true } },
    },
  });

  assert.deepEqual(consultasAgendamentos[1], {
    where: {
      Transacao: { usuarioId: "usuario-1" },
      ativa: true,
      OR: [
        { repetirAte: { gte: dataInicio } },
        { numeroParcela: { not: null } },
      ],
      proximaExecucao: { lt: dataFim },
      proximoAgendamentoId: null,
    },
    include: {
      Transacao: { include: { Categoria: true, Conta: true } },
    },
  });
  assert.deepEqual(resultado, []);
});

test("não gera projeção cuja próxima ocorrência coincide com o fim exclusivo", async () => {
  const dataInicio = new Date("2025-03-01T00:00:00.000Z");
  const proximaExecucao = new Date("2025-03-10T12:00:00.000Z");
  const dataFim = calcularProximaExecucaoAgendamento(
    Repeticao.MENSAL,
    proximaExecucao,
  );
  const repetirAte = new Date("2025-05-10T12:00:00.000Z");

  const agendamento = {
    id: "agendamento-1",
    frequencia: "MENSAL",
    proximaExecucao,
    repetirAte,
    valor: 80,
    pago: false,
    Transacao: {
      id: "transacao-1",
      descricao: "Assinatura",
      tipo: "despesa",
      valor: 80,
      dataLancamento: new Date("2025-02-10T12:00:00.000Z"),
      usuarioId: "usuario-1",
      contaId: "conta-1",
      Categoria: { id: "categoria-1", nome: "Serviços" },
      Conta: {
        ehCartao: false,
        diaFechaFatura: null,
        diaPagamentoCartao: null,
      },
    },
  };

  let chamadasAgendamento = 0;
  const db = {
    transacao: { findMany: async () => [] },
    agendamento: {
      findMany: async () => {
        chamadasAgendamento += 1;
        return chamadasAgendamento === 2 ? [agendamento] : [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesFuturasPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    "UTC",
    db,
  );

  assert.deepEqual(resultado, []);
});


test("calcula vencimento de cartão conforme o fuso do calendário do usuário", () => {
  const conta = {
    ehCartao: true,
    diaFechaFatura: 10,
    diaPagamentoCartao: 20,
  } as unknown as Parameters<typeof calcularDataPagamentoSimples>[1];

  // 11/03/2025 06:30 UTC corresponde a 10/03/2025 23:30 em Los Angeles.
  const vencimento = calcularDataPagamentoSimples(
    new Date("2025-03-11T06:30:00.000Z"),
    conta,
    "America/Los_Angeles",
  );

  assert.equal(vencimento?.toISOString(), "2025-03-20T19:00:00.000Z");
});


test("projeta a última parcela com valor residual e data ancorada na compra", async () => {
  const dataInicio = new Date(2025, 2, 1, 0, 0, 0);
  const dataFim = new Date(2025, 3, 1, 0, 0, 0);
  const dataInicial = new Date(2025, 0, 31, 12, 0, 0);
  const agendamento = {
    id: "agendamento-parcela-2",
    frequencia: "MENSAL",
    proximaExecucao: new Date(2025, 1, 28, 12, 0, 0),
    repetirAte: new Date(2025, 2, 31, 23, 59, 59, 999),
    proximoAgendamentoId: null,
    numeroParcela: 2,
    valor: new Prisma.Decimal("33.33"),
    pago: false,
    ativa: true,
    Transacao: {
      id: "transacao-parcelada",
      descricao: "Compra parcelada",
      tipo: "despesa",
      valor: new Prisma.Decimal("33.33"),
      valorTotalParcelamento: new Prisma.Decimal("100.00"),
      quantidadeParcelas: 3,
      dataLancamento: dataInicial,
      usuarioId: "usuario-1",
      contaId: "conta-1",
      Categoria: { id: "categoria-1", nome: "Compras" },
      Conta: {
        ehCartao: false,
        diaFechaFatura: null,
        diaPagamentoCartao: null,
      },
    },
  };

  let chamadasAgendamento = 0;
  const db = {
    transacao: { findMany: async () => [] },
    agendamento: {
      findMany: async () => {
        chamadasAgendamento += 1;
        return chamadasAgendamento === 2 ? [agendamento] : [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesFuturasPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    "UTC",
    db,
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].descricao, "Compra parcelada 3/3");
  assert.equal(resultado[0].valor, 33.34);
  assert.equal(
    resultado[0].dataLancamento.toISOString(),
    new Date(2025, 2, 31, 12, 0, 0).toISOString(),
  );
  assert.equal(resultado[0].origem, "projecao");
});


test("retorna o valor próprio da última parcela agendada", async () => {
  const dataInicio = new Date(2025, 2, 1, 0, 0, 0);
  const dataFim = new Date(2025, 3, 1, 0, 0, 0);
  const agendamento = {
    id: "agendamento-parcela-3",
    frequencia: "MENSAL",
    proximaExecucao: new Date(2025, 2, 31, 12, 0, 0),
    numeroParcela: 3,
    valor: new Prisma.Decimal("33.34"),
    repetirAte: new Date(2025, 2, 31, 23, 59, 59, 999),
    pago: false,
    ativa: true,
    Transacao: {
      id: "transacao-parcelada",
      descricao: "Compra parcelada",
      tipo: "despesa",
      valor: new Prisma.Decimal("33.33"),
      quantidadeParcelas: 3,
      dataLancamento: new Date(2025, 0, 31, 12, 0, 0),
      usuarioId: "usuario-1",
      contaId: "conta-1",
      Categoria: { id: "categoria-1", nome: "Compras" },
      Conta: {
        ehCartao: false,
        diaFechaFatura: null,
        diaPagamentoCartao: null,
      },
    },
  };

  let chamadasAgendamento = 0;
  const db = {
    transacao: { findMany: async () => [] },
    agendamento: {
      findMany: async () => {
        chamadasAgendamento += 1;
        return chamadasAgendamento === 1 ? [agendamento] : [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesFuturasPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    "UTC",
    db,
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].descricao, "Compra parcelada 3/3");
  assert.equal(resultado[0].valor, 33.34);
  assert.equal(resultado[0].origem, "agendamento");
});
