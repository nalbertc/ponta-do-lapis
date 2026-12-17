import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { getTransacoesPeriodo, ITransacaoFormatada } from "../src/utils/formatar_transacaoes";
import { resumirObrigacoes, type ObrigacaoEntrada } from "../src/utils/obrigacoes";
import {
  agruparPorCategoria,
  agruparTransacoesPorDia,
  calcularValorTransacoes,
} from "../src/controllers/DasboardController";

test("busca e formata transações do usuário dentro do intervalo informado", async () => {
  const dataInicio = new Date(2025, 0, 1, 0, 0, 0);
  const dataFim = new Date(2025, 1, 1, 0, 0, 0, 0);
  const dataLancamento = new Date(2025, 0, 15, 12, 0, 0);

  let consultaTransacoes: unknown;
  const consultasAgendamentos: unknown[] = [];

  const transacao = {
    id: "transacao-1",
    descricao: "Compra de mercado",
    tipo: "despesa",
    valor: 125.5,
    pago: true,
    dataLancamento,
    pagarAte: null,
    usuarioId: "usuario-1",
    contaId: "conta-1",
    contaDestinoId: null,
    Categoria: { id: "categoria-1", nome: "Alimentação" },
    Agendamentos: [],
  };

  const db = {
    transacao: {
      findMany: async (args: unknown) => {
        consultaTransacoes = args;
        return [transacao];
      },
    },
    agendamento: {
      findMany: async (args: unknown) => {
        consultasAgendamentos.push(args);
        return [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  assert.deepEqual(consultaTransacoes, {
    where: {
      usuarioId: "usuario-1",
      dataLancamento: { gte: dataInicio, lt: dataFim },
    },
    include: {
      Categoria: true,
      Agendamentos: true,
    },
  });

  assert.equal(consultasAgendamentos.length, 2);
  assert.equal(resultado.length, 1);
  assert.deepEqual(resultado[0], {
    id: "transacao-1",
    descricao: "Compra de mercado",
    tipo: "despesa",
    valor: 125.5,
    valorDecimal: "125.5",
    pago: true,
    categoriaId: "categoria-1",
    categoria: "Alimentação",
    dataLancamento,
    pagarAte: null,
    usuarioId: "usuario-1",
    contaId: "conta-1",
    contaDestinoId: null,
    transacaoOrigem: "transacao-1",
    origem: "transacao",
  });
});


test("retorna agendamentos pagos e não pagos preservando o status", async () => {
  const dataInicio = new Date(2025, 1, 1, 0, 0, 0);
  const dataFim = new Date(2025, 2, 1, 0, 0, 0, 0);
  const primeiraExecucao = new Date(2025, 0, 1, 12, 0, 0);
  const proximaExecucao = new Date(2025, 1, 1, 12, 0, 0);

  const agendamentos = [
    {
      id: "agendamento-pago",
      frequencia: "MENSAL",
      proximaExecucao,
      valor: 80,
      repetirAte: null,
      pago: true,
      pagarAte: null,
      Transacao: {
        id: "transacao-paga",
        descricao: "Mensalidade",
        tipo: "despesa",
        valor: 80,
        dataLancamento: primeiraExecucao,
        usuarioId: "usuario-1",
        contaId: "conta-1",
        Categoria: { id: "categoria-1", nome: "Serviços" },
      },
    },
    {
      id: "agendamento-nao-pago",
      frequencia: "MENSAL",
      proximaExecucao,
      valor: 80,
      repetirAte: null,
      pago: false,
      pagarAte: null,
      Transacao: {
        id: "transacao-nao-paga",
        descricao: "Mensalidade",
        tipo: "despesa",
        valor: 80,
        dataLancamento: primeiraExecucao,
        usuarioId: "usuario-1",
        contaId: "conta-1",
        Categoria: { id: "categoria-1", nome: "Serviços" },
      },
    },
  ];

  let consultaAgendamentos: unknown;
  let chamadasAgendamento = 0;

  const db = {
    transacao: {
      findMany: async () => [],
    },
    agendamento: {
      findMany: async (args: unknown) => {
        chamadasAgendamento += 1;
        if (chamadasAgendamento === 1) {
          consultaAgendamentos = args;
          return agendamentos;
        }
        return [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  assert.deepEqual(consultaAgendamentos, {
    where: {
      Transacao: { usuarioId: "usuario-1" },
      proximaExecucao: { gte: dataInicio, lt: dataFim },
    },
    orderBy: { proximaExecucao: "asc" },
    include: {
      Transacao: { include: { Categoria: true } },
    },
  });

  assert.equal(resultado.length, 2);
  assert.deepEqual(
    resultado.map(({ id, pago, origem }) => ({ id, pago, origem })),
    [
      { id: "agendamento-pago", pago: true, origem: "agendamento" },
      { id: "agendamento-nao-pago", pago: false, origem: "agendamento" },
    ],
  );
});

test("caracteriza o retorno de agendamento inativo cuja próxima execução ultrapassa repetirAte", async () => {
  const dataInicio = new Date(2025, 2, 1, 0, 0, 0);
  const dataFim = new Date(2025, 3, 1, 0, 0, 0, 0);
  const primeiraExecucao = new Date(2025, 0, 1, 12, 0, 0);
  const repetirAte = new Date(2025, 1, 28, 23, 59, 59, 999);
  const proximaExecucao = new Date(2025, 2, 1, 12, 0, 0);

  const agendamentoInativo = {
    id: "agendamento-inativo",
    frequencia: "MENSAL",
    proximaExecucao,
    repetirAte,
    ativa: false,
    valor: 95,
    pago: false,
    pagarAte: null,
    Transacao: {
      id: "transacao-recorrente",
      descricao: "Assinatura",
      tipo: "despesa",
      valor: 95,
      dataLancamento: primeiraExecucao,
      usuarioId: "usuario-1",
      contaId: "conta-1",
      Categoria: { id: "categoria-1", nome: "Serviços" },
    },
  };

  let consultaAgendamentos: unknown;
  let chamadasAgendamento = 0;

  const db = {
    transacao: {
      findMany: async () => [],
    },
    agendamento: {
      findMany: async (args: unknown) => {
        chamadasAgendamento += 1;
        if (chamadasAgendamento === 1) {
          consultaAgendamentos = args;
          return [agendamentoInativo];
        }
        return [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  // Comportamento atual: a consulta não filtra ativa e a função formata
  // o registro inativo mesmo quando proximaExecucao > repetirAte.
  assert.deepEqual(consultaAgendamentos, {
    where: {
      Transacao: { usuarioId: "usuario-1" },
      proximaExecucao: { gte: dataInicio, lt: dataFim },
    },
    orderBy: { proximaExecucao: "asc" },
    include: {
      Transacao: { include: { Categoria: true } },
    },
  });
  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, "agendamento-inativo");
  assert.equal(resultado[0].dataLancamento, proximaExecucao);
  assert.equal(resultado[0].pago, false);
  assert.equal(resultado[0].origem, "agendamento");
});



test("normaliza transação sem categoria para strings vazias", async () => {
  const dataInicio = new Date(2025, 3, 1, 0, 0, 0);
  const dataFim = new Date(2025, 4, 1, 0, 0, 0, 0);
  const dataLancamento = new Date(2025, 3, 12, 12, 0, 0);

  const transacaoSemCategoria = {
    id: "transacao-sem-categoria",
    descricao: "Movimentação sem classificação",
    tipo: "despesa",
    valor: 42,
    pago: true,
    dataLancamento,
    pagarAte: null,
    usuarioId: "usuario-1",
    contaId: "conta-1",
    contaDestinoId: null,
    Categoria: null,
    Agendamentos: [],
  };

  const db = {
    transacao: {
      findMany: async () => [transacaoSemCategoria],
    },
    agendamento: {
      findMany: async () => [],
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].categoriaId, "");
  assert.equal(resultado[0].categoria, "");
});


test("normaliza agendamento sem categoria para strings vazias", async () => {
  const dataInicio = new Date(2025, 4, 1, 0, 0, 0);
  const dataFim = new Date(2025, 5, 1, 0, 0, 0, 0);
  const primeiraExecucao = new Date(2025, 3, 1, 12, 0, 0);
  const proximaExecucao = new Date(2025, 4, 1, 12, 0, 0);

  const agendamento = {
    id: "agendamento-sem-categoria",
    frequencia: "MENSAL",
    proximaExecucao,
    repetirAte: null,
    valor: 30,
    pago: false,
    pagarAte: null,
    Transacao: {
      id: "transacao-sem-categoria",
      descricao: "Serviço recorrente",
      tipo: "despesa",
      valor: 30,
      dataLancamento: primeiraExecucao,
      usuarioId: "usuario-1",
      contaId: "conta-1",
      Categoria: null,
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

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].categoriaId, "");
  assert.equal(resultado[0].categoria, "");
});


test("normaliza projeção sem categoria para strings vazias", async () => {
  const dataInicio = new Date(2025, 5, 1, 0, 0, 0);
  const dataFim = new Date(2025, 6, 1, 0, 0, 0, 0);
  const primeiraExecucao = new Date(2025, 3, 1, 12, 0, 0);
  const proximaExecucao = new Date(2025, 4, 1, 12, 0, 0);
  const repetirAte = new Date(2025, 6, 1, 12, 0, 0);

  const agendamento = {
    id: "agendamento-projecao-sem-categoria",
    frequencia: "MENSAL",
    proximaExecucao,
    repetirAte,
    valor: 55,
    pago: false,
    Transacao: {
      id: "transacao-projecao-sem-categoria",
      descricao: "Despesa recorrente",
      tipo: "despesa",
      valor: 55,
      dataLancamento: primeiraExecucao,
      usuarioId: "usuario-1",
      contaId: "conta-1",
      Categoria: null,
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

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].origem, "projecao");
  assert.equal(resultado[0].categoriaId, "");
  assert.equal(resultado[0].categoria, "");
});

test("gera projeções somente após a próxima execução registrada e até repetirAte", async () => {
  const dataInicio = new Date(2025, 4, 1, 0, 0, 0);
  const dataFim = new Date(2025, 6, 11, 0, 0, 0, 0);
  const primeiraExecucao = new Date(2025, 3, 10, 12, 0, 0);
  const proximaExecucao = new Date(2025, 4, 10, 12, 0, 0);
  const repetirAte = new Date(2025, 6, 10, 23, 59, 59, 999);

  const agendamento = {
    id: "agendamento-atual",
    frequencia: "MENSAL",
    proximaExecucao,
    repetirAte,
    proximoAgendamentoId: null,
    valor: 65,
    pago: false,
    pagarAte: null,
    Transacao: {
      id: "transacao-recorrente",
      descricao: "Assinatura mensal",
      tipo: "despesa",
      valor: 65,
      dataLancamento: primeiraExecucao,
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
  let consultaProjecoes: unknown;
  const db = {
    transacao: { findMany: async () => [] },
    agendamento: {
      findMany: async (args: unknown) => {
        chamadasAgendamento += 1;
        if (chamadasAgendamento === 1) return [agendamento];
        consultaProjecoes = args;
        return [agendamento];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  assert.deepEqual(consultaProjecoes, {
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

  assert.equal(resultado.length, 3);
  assert.deepEqual(
    resultado.map(({ origem, dataLancamento }) => ({
      origem,
      dataLancamento,
    })),
    [
      { origem: "agendamento", dataLancamento: proximaExecucao },
      { origem: "projecao", dataLancamento: new Date(2025, 5, 10, 12, 0, 0) },
      { origem: "projecao", dataLancamento: new Date(2025, 6, 10, 12, 0, 0) },
    ],
  );

  assert.equal(
    new Set(resultado.map(({ id }) => id)).size,
    resultado.length,
  );
});



test("não soma transferências no agrupamento por categoria", () => {
  const transacoes = [
    {
      id: "despesa-1",
      descricao: "Compra",
      tipo: "despesa",
      valor: 25,
      pago: true,
      categoriaId: "categoria-1",
      categoria: "Alimentação",
      dataLancamento: new Date("2025-01-10T12:00:00.000Z"),
      usuarioId: "usuario-1",
      contaId: "conta-1",
      transacaoOrigem: "despesa-1",
      origem: "transacao",
    },
    {
      id: "transferencia-1",
      descricao: "Entre contas",
      tipo: "transferencia",
      valor: 100,
      pago: true,
      categoriaId: "categoria-1",
      categoria: "Alimentação",
      dataLancamento: new Date("2025-01-11T12:00:00.000Z"),
      usuarioId: "usuario-1",
      contaId: "conta-1",
      contaDestinoId: "conta-2",
      transacaoOrigem: "transferencia-1",
      origem: "transacao",
    },
    {
      id: "marcador-inativo",
      descricao: "Fim da recorrência",
      tipo: "despesa",
      valor: 95,
      pago: false,
      ativa: false,
      categoriaId: "categoria-1",
      categoria: "Alimentação",
      dataLancamento: new Date("2025-01-12T12:00:00.000Z"),
      usuarioId: "usuario-1",
      contaId: "conta-1",
      transacaoOrigem: "marcador-inativo",
      origem: "agendamento",
    },
  ] as unknown as ITransacaoFormatada[];

  const resultado = agruparPorCategoria(transacoes, []);

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].tipo, "despesa");
  assert.equal(resultado[0].valor, 25);
});


test("totais financeiros excluem transferências e marcadores de recorrência inativos", () => {
  const transacoes = [
    { id: "receita-paga", tipo: "receita", valor: 100, pago: true, origem: "transacao", dataLancamento: new Date("2025-01-01T12:00:00.000Z") },
    { id: "despesa-paga", tipo: "despesa", valor: 40, pago: true, origem: "transacao", dataLancamento: new Date("2025-01-02T12:00:00.000Z") },
    { id: "receita-futura", tipo: "receita", valor: 20, pago: false, origem: "transacao", dataLancamento: new Date("2025-01-03T12:00:00.000Z") },
    { id: "despesa-futura", tipo: "despesa", valor: 10, pago: false, ativa: true, origem: "agendamento", dataLancamento: new Date("2025-01-04T12:00:00.000Z") },
    { id: "marcador-inativo", tipo: "despesa", valor: 90, pago: false, ativa: false, origem: "agendamento", dataLancamento: new Date("2025-01-05T12:00:00.000Z") },
    { id: "transferencia-paga", tipo: "transferencia", valor: 500, pago: true, origem: "transacao", dataLancamento: new Date("2025-01-06T12:00:00.000Z") },
    { id: "transferencia-futura", tipo: "transferencia", valor: 600, pago: false, origem: "transacao", dataLancamento: new Date("2025-01-07T12:00:00.000Z") },
  ] as unknown as ITransacaoFormatada[];

  assert.deepEqual(calcularValorTransacoes(transacoes), {
    valorReceitas: 100,
    valorReceitasFuturas: 20,
    valorDespesas: 40,
    valorDespesasFuturas: 10,
    balanco: 60,
    projecao: 70,
  });
});

test("agrupa por categoria somente receitas recebidas e despesas realizadas no timezone informado", () => {
  const referencia = new Date("2025-01-10T15:00:00.000Z");
  const transacoes = [
    { id: "receita-realizada", tipo: "receita", valor: 200, pago: true, origem: "transacao", dataLancamento: new Date("2025-01-09T12:00:00.000Z"), categoriaId: "receitas", categoria: "Salário" },
    { id: "despesa-realizada", tipo: "despesa", valor: 80, pago: true, origem: "transacao", dataLancamento: new Date("2025-01-09T12:00:00.000Z"), categoriaId: "despesas", categoria: "Mercado" },
    { id: "despesa-pendente", tipo: "despesa", valor: 30, pago: false, origem: "transacao", dataLancamento: new Date("2025-01-09T12:00:00.000Z"), pagarAte: new Date("2025-01-10T23:59:59.000Z"), categoriaId: "despesas", categoria: "Mercado" },
    { id: "despesa-atrasada", tipo: "despesa", valor: 25, pago: false, origem: "transacao", dataLancamento: new Date("2025-01-05T12:00:00.000Z"), pagarAte: new Date("2025-01-08T12:00:00.000Z"), categoriaId: "despesas", categoria: "Mercado" },
    { id: "despesa-futura", tipo: "despesa", valor: 40, pago: false, origem: "agendamento", dataLancamento: new Date("2025-01-12T12:00:00.000Z"), categoriaId: "despesas", categoria: "Mercado" },
    { id: "receita-nao-realizada", tipo: "receita", valor: 50, pago: false, origem: "transacao", dataLancamento: new Date("2025-01-09T12:00:00.000Z"), categoriaId: "receitas", categoria: "Salário" },
    { id: "projecao", tipo: "despesa", valor: 60, pago: false, origem: "projecao", dataLancamento: new Date("2025-01-15T12:00:00.000Z"), categoriaId: "despesas", categoria: "Mercado" },
    { id: "transferencia", tipo: "transferencia", valor: 500, pago: true, origem: "transacao", dataLancamento: new Date("2025-01-09T12:00:00.000Z"), categoriaId: "despesas", categoria: "Mercado" },
    { id: "inativa", tipo: "despesa", valor: 90, pago: false, ativa: false, origem: "agendamento", dataLancamento: new Date("2025-01-09T12:00:00.000Z"), categoriaId: "despesas", categoria: "Mercado" },
  ] as unknown as ITransacaoFormatada[];

  const resultado = agruparPorCategoria(
    transacoes,
    [],
    referencia,
    "America/Sao_Paulo",
  );

  assert.deepEqual(
    resultado.map(({ id, valor, tipo }) => ({ id, valor, tipo })),
    [
      { id: "receitas", valor: 200, tipo: "receita" },
      { id: "despesas", valor: 80, tipo: "despesa" },
    ],
  );
});

test("mantém dias de anos diferentes separados na evolução diária", () => {
  const transacoes = [
    {
      id: "despesa-2025",
      tipo: "despesa",
      valor: 100,
      pago: true,
      dataLancamento: new Date("2025-01-15T15:00:00.000Z"),
      pagarAte: null,
      origem: "transacao",
    },
    {
      id: "despesa-2026",
      tipo: "despesa",
      valor: 200,
      pago: true,
      dataLancamento: new Date("2026-01-15T15:00:00.000Z"),
      pagarAte: null,
      origem: "transacao",
    },
  ] as unknown as ITransacaoFormatada[];

  const resultado = agruparTransacoesPorDia(
    transacoes,
    new Date("2026-01-20T12:00:00.000Z"),
    "America/Sao_Paulo",
  );

  assert.deepEqual(resultado, {
    labels: ["15/01/2025", "15/01/2026"],
    receitas: [0, 0],
    despesas: [100, 200],
    saldoAcumulado: [-100, -200],
  });
});


test("formata projeção parcelada com valor residual e número persistido", async () => {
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
        ehCartao: true,
        diaFechaFatura: 10,
        diaPagamentoCartao: 20,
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

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
    "America/Los_Angeles",
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].descricao, "Compra parcelada 3/3");
  assert.equal(resultado[0].valor, 33.34);
  assert.equal(resultado[0].valorDecimal, "33.34");
  assert.equal(
    resultado[0].dataLancamento.toISOString(),
    new Date(2025, 2, 31, 12, 0, 0).toISOString(),
  );
  assert.equal(resultado[0].origem, "projecao");
  assert.equal(
    resultado[0].pagarAte?.toISOString(),
    "2025-04-20T19:00:00.000Z",
  );
});


test("usa o valor próprio do agendamento, não o valor da primeira parcela", async () => {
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

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].descricao, "Compra parcelada 3/3");
  assert.equal(resultado[0].valor, 33.34);
  assert.equal(resultado[0].valorDecimal, "33.34");
});


test("concilia transação inicial, recorrência paga, próxima ocorrência e projeção sem duplicidade", async () => {
  const dataInicio = new Date("2025-01-01T00:00:00.000Z");
  const dataFim = new Date("2025-05-01T00:00:00.000Z");
  const referencia = new Date("2025-02-15T12:00:00.000Z");
  const primeiraExecucao = new Date("2025-01-01T12:00:00.000Z");
  const execucaoPaga = new Date("2025-02-01T12:00:00.000Z");
  const proximaExecucao = new Date("2025-03-01T12:00:00.000Z");
  const repetirAte = new Date("2025-04-30T23:59:59.999Z");

  const transacaoBase = {
    id: "transacao-recorrente",
    descricao: "Despesa mensal",
    tipo: "despesa",
    valor: new Prisma.Decimal("100.00"),
    dataLancamento: primeiraExecucao,
    usuarioId: "usuario-1",
    contaId: "conta-1",
    Categoria: { id: "categoria-1", nome: "Moradia" },
    Conta: {
      ehCartao: false,
      diaFechaFatura: null,
      diaPagamentoCartao: null,
    },
  };

  const transacaoInicial = {
    ...transacaoBase,
    pago: true,
    pagarAte: null,
    contaDestinoId: null,
    Agendamentos: [],
  };

  const agendamentoPago = {
    id: "agendamento-pago",
    frequencia: "MENSAL",
    proximaExecucao: execucaoPaga,
    repetirAte,
    proximoAgendamentoId: "agendamento-atual",
    ativa: true,
    valor: new Prisma.Decimal("50.00"),
    pago: true,
    pagarAte: null,
    numeroParcela: null,
    Transacao: transacaoBase,
  };

  const agendamentoAtual = {
    id: "agendamento-atual",
    frequencia: "MENSAL",
    proximaExecucao,
    repetirAte,
    proximoAgendamentoId: null,
    ativa: true,
    valor: new Prisma.Decimal("50.00"),
    pago: false,
    pagarAte: null,
    numeroParcela: null,
    Transacao: transacaoBase,
  };

  let chamadasAgendamento = 0;
  const db = {
    transacao: {
      findMany: async () => [transacaoInicial],
    },
    agendamento: {
      findMany: async () => {
        chamadasAgendamento += 1;
        return chamadasAgendamento === 1
          ? [agendamentoPago, agendamentoAtual]
          : [agendamentoAtual];
      },
    },
  } as unknown as PrismaClient;

  const ocorrencias = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
  );

  assert.deepEqual(
    ocorrencias.map(({ id, origem, dataLancamento }) => ({
      id,
      origem,
      dataLancamento,
    })),
    [
      {
        id: "transacao-recorrente",
        origem: "transacao",
        dataLancamento: primeiraExecucao,
      },
      {
        id: "agendamento-pago",
        origem: "agendamento",
        dataLancamento: execucaoPaga,
      },
      {
        id: "agendamento-atual",
        origem: "agendamento",
        dataLancamento: proximaExecucao,
      },
      {
        id: `proj-agendamento-atual-${new Date("2025-04-01T12:00:00.000Z").getTime()}`,
        origem: "projecao",
        dataLancamento: new Date("2025-04-01T12:00:00.000Z"),
      },
    ],
  );

  assert.equal(
    new Set(ocorrencias.map(({ id }) => id)).size,
    ocorrencias.length,
    "cada ocorrência deve ter identificador distinto",
  );

  const totais = calcularValorTransacoes(
    ocorrencias,
    referencia,
    "UTC",
  );

  assert.equal(totais.valorDespesas, 150);
  assert.equal(totais.valorDespesasFuturas, 100);
  assert.equal(totais.balanco, -150);
  assert.equal(totais.projecao, -250);

  const entradasObrigacoes: ObrigacaoEntrada[] = ocorrencias.map((item) => ({
    id: item.id,
    tipo: item.tipo,
    valor: item.valor,
    pago: item.pago,
    ativa: item.ativa,
    dataLancamento: item.dataLancamento,
    pagarAte: item.pagarAte,
    origem: item.origem,
  }));

  const obrigacoes = resumirObrigacoes(
    entradasObrigacoes,
    referencia,
    "UTC",
  );

  assert.deepEqual(obrigacoes.totalAberto, {
    quantidade: 1,
    valor: 50,
  });
  assert.deepEqual(
    obrigacoes.itens.map(({ id, origem }) => ({ id, origem })),
    [{ id: "agendamento-atual", origem: "agendamento" }],
  );
});


test("respeita o intervalo semiaberto [início, fim) em transações e agendamentos", async () => {
  const dataInicio = new Date("2025-06-01T00:00:00.000Z");
  const dataFim = new Date("2025-07-01T00:00:00.000Z");

  const transacoes = [
    {
      id: "transacao-no-inicio",
      descricao: "Incluída no início",
      tipo: "despesa",
      valor: new Prisma.Decimal("10.00"),
      pago: true,
      dataLancamento: dataInicio,
      pagarAte: null,
      usuarioId: "usuario-1",
      contaId: "conta-1",
      contaDestinoId: null,
      Categoria: { id: "categoria-1", nome: "Teste" },
      Agendamentos: [],
    },
    {
      id: "transacao-no-fim",
      descricao: "Excluída no fim",
      tipo: "despesa",
      valor: new Prisma.Decimal("20.00"),
      pago: true,
      dataLancamento: dataFim,
      pagarAte: null,
      usuarioId: "usuario-1",
      contaId: "conta-1",
      contaDestinoId: null,
      Categoria: { id: "categoria-1", nome: "Teste" },
      Agendamentos: [],
    },
  ];

  const agendamentos = [
    {
      id: "agendamento-no-inicio",
      frequencia: "MENSAL",
      proximaExecucao: dataInicio,
      valor: new Prisma.Decimal("30.00"),
      repetirAte: null,
      pago: false,
      pagarAte: null,
      Transacao: {
        id: "transacao-agendada",
        descricao: "Agendamento incluído",
        tipo: "despesa",
        valor: new Prisma.Decimal("30.00"),
        dataLancamento: new Date("2025-05-01T00:00:00.000Z"),
        usuarioId: "usuario-1",
        contaId: "conta-1",
        Categoria: { id: "categoria-1", nome: "Teste" },
      },
    },
    {
      id: "agendamento-no-fim",
      frequencia: "MENSAL",
      proximaExecucao: dataFim,
      valor: new Prisma.Decimal("40.00"),
      repetirAte: null,
      pago: false,
      pagarAte: null,
      Transacao: {
        id: "transacao-agendada-fim",
        descricao: "Agendamento excluído",
        tipo: "despesa",
        valor: new Prisma.Decimal("40.00"),
        dataLancamento: new Date("2025-05-01T00:00:00.000Z"),
        usuarioId: "usuario-1",
        contaId: "conta-1",
        Categoria: { id: "categoria-1", nome: "Teste" },
      },
    },
  ];

  const consultasTransacoes: any[] = [];
  const consultasAgendamentos: any[] = [];
  const dentroDoIntervalo = (data: Date) =>
    data.getTime() >= dataInicio.getTime() && data.getTime() < dataFim.getTime();

  const db = {
    transacao: {
      findMany: async (args: any) => {
        consultasTransacoes.push(args);
        return transacoes.filter((item) =>
          dentroDoIntervalo(item.dataLancamento),
        );
      },
    },
    agendamento: {
      findMany: async (args: any) => {
        consultasAgendamentos.push(args);
        if (consultasAgendamentos.length === 1) {
          return agendamentos.filter((item) =>
            dentroDoIntervalo(item.proximaExecucao),
          );
        }
        return [];
      },
    },
  } as unknown as PrismaClient;

  const resultado = await getTransacoesPeriodo(
    "usuario-1",
    dataInicio,
    dataFim,
    db,
    "UTC",
  );

  assert.deepEqual(consultasTransacoes[0].where.dataLancamento, {
    gte: dataInicio,
    lt: dataFim,
  });
  assert.deepEqual(consultasAgendamentos[0].where.proximaExecucao, {
    gte: dataInicio,
    lt: dataFim,
  });
  assert.deepEqual(
    resultado.map(({ id }) => id),
    ["transacao-no-inicio", "agendamento-no-inicio"],
  );
});
