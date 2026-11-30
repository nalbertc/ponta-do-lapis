import { Repeticao } from "@prisma/client";
import { endOfMonth, endOfWeek, startOfMonth, startOfWeek } from "date-fns";

// export async function gerarMaiorDespesaFormatada(
//   transacoes: TransacaoView[],
//   usuarioId: string,
//   periodo: Repeticao
// ) {
//   const transacoesFiltradas = transacoes.filter((t) => t.tipo === "despesa");
//   const { inicio, fim } = getInicioFimPEriodo(periodo);

//   if (transacoesFiltradas.length === 0) return;

//   const maior = transacoesFiltradas.reduce((a, b) =>
//     Number(a.valor) > Number(b.valor) ? a : b
//   );

//   const jaExiste = await prisma.insight.findFirst({
//     where: {
//       usuarioId,
//       titulo: `Maior despesa ${getTextoPeriodo(periodo)}`,
//       periodo: periodo,
//       dataCriacao: {
//         gte: inicio, // ou outro início do período
//         lt: fim,
//       },
//     },
//   });

//   await prisma.insight.create({
//     data: {
//       usuarioId,
//       periodo,
//       tipo: "INFO",
//       titulo: `Maior despesa ${getTextoPeriodo(periodo)}`,
//       descricao: `Sua maior despesa ${getTextoPeriodo(
//         periodo
//       )} foi de R$ ${Number(maior.valor).toFixed(2)} na categoria ${
//         maior.Categoria?.nome || "sem categoria"
//       }.`,
//       dataExpiracao: addDays(new Date(), 14), // define conforme fim do período
//     },
//   });
// }

const textoPeriodo: Record<Repeticao, string> = {
  DIARIA: "do dia",
  SEMANAL: "da semana",
  QUINZENAL: "da quinzena",
  MENSAL: "do mês",
  BIMESTRAL: "do bimestre",
  TRIMESTRAL: "do trimestre",
  SEMESTRAL: "do semestre",
  ANUAL: "do ano",
};

export function getTextoPeriodo(repeticao: Repeticao): string {
  return textoPeriodo[repeticao];
}

export function getInicioFimPEriodo(periodo: Repeticao) {
  const agora = new Date();

  if (periodo === "SEMANAL") {
    return {
      inicioPeriodo: startOfWeek(agora),
      fimPeriodo: endOfWeek(agora),
    };
  }

  return {
    inicioPeriodo: startOfMonth(agora),
    fimPeriodo: endOfMonth(agora),
  };
}
