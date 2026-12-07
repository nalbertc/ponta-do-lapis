import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import { getTransacoesPeriodo } from "../src/utils/formatar_transacaoes";

test("busca e formata transações do usuário dentro do intervalo informado", async () => {
  const dataInicio = new Date(2025, 0, 1, 0, 0, 0);
  const dataFim = new Date(2025, 0, 31, 23, 59, 59, 999);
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
      dataLancamento: { gte: dataInicio, lte: dataFim },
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
