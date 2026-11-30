import { parse } from "csv-parse";
import * as fs from "fs";
import * as path from "path";
import { prisma } from "../src/database";

interface T {
  persona: string;
  mes: string;
  tipo: "despesa" | "receita";
  categoria_nome: string;
  categoria_id: string;
  valor: number;
}

async function main() {
  const caminhoArquivo = path.resolve(__dirname, "thiago.csv");
  const parser = fs.createReadStream(caminhoArquivo).pipe(
    parse({
      columns: true, // Usa a primeira linha como cabeçalho (chaves do objeto)
      skip_empty_lines: true, // Ignora linhas em branco
      trim: true, // Remove espaços extras no início e fim dos textos
    }),
  );

  const registros: any[] = [];

  for await (const linha of parser) {
    // Trate e formate os dados antes de mandar para o banco (ex: converter string para número)
    const l: T = linha;

    // console.log(l);

    if (l.mes === "43") {
      const dados = await prisma.transacao.create({
        data: {
          tipo: l.tipo,
          descricao: l.categoria_nome,
          categoriaId: l.categoria_id,
          usuarioId: "0d54a1ca-694e-48fc-8ffd-5886e4e96bd2",
          contaId: "27c160c5-b9a0-4d7e-ac04-b47ccd713c81",
          pago: true,
          valor: l.valor,
          dataLancamento: new Date("2025-07-15"),
        },
      });

      console.log(l);
    }
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);

    await prisma.$disconnect();
    process.exit(1);
  });
