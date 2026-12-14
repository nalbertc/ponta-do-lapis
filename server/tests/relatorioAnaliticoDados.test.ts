import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import { getTransacoesPeriodo } from "../src/utils/formatar_transacaoes";
import { classificarEstadoFinanceiro } from "../src/utils/estadoFinanceiro";
import { criarPayloadRelatorioAnalitico } from "../src/utils/relatorioAnalitico";

const usuarioId = "usuario-autenticado";
const inicioJanela = new Date("2026-09-01T03:00:00.000Z");
const fimPeriodo = new Date("2027-01-01T03:00:00.000Z");
const referencia = new Date("2026-12-08T12:00:00.000Z");

test("consulta dados do usuário no intervalo semiaberto e preserva histórico complementar", async () => {
  const consultasTransacao: unknown[] = [];
  const consultasAgendamento: unknown[] = [];
  const transacaoHistorica = {
    id: "historica",
    descricao: "Histórico",
    tipo: "despesa",
    valor: "40.00",
    pago: true,
    dataLancamento: new Date("2026-09-15T12:00:00.000Z"),
    pagarAte: null,
    usuarioId,
    contaId: "conta-1",
    contaDestinoId: null,
    Categoria: { id: "cat-1", nome: "Moradia" },
    Agendamentos: [],
  };

  const db = {
    transacao: {
      findMany: async (args: unknown) => {
        consultasTransacao.push(args);
        return [transacaoHistorica];
      },
    },
    agendamento: {
      findMany: async (args: unknown) => {
        consultasAgendamento.push(args);
        return [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesPeriodo(
    usuarioId,
    inicioJanela,
    fimPeriodo,
    db,
  );

  assert.deepEqual(consultasTransacao[0], {
    where: {
      usuarioId,
      dataLancamento: { gte: inicioJanela, lt: fimPeriodo },
    },
    include: { Categoria: true, Agendamentos: true },
  });
  assert.deepEqual(consultasAgendamento[0], {
    where: {
      Transacao: { usuarioId },
      proximaExecucao: { gte: inicioJanela, lt: fimPeriodo },
    },
    orderBy: { proximaExecucao: "asc" },
    include: { Transacao: { include: { Categoria: true } } },
  });
  assert.deepEqual(consultasAgendamento[1], {
    where: {
      Transacao: { usuarioId },
      ativa: true,
      repetirAte: { gte: inicioJanela },
      proximaExecucao: { lt: fimPeriodo },
      proximoAgendamentoId: null,
    },
    include: { Transacao: { include: { Categoria: true, Conta: true } } },
  });

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, "historica");
  assert.equal(resultado[0].dataLancamento.toISOString(), "2026-09-15T12:00:00.000Z");
});

test("mantém agendamento inativo para classificação explícita, sem tratá-lo como futuro", async () => {
  const agendamento = {
    id: "agendamento-inativo",
    descricao: "Assinatura",
    tipo: "despesa",
    valor: "25.00",
    pago: false,
    ativa: false,
    dataLancamento: new Date("2026-12-20T12:00:00.000Z"),
    pagarAte: null,
    usuarioId,
    contaId: "conta-1",
    frequencia: "MENSAL",
    transacaoOrigem: "transacao-1",
    origem: "agendamento",
    Categoria: { id: "cat-1", nome: "Serviços" },
    Transacao: {
      id: "transacao-1",
      descricao: "Assinatura",
      tipo: "despesa",
      valor: "25.00",
      dataLancamento: new Date("2026-11-20T12:00:00.000Z"),
      usuarioId,
      contaId: "conta-1",
      Categoria: { id: "cat-1", nome: "Serviços" },
    },
    proximaExecucao: new Date("2026-12-20T12:00:00.000Z"),
    repetirAte: null,
  };

  let chamadas = 0;
  const db = {
    transacao: { findMany: async () => [] },
    agendamento: {
      findMany: async () => {
        chamadas += 1;
        return chamadas === 1 ? [agendamento] : [];
      },
    },
  } as unknown as PrismaClient;

  const transacoes = await getTransacoesPeriodo(
    usuarioId,
    new Date("2026-12-01T03:00:00.000Z"),
    fimPeriodo,
    db,
  );

  assert.equal(transacoes.length, 1);
  assert.equal(transacoes[0].ativa, false);

  const classificacao = classificarEstadoFinanceiro(
    transacoes[0],
    referencia,
    "America/Belem",
  );
  assert.equal(classificacao.estado, "inativa");

  const payload = criarPayloadRelatorioAnalitico({
    transacoes,
    periodoSolicitado: {
      inicio: new Date("2026-12-01T03:00:00.000Z"),
      fimExclusivo: fimPeriodo,
    },
    janelaAnalise: {
      inicio: new Date("2026-09-01T03:00:00.000Z"),
      fimExclusivo: fimPeriodo,
    },
    timeZone: "America/Belem",
    referencia,
    modalidade: "mensal",
    tipoAnalise: "acompanhamento",
    periodoCompleto: false,
    granularidade: "semanal",
  });

  assert.equal(payload.transacoes[0].estado, "inativa");
});

test("gera projeções somente dentro do intervalo solicitado, respeitando o fim exclusivo", async () => {
  const dataInicio = new Date("2026-12-01T03:00:00.000Z");
  const dataFim = new Date("2027-01-01T03:00:00.000Z");
  const agendamento = {
    id: "agendamento-recorrente",
    frequencia: "DIARIA",
    proximaExecucao: new Date("2026-12-29T12:00:00.000Z"),
    repetirAte: new Date("2027-01-03T12:00:00.000Z"),
    valor: "10.00",
    pago: false,
    ativa: true,
    proximoAgendamentoId: null,
    Transacao: {
      id: "transacao-recorrente",
      descricao: "Despesa recorrente",
      tipo: "despesa",
      valor: "10.00",
      dataLancamento: new Date("2026-11-29T12:00:00.000Z"),
      usuarioId,
      contaId: "conta-1",
      Categoria: { id: "cat-1", nome: "Serviços" },
      Conta: {
        ehCartao: false,
        diaFechaFatura: null,
        diaPagamentoCartao: null,
      },
    },
  };

  let chamadas = 0;
  const db = {
    transacao: { findMany: async () => [] },
    agendamento: {
      findMany: async () => {
        chamadas += 1;
        return chamadas === 2 ? [agendamento] : [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesPeriodo(
    usuarioId,
    dataInicio,
    dataFim,
    db,
  );

  const projecoes = resultado.filter((item) => item.origem === "projecao");
  assert.deepEqual(
    projecoes.map((item) => item.dataLancamento.toISOString()),
    ["2026-12-30T12:00:00.000Z", "2026-12-31T12:00:00.000Z"],
  );
  assert.ok(resultado.every((item) => item.dataLancamento >= dataInicio));
  assert.ok(resultado.every((item) => item.dataLancamento < dataFim));
});
