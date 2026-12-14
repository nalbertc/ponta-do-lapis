import { Prisma, TipoTransacao } from "@prisma/client";
import { parse } from "csv-parse";
import * as fs from "fs";
import * as path from "path";
import { prisma } from "../src/database";

// ==========================================
// CONFIGURAÇÕES
// ==========================================

const ID_USUARIO_DESTINO = "e5f2ce76-0d6d-4b2a-a8a0-fe13e72e23b0";
const ID_USUARIO_ORIGEM = "36373f7f-a6ca-4c2a-8cef-7df93275d89a";
const FUSO_HORARIO = "America/Sao_Paulo";

const ARQUIVO_CSV = path.resolve(__dirname, "transacoes.csv");

interface TransacaoCSV {
  id_usuario: string;
  transacao_id: string;
  descricao: string;
  valor: string;
  data_lancamento: string;
  data_pagamento: string;
  tipo: "despesa" | "receita" | "transferencia";
  pago: string;
  categoria_id: string;
}

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

function obterHoje(): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_HORARIO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const valores = Object.fromEntries(partes.map((p) => [p.type, p.value]));

  return `${valores.year}-${valores.month}-${valores.day}`;
}

function dataCivil(data: Date): string {
  return [
    data.getUTCFullYear(),
    String(data.getUTCMonth() + 1).padStart(2, "0"),
    String(data.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

// Janeiro/2025 -> janeiro/2027.
// Fevereiro a dezembro/2025 -> mesmo mês de 2026.

function ajustarAno(dataString: string): Date | null {
  if (!dataString?.trim()) return null;

  const match = dataString
    .trim()
    .match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);

  if (!match) {
    throw new Error(`Data inválida: ${dataString}`);
  }

  const [, diaTexto, mesTexto, anoTexto] = match;

  const dia = Number(diaTexto);
  const mes = Number(mesTexto);
  const anoOriginal = Number(anoTexto);

  if (anoOriginal !== 2025 || mes < 1 || mes > 12) {
    throw new Error(`Data de origem inesperada: ${dataString}`);
  }

  const novoAno = mes === 1 ? 2027 : 2026;

  const data = new Date(Date.UTC(novoAno, mes - 1, dia, 12, 0, 0));

  if (
    data.getUTCFullYear() !== novoAno ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    throw new Error(`Data inválida: ${dataString}`);
  }

  return data;
}

function converterBoolean(valor: string): boolean {
  const normalizado = valor.trim().toLowerCase();

  if (["t", "true", "1", "sim"].includes(normalizado)) return true;
  if (["f", "false", "0", "nao", "não"].includes(normalizado)) return false;

  throw new Error(`Boolean inválido: ${valor}`);
}

function validarValor(valorOriginal: string): Prisma.Decimal {
  let valor = valorOriginal.trim();

  if (!valor) {
    throw new Error("Valor financeiro vazio.");
  }

  const sufixo = "0.000.000.000.000.000.000.000.000.000";

  if (!valor.endsWith(sufixo)) {
    throw new Error(`Formato inesperado no valor: ${valorOriginal}`);
  }

  // Remove exatamente os 37 caracteres finais.
  valor = valor.slice(0, -37);

  // Remove os pontos de milhar e preserva os centavos.
  valor = valor.replace(/\./g, "");

  // Reconstrói o separador decimal antes dos dois últimos dígitos.
  if (valor.length < 3) {
    throw new Error(`Valor inválido após correção: ${valor}`);
  }

  valor = `${valor.slice(0, -2)}.${valor.slice(-2)}`;

  if (!/^-?\d+\.\d{2}$/.test(valor)) {
    throw new Error(`Valor inválido após correção: ${valor}`);
  }

  return new Prisma.Decimal(valor);
}

// ==========================================
// PROCESSAMENTO
// ==========================================

async function main() {
  console.log("Iniciando importação...\n");

  const usuario = await prisma.usuario.findUnique({
    where: { id: ID_USUARIO_DESTINO },
    include: {
      contas: {
        orderBy: { dataCriacao: "asc" },
        select: {
          id: true,
          nome: true,
          ehCartao: true,
        },
      },
    },
  });

  if (!usuario) {
    throw new Error("Usuário de destino não encontrado.");
  }

  if (usuario.contas.length === 0) {
    throw new Error("Usuário de destino não possui contas cadastradas.");
  }

  // Quando houver várias contas, utiliza deterministicamente a mais antiga.
  const conta = usuario.contas[0];

  console.log(`Usuário: ${usuario.nome}`);
  console.log(`Conta: ${conta.nome} (${conta.id})`);
  console.log(`Tipo: ${conta.ehCartao ? "Cartão" : "Conta comum"}`);

  if (!fs.existsSync(ARQUIVO_CSV)) {
    throw new Error(`Arquivo não encontrado: ${ARQUIVO_CSV}`);
  }

  const parser = fs.createReadStream(ARQUIVO_CSV).pipe(
    parse({
      columns: true,
      skip_empty_lines: true,
      trim: true,
      delimiter: ";",
    }),
  );

  const transacoes: Array<{
    id: string;
    tipo: TipoTransacao;
    valor: string;
    descricao: string;
    pago: boolean;
    dataLancamento: Date;
    dataPagamento: Date | null;
    categoriaId: string;
  }> = [];

  const idsProcessados = new Set<string>();

  let duplicadasCSV = 0;
  let usuariosIgnorados = 0;
  let datasFuturas = 0;

  const hoje = obterHoje();

  for await (const linha of parser) {
    const l = linha as TransacaoCSV;

    if (l.id_usuario !== ID_USUARIO_ORIGEM) {
      usuariosIgnorados++;
      continue;
    }

    if (idsProcessados.has(l.transacao_id)) {
      duplicadasCSV++;
      continue;
    }

    idsProcessados.add(l.transacao_id);

    if (!l.transacao_id || !l.categoria_id) {
      throw new Error("Transação sem ID ou categoria.");
    }

    const dataLancamento = ajustarAno(l.data_lancamento);

    if (!dataLancamento) {
      throw new Error(`Data de lançamento ausente: ${l.transacao_id}`);
    }

    if (dataCivil(dataLancamento) > hoje) {
      datasFuturas++;
      continue;
    }

    if (l.tipo === "transferencia") {
      throw new Error(
        `Transferência não suportada para uma única conta: ${l.transacao_id}`,
      );
    }

    if (l.tipo !== TipoTransacao.receita && l.tipo !== TipoTransacao.despesa) {
      throw new Error(`Tipo inválido: ${l.tipo}`);
    }

    const pagoInformado = converterBoolean(l.pago);

    // O controller não marca transações de cartão como pagas
    // no momento do cadastro.
    const pago = conta.ehCartao ? false : pagoInformado;

    const dataPagamentoCSV = ajustarAno(l.data_pagamento);

    transacoes.push({
      id: l.transacao_id,
      tipo: l.tipo,
      valor: String(validarValor(l.valor)),
      descricao: l.descricao,
      pago,
      dataLancamento,
      dataPagamento: pago ? (dataPagamentoCSV ?? dataLancamento) : null,
      categoriaId: l.categoria_id,
    });
  }

  console.log("\nCSV processado:");
  console.log(`Elegíveis: ${transacoes.length}`);
  console.log(`Duplicadas no CSV: ${duplicadasCSV}`);
  console.log(`Datas futuras: ${datasFuturas}`);
  console.log(`Outros usuários ignorados: ${usuariosIgnorados}`);

  if (!transacoes.length) {
    console.log("Nenhuma transação elegível.");
    return;
  }

  // Validação das categorias globais ou pertencentes ao destino.
  const categoriaIds = [...new Set(transacoes.map((t) => t.categoriaId))];

  const categorias = await prisma.categoria.findMany({
    where: {
      id: { in: categoriaIds },
      OR: [{ usuarioId: null }, { usuarioId: ID_USUARIO_DESTINO }],
    },
    select: {
      id: true,
      tipo: true,
    },
  });

  const categoriasPorId = new Map(
    categorias.map((categoria) => [categoria.id, categoria.tipo]),
  );

  for (const t of transacoes) {
    if (categoriasPorId.get(t.categoriaId) !== t.tipo) {
      throw new Error(
        `Categoria inexistente ou incompatível: ${t.categoriaId}, transação ${t.id}`,
      );
    }
  }

  // Inserção e atualização de saldo na mesma transação.
  const resultado = await prisma.$transaction(
    async (tx) => {
      let inseridas = 0;
      let existentes = 0;
      let receitasAplicadas = 0;
      let despesasAplicadas = 0;
      let limitesAplicados = 0;

      for (const t of transacoes) {
        const existente = await tx.transacao.findUnique({
          where: { id: t.id },
          select: { id: true },
        });

        if (existente) {
          existentes++;
          continue;
        }

        await tx.transacao.create({
          data: {
            id: t.id,
            tipo: t.tipo,
            valor: t.valor,
            descricao: t.descricao,
            pago: t.pago,
            dataLancamento: t.dataLancamento,
            dataPagamento: t.dataPagamento,
            usuarioId: ID_USUARIO_DESTINO,
            contaId: conta.id,
            categoriaId: t.categoriaId,
            subCategoriaId: null,
          },
        });

        inseridas++;

        let operacao: "increment" | "decrement" | null = null;

        if (conta.ehCartao && t.tipo === TipoTransacao.despesa) {
          operacao = "decrement";
          limitesAplicados++;
        } else if (!conta.ehCartao && t.pago) {
          if (t.tipo === TipoTransacao.receita) {
            operacao = "increment";
            receitasAplicadas++;
          } else if (t.tipo === TipoTransacao.despesa) {
            operacao = "decrement";
            despesasAplicadas++;
          }
        }

        if (operacao) {
          const atualizacao = await tx.conta.updateMany({
            where: {
              id: conta.id,
              usuarioId: ID_USUARIO_DESTINO,
            },
            data: {
              valor:
                operacao === "increment"
                  ? { increment: t.valor }
                  : { decrement: t.valor },
            },
          });

          if (atualizacao.count !== 1) {
            throw new Error(`Falha ao atualizar saldo: ${t.id}`);
          }
        }
      }

      return {
        inseridas,
        existentes,
        receitasAplicadas,
        despesasAplicadas,
        limitesAplicados,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );

  console.log("\n========== RESULTADO ==========");
  console.log(`Inseridas: ${resultado.inseridas}`);
  console.log(`Já existentes: ${resultado.existentes}`);
  console.log(`Receitas aplicadas: ${resultado.receitasAplicadas}`);
  console.log(`Despesas aplicadas: ${resultado.despesasAplicadas}`);
  console.log(`Consumos de limite: ${resultado.limitesAplicados}`);
  console.log("Importação concluída.");
}

main()
  .catch((error) => {
    console.error("\nErro na importação:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
