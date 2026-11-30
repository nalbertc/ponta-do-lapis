import {
  Agendamento,
  Categoria,
  Conta,
  Repeticao,
  TipoTransacao,
  Transacao,
} from "@prisma/client";
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  endOfDay,
  isAfter,
  isBefore,
  startOfDay,
} from "date-fns";
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import { getCurrentUser } from "../utils/getUser";

export default {
  async projecoes(req: Request, res: Response) {
    const TransacaoAjustadaSchema = z.object({
      descricao: z.string(),
      tipo: z.nativeEnum(TipoTransacao),
      valor: z.number(),
      categoria: z.string(),
      dataLancamento: z.string(),
    });

    const camposTransacao = TransacaoAjustadaSchema.keyof();

    const CriterioSchema = z.object({
      campo: camposTransacao,
      condicao: z.enum([
        "igual",
        "diferente",
        "maiorQue",
        "menorQue",
        "entre",
        "contém",
      ]),
      valor: z.union([z.string(), z.number(), z.array(z.any())]),
    });

    const analiseRequestBody = z.object({
      criterios: z.array(CriterioSchema),
      status: z.boolean().optional(),
      ajusteDespesa: z.number().optional(),
      ajusteReceita: z.number().optional(),
      inicio: z.coerce.date(),
      fim: z.coerce.date(),
    });

    try {
      const usuario = await getCurrentUser(req);

      const { criterios, ajusteDespesa, ajusteReceita, inicio, status, fim } =
        analiseRequestBody.parse(req.body);
      console.log({ criterios });

      const dataInicio = startOfDay(inicio);
      const dataFim = endOfDay(fim);

      console.log({ dataInicio, dataFim });

      if (!usuario) {
        return res.status(404).json("Usuário não encontrado");
      }

      const contas = await prisma.conta.findMany({
        where: {
          usuarioId: usuario.id,
        },
      });

      const agendamentos = await prisma.transacao.findMany({
        where: {
          usuarioId: usuario.id,
        },
        include: {
          Categoria: true,
          Conta: true,
          Agendamentos: true,
        },
      });

      // -----------------------------------

      const transacoesFuturas = verTransacoesDinamicamente3(
        agendamentos,
        new Date(dataInicio),
        new Date(dataFim)
      );

      const transa = verTransacoesDinamicamente5(
        agendamentos,
        new Date(dataInicio),
        new Date(dataFim)
      );

      const transas = verTransacoesDinamicamente6(
        agendamentos,
        new Date(dataInicio),
        new Date(dataFim)
      );

      const allTransactions = [
        ...(agendamentos || []),
        ...(transacoesFuturas || []),
        ...(transa || []),
        ...(transas || []),
      ];

      const transacoesFiltradas = filtroTransacoes({
        transacoes: allTransactions,
        dataInicio: dataInicio,
        dataFim: dataFim,
      });

      // -----------------------------------

      const saldoInicial = contas
        .filter((conta) => conta.ehVisivel)
        .reduce((total, conta) => total + Number(conta.valor), 0);

      const resultados = calcularProjecaoDinamica({
        saldoInicial,
        status,
        transacoes: transacoesFiltradas,
        periodo: {
          inicio: dataInicio,
          fim: dataFim,
        },
        ajustes: {
          aumentoReceitas: ajusteReceita,
          corteDespesas: ajusteDespesa,
        },
        criterios,
      });

      return res.status(200).json({
        saldoInicial,
        periodo: {
          inicio: dataInicio,
          fim: dataFim,
        },
        ajustes: {
          ajusteDespesa,
          ajusteReceita,
        },
        resultados,
        criterios,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};

function calcularProximaExecucao(frequencia: Repeticao, ultimaExecucao: Date) {
  switch (frequencia) {
    case "DIARIA":
      return addDays(ultimaExecucao, 1);
    case "SEMANAL":
      return addWeeks(ultimaExecucao, 1);
    case "QUINZENAL":
      return addDays(ultimaExecucao, 14);
    case "MENSAL":
      return addMonths(ultimaExecucao, 1);
    case "BIMESTRAL":
      return addMonths(ultimaExecucao, 2);
    case "TRIMESTRAL":
      return addMonths(ultimaExecucao, 3);
    case "SEMESTRAL":
      return addMonths(ultimaExecucao, 6);
    case "ANUAL":
      return addYears(ultimaExecucao, 1);
    default:
      return ultimaExecucao;
  }
}

interface TransacaoView extends Transacao {
  Agendamentos: Agendamento[];
  Conta: Conta;
  Categoria?: Categoria | null;
}

function verTransacoesDinamicamente3(
  transacoes: TransacaoView[] | undefined,
  inicioPeriodo: Date,
  fimPeriodo: Date
) {
  const lancamentosFuturos: TransacaoView[] = [];

  // Verifica se há transações
  if (transacoes && transacoes.length > 0) {
    for (let i = 0; i < transacoes.length; i++) {
      if (transacoes[i].Agendamentos && transacoes[i].Agendamentos.length > 0) {
        for (let j = 0; j < transacoes[i].Agendamentos?.length; j++) {
          let proximaExecucao = new Date(
            transacoes[i].Agendamentos[j].proximaExecucao
          );

          while (
            transacoes[i].Agendamentos[j].ativa &&
            isBefore(proximaExecucao, fimPeriodo) &&
            (transacoes[i].Agendamentos[j].repetirAte === null ||
              isBefore(
                proximaExecucao,
                transacoes[i].Agendamentos[j].repetirAte!
              ))
          ) {
            if (isAfter(proximaExecucao, inicioPeriodo)) {
              if (transacoes[i].Agendamentos[j].pago) {
                const lancamentoPago = {
                  ...transacoes[i],
                  dataLancamento: transacoes[i].Agendamentos[j].proximaExecucao,
                  pago: true,
                  id: transacoes[i].Agendamentos[j].id,
                };
                lancamentosFuturos.push(lancamentoPago);
                break;
              }

              if (
                !transacoes[i].Agendamentos[j].pago ||
                transacoes[i].Agendamentos[j + 1].agendamentoAnteriorId ===
                  transacoes[i].Agendamentos[j].id
              ) {
                break;
              }
            }

            proximaExecucao = calcularProximaExecucao(
              transacoes[i].Agendamentos[j].frequencia as Repeticao,
              proximaExecucao
            );
          }
        }
      }
    }
  }

  return lancamentosFuturos;
}

function verTransacoesDinamicamente5(
  transacoes: TransacaoView[] | undefined,
  inicioPeriodo: Date,
  fimPeriodo: Date
) {
  const lancamentosFuturos: TransacaoView[] = [];

  // Verifica se há transações
  if (transacoes && transacoes.length > 0) {
    // Itera sobre todas as transações
    for (let i = 0; i < transacoes.length; i++) {
      const agendamentos = transacoes[i].Agendamentos;

      if (agendamentos && agendamentos.length > 0) {
        // Encontra o agendamento mais recente
        const agendamentoMaisRecente = agendamentos.reduce(
          (maisRecente, agendamento) => {
            return maisRecente.proximaExecucao > agendamento.proximaExecucao
              ? maisRecente
              : agendamento;
          }
        );

        let proximaExecucao = new Date(agendamentoMaisRecente.proximaExecucao);

        // Continue calculando repetições enquanto a próxima execução estiver dentro do período
        while (
          agendamentoMaisRecente.ativa &&
          isBefore(proximaExecucao, fimPeriodo) &&
          (agendamentoMaisRecente.repetirAte === undefined ||
            isBefore(proximaExecucao, agendamentoMaisRecente.repetirAte!))
        ) {
          if (isAfter(proximaExecucao, inicioPeriodo)) {
            // Verifica se o agendamento foi pago ou não
            if (agendamentoMaisRecente.pago) {
              const lancamentoPago = {
                ...transacoes[i],
                dataLancamento: agendamentoMaisRecente.proximaExecucao,
                pago: true,
                id: agendamentoMaisRecente.id,
              };
              // console.log(lancamentoPago);
              // lancamentosFuturos.push(lancamentoPago);
              break; // Não processa mais futuras execuções para esse agendamento
            } else {
              // Verifica se há agendamentos futuros relacionados
              const agendamentosFuturos = agendamentos.filter(
                (a) => a.agendamentoAnteriorId === agendamentoMaisRecente.id
              );

              if (agendamentosFuturos.length > 0) {
                // Adiciona como lançamento futuro com status pago se houver agendamentos futuros relacionados
                const novoLancamento = {
                  ...transacoes[i],
                  dataLancamento: proximaExecucao,
                  pago: false,
                  id: agendamentoMaisRecente.id,
                };
                // console.log(novoLancamento);
                lancamentosFuturos.push(novoLancamento);
              } else {
                // Se não houver agendamentos futuros, adiciona o lançamento como não pago
                const lancamentoNaoPago2 = {
                  ...transacoes[i],
                  dataLancamento: proximaExecucao,
                  pago: false,
                  id: agendamentoMaisRecente.id,
                };
                lancamentosFuturos.push(lancamentoNaoPago2);
              }
            }
          }

          // Calcula a próxima data de execução com base na frequência
          proximaExecucao = calcularProximaExecucao(
            agendamentoMaisRecente.frequencia as Repeticao,
            proximaExecucao
          );
        }
      }
    }
  }

  return lancamentosFuturos;
}

function verTransacoesDinamicamente6(
  transacoes: TransacaoView[] | undefined,
  inicioPeriodo: Date,
  fimPeriodo: Date
) {
  const lancamentosFuturos: TransacaoView[] = [];

  // Verifica se há transações
  if (transacoes && transacoes.length > 0) {
    for (let i = 0; i < transacoes.length; i++) {
      if (transacoes[i].Agendamentos && transacoes[i].Agendamentos.length > 0) {
        for (let j = 0; j < transacoes[i].Agendamentos.length; j++) {
          const agendamentoAtual = transacoes[i].Agendamentos[j];
          let proximaExecucao = new Date(agendamentoAtual.proximaExecucao);

          const temAgendamentoSubsequente = transacoes[i].Agendamentos.some(
            (agendamento) =>
              agendamento.agendamentoAnteriorId === agendamentoAtual.id
          );

          while (
            agendamentoAtual.ativa &&
            isBefore(proximaExecucao, fimPeriodo) &&
            (agendamentoAtual.repetirAte === null ||
              isBefore(proximaExecucao, agendamentoAtual.repetirAte!))
          ) {
            if (isAfter(proximaExecucao, inicioPeriodo)) {
              if (agendamentoAtual.pago) {
                break; // Sai do loop, pois o agendamento já foi pago
              }

              // Caso o agendamento não tenha sido pago e tenha um subsequente
              if (!agendamentoAtual.pago && temAgendamentoSubsequente) {
                const lancamentoNaoPagoComSubsequente = {
                  ...transacoes[i],
                  dataLancamento: agendamentoAtual.proximaExecucao,
                  pago: false,
                  id: agendamentoAtual.id,
                };
                lancamentosFuturos.push(lancamentoNaoPagoComSubsequente);
                break; // Sai do loop após encontrar o agendamento não pago com subsequente
              }
            }

            proximaExecucao = calcularProximaExecucao(
              agendamentoAtual.frequencia as Repeticao,
              proximaExecucao
            );
          }
        }
      }
    }
  }

  return lancamentosFuturos;
}

// projecao
interface FiltroTransacoesProps {
  transacoes: TransacaoView[];
  dataInicio: Date;
  dataFim: Date;
}

export const filtroTransacoes = ({
  transacoes,
  dataInicio,
  dataFim,
}: FiltroTransacoesProps) => {
  let transacoesFiltradas = transacoes;

  if (dataInicio && dataFim) {
    transacoesFiltradas = transacoesFiltradas?.filter((transacao) => {
      return (
        new Date(transacao.dataLancamento) >= dataInicio &&
        new Date(transacao.dataLancamento) <= dataFim
      );
    });
  }

  return transacoesFiltradas.map((transacao) => ({
    descricao: transacao.descricao,
    tipo: transacao.tipo,
    valor: Number(transacao.valor),
    pago: transacao.pago,
    categoria: transacao.Categoria?.nome,
    dataLancamento: transacao.dataLancamento,
  }));
};

// ------------------------------------------------------------
// analise de ajustes futuros
type TransacaoAjustada = {
  descricao: string;
  tipo: TipoTransacao;
  valor: number;
  pago: boolean;
  categoria?: string;
  dataLancamento: Date;
};

type Criterio = {
  campo: keyof TransacaoAjustada;
  condicao:
    | "igual"
    | "diferente"
    | "maiorQue"
    | "menorQue"
    | "entre"
    | "contém";
  valor: any; // Pode ser string, número, ou array dependendo do critério
};

type Periodo = { inicio: Date; fim: Date };

type Ajustes = { aumentoReceitas?: number; corteDespesas?: number };

type AnaliseDinamica = {
  saldoInicial: number;
  transacoes: TransacaoAjustada[];
  criterios: Criterio[];
  status?: Boolean;
  ajustes: Ajustes;
  periodo?: Periodo;
};

function aplicarCriterios(
  transacoes: TransacaoAjustada[],
  criterios: Criterio[]
): TransacaoAjustada[] {
  const criteriosAgrupados = criterios.reduce(
    (acc, { campo, condicao, valor }) => {
      if (!acc[campo]) {
        acc[campo] = [];
      }
      acc[campo].push({ condicao, valor });
      return acc;
    },
    {} as Record<keyof TransacaoAjustada, { condicao: string; valor: any }[]>
  );

  return transacoes.filter((transacao) =>
    Object.entries(criteriosAgrupados).every(([campo, condicoes]) =>
      condicoes.some(({ condicao, valor }) => {
        switch (condicao) {
          case "igual":
            return transacao[campo as keyof TransacaoAjustada] === valor;
          case "diferente":
            return transacao[campo as keyof TransacaoAjustada] !== valor;
          case "maiorQue":
            return transacao[campo as keyof TransacaoAjustada]! > valor;
          case "menorQue":
            return transacao[campo as keyof TransacaoAjustada]! < valor;
          case "entre":
            return (
              Array.isArray(valor) &&
              transacao[campo as keyof TransacaoAjustada]! >= valor[0] &&
              transacao[campo as keyof TransacaoAjustada]! <= valor[1]
            );
          case "contém":
            return (
              typeof transacao[campo as keyof TransacaoAjustada] === "string" &&
              (transacao[campo as keyof TransacaoAjustada] as string).includes(
                valor
              )
            );
          default:
            return true;
        }
      })
    )
  );
}

function calcularProjecaoDinamica(dados: AnaliseDinamica) {
  const { transacoes, criterios, ajustes, periodo, status } = dados;

  // Aplicar filtro de período, se definido
  const transacoesFiltradas = periodo
    ? transacoes.filter(
        (t) =>
          t.dataLancamento >= periodo.inicio && t.dataLancamento <= periodo.fim
      )
    : transacoes;

  // Aplicar critérios adicionais
  const transacoesFiltradasPorCriterios = aplicarCriterios(
    transacoesFiltradas,
    criterios
  );

  // Calcular receitas e despesas
  let receitasApuradas = transacoesFiltradas
    .filter((t) => t.tipo === "receita" && t.pago)
    .reduce((acc, t) => acc + Number(t.valor), 0);

  let receitasFuturas = transacoesFiltradas
    .filter((t) => t.tipo === "receita" && !t.pago)
    .reduce((acc, t) => acc + Number(t.valor), 0);

  let despesasApuradas = transacoesFiltradas
    .filter((t) => t.tipo === "despesa" && t.pago)
    .reduce((acc, t) => acc + Number(t.valor), 0);

  let despesasFuturas = transacoesFiltradas
    .filter((t) => t.tipo === "despesa" && !t.pago)
    .reduce((acc, t) => acc + Number(t.valor), 0);

  let receitasFiltradasPorCriterios = 0;
  let despesasFiltrdasPorCriterios = 0;

  let saldoProjetado = receitasApuradas - despesasApuradas;

  // Aplicar ajustes
  let receitasApuradasAjustadas = 0;
  let receitasPrevistaAjustadas = 0;

  let despesasaAPuradasAjustadas = 0;
  let despesasPrevistaAjustadas = 0;

  console.log({ status });

  const receitasFiltradasPorCriteriosPagas = transacoesFiltradasPorCriterios
    .filter((t) => t.tipo === "receita" && t.pago)
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const receitasFiltradasPorCriteriosNaoPagas = transacoesFiltradasPorCriterios
    .filter((t) => t.tipo === "receita" && !t.pago)
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const despesasFiltradasPorCriteriosPagas = transacoesFiltradasPorCriterios
    .filter((t) => t.tipo === "despesa" && t.pago)
    .reduce((acc, t) => acc + Number(t.valor), 0);

  const despesasFiltradasPorCriteriosNaoPagas = transacoesFiltradasPorCriterios
    .filter((t) => t.tipo === "despesa" && !t.pago)
    .reduce((acc, t) => acc + Number(t.valor), 0);

  if (status === true) {
    receitasApuradasAjustadas =
      ajustes.aumentoReceitas === 0
        ? receitasFiltradasPorCriteriosPagas
        : receitasFiltradasPorCriteriosPagas *
          (1 + (ajustes.aumentoReceitas || 0) / 100);

    despesasaAPuradasAjustadas =
      ajustes.corteDespesas === 0
        ? despesasFiltradasPorCriteriosPagas
        : despesasFiltradasPorCriteriosPagas *
          (1 + (ajustes.corteDespesas || 0) / 100);

    receitasPrevistaAjustadas = receitasFiltradasPorCriteriosNaoPagas;
    despesasPrevistaAjustadas = despesasFiltradasPorCriteriosNaoPagas;
  } else if (status === false) {
    receitasPrevistaAjustadas =
      ajustes.aumentoReceitas === 0
        ? receitasFiltradasPorCriteriosNaoPagas
        : receitasFiltradasPorCriteriosNaoPagas *
          (1 + (ajustes.aumentoReceitas || 0) / 100);

    despesasPrevistaAjustadas =
      ajustes.corteDespesas === 0
        ? despesasFiltradasPorCriteriosNaoPagas
        : despesasFiltradasPorCriteriosNaoPagas *
          (1 + (ajustes.corteDespesas || 0) / 100);

    receitasApuradasAjustadas = receitasFiltradasPorCriteriosPagas;
    despesasaAPuradasAjustadas = despesasFiltradasPorCriteriosPagas;
  } else {
    // Nenhum filtro por status

    receitasApuradasAjustadas =
      ajustes.aumentoReceitas === 0
        ? receitasApuradas
        : receitasFiltradasPorCriteriosPagas *
          (1 + (ajustes.aumentoReceitas || 0) / 100);

    receitasPrevistaAjustadas =
      ajustes.aumentoReceitas === 0
        ? receitasFuturas
        : receitasFiltradasPorCriteriosNaoPagas *
          (1 + (ajustes.aumentoReceitas || 0) / 100);

    despesasaAPuradasAjustadas =
      ajustes.corteDespesas === 0
        ? despesasFuturas
        : despesasFiltradasPorCriteriosPagas *
          (1 + (ajustes.corteDespesas || 0) / 100);

    despesasPrevistaAjustadas =
      ajustes.corteDespesas === 0
        ? despesasFuturas
        : despesasFiltradasPorCriteriosNaoPagas *
          (1 + (ajustes.corteDespesas || 0) / 100);
  }

  return {
    //---------------------
    receita: receitasApuradas, // receitas
    receitaPrevista: receitasFuturas, //receita prevista

    despesa: despesasApuradas, // despesas
    despesaPrevista: despesasFuturas, // despesa prevista

    saldo: receitasApuradas - despesasApuradas, // saldo
    saldoPrevisto: receitasFuturas - despesasFuturas,

    // ---- ajustados---------------
    receitasApuradasAjustadas, // receita ajustada
    receitasPrevistaAjustadas,
    despesasaAPuradasAjustadas,
    despesasPrevistaAjustadas,
    saldoApuradoAjustado:
      receitasApuradasAjustadas - despesasaAPuradasAjustadas,
    saldoprevistoAjustado:
      receitasPrevistaAjustadas - despesasPrevistaAjustadas,
  };
}
