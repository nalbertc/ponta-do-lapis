import {
  differenceInDays,
  differenceInMonths,
  differenceInWeeks,
  differenceInYears,
} from "date-fns";
import dayjs from "dayjs";
import { Conta, Frequencia, Transacao, TransacaoFiltradas } from "./types";

interface FiltroTransacoesProps {
  transacoes: TransacaoFiltradas[];
  dataInicio?: Date;
  dataFim?: Date;
  tipoTransacao?: "receita" | "despesa";
  categoria?: string;
  conta?: string;
}

export const filtroTransacoes = ({
  transacoes,
  dataInicio,
  dataFim,
  tipoTransacao,
  categoria,
  conta,
}: FiltroTransacoesProps) => {
  let transacoesFiltradas = transacoes;

  if (dataInicio && dataFim) {
    transacoesFiltradas = transacoesFiltradas?.filter(
      (transacao) =>
        new Date(transacao.dataLancamento) >= dataInicio &&
        new Date(transacao.dataLancamento) <= dataFim
    );
  }

  if (tipoTransacao) {
    transacoesFiltradas = transacoesFiltradas?.filter(
      (transacao) => transacao.tipo === tipoTransacao
    );
  }

  if (categoria) {
    transacoesFiltradas = transacoesFiltradas?.filter(
      (transacao) => transacao.categoriaId === categoria
    );
  }

  if (conta) {
    transacoesFiltradas = transacoesFiltradas?.filter(
      (transacao) => transacao.contaId === conta
    );
  }

  return transacoesFiltradas;
};

export function date(date: string) {
  const formater = dayjs(date).locale("pt-br").format("DD/MM/YYYY");
  return formater;
}

export function dateExib(date: string) {
  const formater = dayjs(date).locale("pt-br").format("YYYY-MM-DD");
  return formater;
}

export function getUltimos30Dias() {
  const hoje = new Date();
  const dataUltimos30Dias = new Date();

  dataUltimos30Dias.setDate(hoje.getDate() - 30);
  dataUltimos30Dias.setHours(0, 0, 0, 0); // início do dia

  return dataUltimos30Dias;
}

export function calcularBalanco(contas: Conta[]) {
  const contasVisiveis = contas?.filter((conta) => conta.ehVisivel);

  const totalDisponivelParaVisializacao = contasVisiveis?.reduce(
    (acc, conta) => {
      return acc + Number(conta.valor);
    },
    0
  );

  return totalDisponivelParaVisializacao;
}

// function calcularDespesaRepetida(transacao: Transacao) {
//   const hoje = new Date();
//   const { valor, dataLancamento, repetirAte, repeticao } = transacao;

//   // Se não há repetição, retorna o valor da despesa única
//   if (!repeticao) {
//     return Number(valor);
//   }

//   // Calculando o número de repetições com base no tipo de repetição
//   let numeroDeRepeticoes = 0;
//   const dataFinal = repetirAte && repetirAte < hoje ? repetirAte : hoje;

//   switch (repeticao) {
//     case "DIARIA":
//       numeroDeRepeticoes =
//         differenceInDays(dataFinal, new Date(dataLancamento)) + 1;
//       break;
//     case "SEMANAL":
//       numeroDeRepeticoes =
//         differenceInWeeks(dataFinal, new Date(dataLancamento)) + 1;
//       break;
//     case "QUINZENAL":
//       numeroDeRepeticoes =
//         Math.floor(differenceInDays(dataFinal, new Date(dataLancamento)) / 14) +
//         1;
//       break;
//     case "MENSAL":
//       numeroDeRepeticoes =
//         differenceInMonths(dataFinal, new Date(dataLancamento)) + 1;
//       break;
//     case "BIMESTRAL":
//       numeroDeRepeticoes =
//         Math.floor(
//           differenceInMonths(dataFinal, new Date(dataLancamento)) / 2
//         ) + 1;
//       break;
//     case "TRIMESTRAL":
//       numeroDeRepeticoes =
//         Math.floor(
//           differenceInMonths(dataFinal, new Date(dataLancamento)) / 3
//         ) + 1;
//       break;
//     case "SEMESTRAL":
//       numeroDeRepeticoes =
//         Math.floor(
//           differenceInMonths(dataFinal, new Date(dataLancamento)) / 6
//         ) + 1;
//       break;
//     case "ANUAL":
//       numeroDeRepeticoes =
//         differenceInYears(dataFinal, new Date(dataLancamento)) + 1;
//       break;
//   }

