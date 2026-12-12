
import { parse } from "csv-parse";
import * as fs from "fs";
import * as path from "path";
import { prisma } from "../src/database";

// ==========================================
// CONFIGURAÇÕES
// ==========================================

const ID_USUARIO_DESTINO = "13f396f9-d676-4654-bd4a-72e89334991f";

const ARQUIVO_CSV = path.resolve(
  __dirname,
  "transacoes.csv",
);

const USUARIOS_ORIGEM = new Set([
  "0d54a1ca-694e-48fc-8ffd-5886e4e96bd2",
]);

// ==========================================
// INTERFACES
// ==========================================

interface TransacaoCSV {
  id_usuario: string;
  transacao_id: string;
  descricao: string;
  valor: string;
  data_lancamento: string;
  data_pagamento: string;
  tipo: "despesa" | "receita" | "transferencia";
  pago: string;
  categoria_nome: string;
  categoria_id: string;
  subcategoria_nome: string;
  subcategoria_id: string;
  conta_id: string;
}

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

// Mantém dia, mês e horário, alterando somente o ano.
function ajustarAno(dataString: string): Date | null {
  if (!dataString?.trim()) return null;

  const match = dataString.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?)?$/
  );

  if (!match) {
    throw new Error(`Data inválida: ${dataString}`);
  }

  const [, , mes, dia, hora = "00", minuto = "00", segundo = "00", ms = "0"] = match;

  const mesNumero = Number(mes);

  const novoAno = mesNumero <= 2 ? 2027 : 2026;

  const data = new Date(
    Number(novoAno),
    mesNumero - 1,
    Number(dia),
    Number(hora),
    Number(minuto),
    Number(segundo),
    Number(ms.padEnd(3, "0").slice(0, 3)),
  );

  // Evita aceitar datas inválidas, como 31/02.
  if (
    data.getFullYear() !== novoAno ||
    data.getMonth() !== mesNumero - 1 ||
    data.getDate() !== Number(dia)
  ) {
    throw new Error(`Data inválida: ${dataString}`);
  }

  return data;
}

function converterBoolean(valor: string): boolean {
  return ["t", "true", "1", "sim"].includes(
    valor.trim().toLowerCase(),
  );
}

// ==========================================
// PROCESSAMENTO
// ==========================================

async function main() {
  console.log("Iniciando importação...\n");

  // 1. Verificar usuário e buscar primeira conta
  const usuario = await prisma.usuario.findUnique({
    where: {
      id: ID_USUARIO_DESTINO,
    },
    include: {
      contas: {
        orderBy: {
          dataCriacao: "asc",
        },
        take: 1,
      },
    },
  });

  if (!usuario) {
    throw new Error("Usuário de destino não encontrado.");
  }

  if (!usuario.contas.length) {
    throw new Error("Usuário não possui conta.");
  }

  const contaId = usuario.contas[0].id;

  console.log(`Usuário: ${usuario.nome}`);
  console.log(`Conta: ${contaId}\n`);

  // 2. Ler CSV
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

  const transacoes: TransacaoCSV[] = [];

  // Evita IDs repetidos dentro do próprio CSV.
  const idsProcessados = new Set<string>();

  let duplicadasCSV = 0;
  let usuariosIgnorados = 0;
  let datasFuturas = 0;

  // Data limite: final do dia atual.
  const hoje = new Date();
  hoje.setHours(23, 59, 59, 999);

  for await (const linha of parser) {
    const l = linha as TransacaoCSV;

    // 3. Filtrar usuários de origem
    if (!USUARIOS_ORIGEM.has(l.id_usuario)) {
      usuariosIgnorados++;
      continue;
    }

    // 4. Evitar IDs duplicados no CSV
    if (idsProcessados.has(l.transacao_id)) {
      duplicadasCSV++;
      continue;
    }

    idsProcessados.add(l.transacao_id);

    // 5. Ajustar datas
    const dataLancamento = ajustarAno(l.data_lancamento);

    if (!dataLancamento) continue;

    // 6. Inserir somente transações até hoje
    if (dataLancamento > hoje) {
      datasFuturas++;
      continue;
    }

    const dataPagamento = ajustarAno(l.data_pagamento);

    transacoes.push({
      ...l,
      data_lancamento: dataLancamento.toISOString(),
      data_pagamento: dataPagamento?.toISOString() ?? "",
    });
  }

  console.log("CSV processado:");
  console.log(`Transações elegíveis: ${transacoes.length}`);
  console.log(`Duplicadas no CSV: ${duplicadasCSV}`);
  console.log(`Datas futuras: ${datasFuturas}`);
  console.log(`Usuários ignorados: ${usuariosIgnorados}`);

  // 7. Consultar IDs que já existem no banco
  const ids = transacoes.map((t) => t.transacao_id);

  const existentes = ids.length
    ? await prisma.transacao.findMany({
        where: {
          id: {
            in: ids,
          },
        },
        select: {
          id: true,
        },
      })
    : [];

  const idsExistentes = new Set(
    existentes.map((t) => t.id),
  );

  const novasTransacoes = transacoes.filter(
    (t) => !idsExistentes.has(t.transacao_id),
  );

  console.log(`\nJá existentes no banco: ${existentes.length}`);
  console.log(`Novas transações: ${novasTransacoes.length}`);

  if (!novasTransacoes.length) {
    console.log("\nNenhuma transação nova para inserir.");
    return;
  }

  // 8. Validar categorias globais
  const categoriaIds = [
    ...new Set(
      novasTransacoes
        .map((t) => t.categoria_id)
        .filter(Boolean),
    ),
  ];

  const categorias = await prisma.categoria.findMany({
    where: {
      id: {
        in: categoriaIds,
      },
      usuarioId: null,
    },
    select: {
      id: true,
    },
  });

  const categoriasValidas = new Set(
    categorias.map((c) => c.id),
  );

  const categoriasInvalidas = categoriaIds.filter(
    (id) => !categoriasValidas.has(id),
  );

  if (categoriasInvalidas.length) {
    throw new Error(
      `Categorias globais não encontradas: ${categoriasInvalidas.join(", ")}`,
    );
  }

  // 9. Montar dados preservando os IDs originais
  const dados = novasTransacoes.map((t) => ({
    id: t.transacao_id,

    tipo: t.tipo,
    valor: t.valor,
    descricao: t.descricao,
    pago: converterBoolean(t.pago),

    dataLancamento: new Date(t.data_lancamento),

    dataPagamento: t.data_pagamento
      ? new Date(t.data_pagamento)
      : null,

    usuarioId: ID_USUARIO_DESTINO,
    contaId,

    categoriaId: t.categoria_id || null,

    // O CSV não possui subcategorias preenchidas.
    subCategoriaId: null,
  }));

  // 10. Inserir em uma transação atômica
  const resultado = await prisma.$transaction(async (tx) => {
    return tx.transacao.createMany({
      data: dados,
      skipDuplicates: true,
    });
  });

  console.log("\n========== RESULTADO ==========");
  console.log(`Encontradas no CSV: ${transacoes.length}`);
  console.log(`Já existentes: ${existentes.length}`);
  console.log(`Inseridas: ${resultado.count}`);
  console.log(
    `Ignoradas: ${transacoes.length - resultado.count}`,
  );
  console.log("Importação concluída!");
}

// ==========================================
// EXECUÇÃO
// ==========================================

main()
  .catch((error) => {
    console.error("\nErro na importação:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