//   // Calcula o valor total acumulado da despesa
//   const valorTotalAcumulado = Number(valor) * numeroDeRepeticoes;

//   return valorTotalAcumulado;
// }

// // Função principal para calcular o total de despesas
// export function calcularReceitas(transacoes: Transacao[]) {
//   // Filtra as transações que são do tipo despesa e são de contas visíveis
//   const transacoesDespesas = transacoes?.filter(
//     (transacao) => transacao.Conta?.ehVisivel && transacao.tipo === "receita"
//   );

//   // Calcula o total de despesas, considerando repetições
//   const despesasTotais = transacoesDespesas?.reduce((acc, transacao) => {
//     // Calcula o valor da despesa (repetida ou não)
//     const valorDespesa = calcularDespesaRepetida(transacao);

//     // Soma ao acumulador
//     return acc + valorDespesa;
//   }, 0);

//   return despesasTotais;
// }

// ---------------------------------------------------------

// Função principal para calcular o total de despesas
export function calcularDespesas(transacoes: Transacao[]) {
  // Filtra as transações que são do tipo despesa e são de contas visíveis
  const transacoesDespesas = transacoes?.filter(
    (transacao) => transacao.Conta?.ehVisivel && transacao.tipo === "despesa"
  );

  // Calcula o total de despesas, considerando agendamentos
  const despesasTotais = transacoesDespesas?.reduce((acc, transacao) => {
    // Calcula o valor total da despesa, considerando os agendamentos
    const valorDespesa = calcularDespesaComAgendamentos(transacao);

    // Soma ao acumulador
    return acc + valorDespesa;
  }, 0);

  return despesasTotais;
}

// Função auxiliar para calcular o valor total da despesa, considerando agendamentos
function calcularDespesaComAgendamentos(transacao: Transacao) {
  const hoje = new Date();
  let valorTotal = 0;

  // Itera sobre os agendamentos da transação
  transacao.Agendamentos?.forEach((agendamento) => {
    const { pago, frequencia, proximaExecucao, repetirAte, ativa } =
      agendamento;

    // Ignorar agendamentos que já foram pagos ou que não estão ativos
    if (!ativa || pago) return;

    // Determina a data final para o cálculo
    const dataFinal = repetirAte && repetirAte < hoje ? repetirAte : hoje;

    // Calcula o número de repetições desde a data de lançamento até a próxima execução
    const numeroDeRepeticoes = calcularNumeroDeRepeticoes(
      new Date(proximaExecucao),
      dataFinal,
      frequencia as Frequencia
    );

    // Acumula o valor da despesa com base no número de repetições
    valorTotal += Number(transacao.valor) * numeroDeRepeticoes;
  });

  return valorTotal;
}

// Função auxiliar para calcular o número de repetições baseado na frequência e na data
function calcularNumeroDeRepeticoes(
  inicio: Date,
  fim: Date,
  frequencia: Frequencia
) {
  let numeroDeRepeticoes = 0;

  switch (frequencia) {
    case "DIARIA":
      numeroDeRepeticoes = differenceInDays(fim, inicio) + 1;
      break;
    case "SEMANAL":
      numeroDeRepeticoes = differenceInWeeks(fim, inicio) + 1;
      break;
    case "QUINZENAL":
      numeroDeRepeticoes = Math.floor(differenceInDays(fim, inicio) / 14) + 1;
      break;
    case "MENSAL":
      numeroDeRepeticoes = differenceInMonths(fim, inicio) + 1;
      break;
    case "BIMESTRAL":
      numeroDeRepeticoes = Math.floor(differenceInMonths(fim, inicio) / 2) + 1;
      break;
    case "TRIMESTRAL":
      numeroDeRepeticoes = Math.floor(differenceInMonths(fim, inicio) / 3) + 1;
      break;
    case "SEMESTRAL":
      numeroDeRepeticoes = Math.floor(differenceInMonths(fim, inicio) / 6) + 1;
      break;
    case "ANUAL":
      numeroDeRepeticoes = differenceInYears(fim, inicio) + 1;
      break;
  }

  return numeroDeRepeticoes;
}
