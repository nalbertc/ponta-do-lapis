import { addMonths, differenceInCalendarMonths, startOfMonth, subMonths } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { Request, Response } from "express";
import z from "zod";
import { prisma } from "../database";
import { getTransacoesPeriodo } from "../utils/formatar_transacaoes";
import { getResumoObrigacoesUsuario } from "../utils/obrigacoes";
import { getCurrentUser } from "../utils/getUser";
import { criarPayloadRelatorioAnalitico } from "../utils/relatorioAnalitico";
import { solicitarRelatorioAnalitico, RelatorioAnaliticoServiceError } from "../services/relatorioAnalitico";
import {
  agruparPorCategoria,
  calcularBalanco,
  calcularValorTransacoes,
  processTransactions,
} from "./DasboardController";

export default {
  async index(req: Request, res: Response) {
    const createIntervaloReqQuery = z.object({
      dataInicio: z.string().datetime({ offset: true }).optional(),
      dataFim: z.string().datetime({ offset: true }).optional(),
      timeZone: z.string().refine((value) => {
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, "Fuso horário inválido").optional(),
    });

    try {
      const usuario = await getCurrentUser(req);
      if (!usuario) {
        return res.status(404).json("Usuário não encontrado");
      }

      const {
        dataInicio = startOfMonth(new Date()).toISOString(),
        dataFim = startOfMonth(addMonths(new Date(), 1)).toISOString(),
        timeZone = "UTC",
      } = createIntervaloReqQuery.parse(req.query);

      const inicioPeriodo = new Date(dataInicio);
      const fimPeriodo = new Date(dataFim);
      const referencia = new Date();

      // Os três períodos anteriores continuam alinhados ao calendário local.
      const inicioPeriodoLocal = toZonedTime(inicioPeriodo, timeZone);
      const periodosAnteriores = Array.from({ length: 3 }, (_, index) => {
        const inicioLocal = startOfMonth(subMonths(inicioPeriodoLocal, index + 1));
        const fimLocal = startOfMonth(subMonths(inicioPeriodoLocal, index));

        return {
          dataInicio: fromZonedTime(inicioLocal, timeZone),
          dataFim: fromZonedTime(fimLocal, timeZone),
        };
      });

      // A janela contínua atende somente aos cálculos do relatório tradicional.
      // Serviços analíticos sob demanda não são acionados por esta requisição.
      const inicioJanela = periodosAnteriores[2].dataInicio;
      const transacoesJanela = await getTransacoesPeriodo(
        usuario.id,
        inicioJanela,
        fimPeriodo,
        undefined,
        timeZone,
      );

      const filtrarIntervalo = (inicio: Date, fim: Date) =>
        transacoesJanela.filter(
          (transacao) =>
            transacao.dataLancamento >= inicio &&
            transacao.dataLancamento < fim,
        );

      const transacoesFormatadas = filtrarIntervalo(inicioPeriodo, fimPeriodo);

      const transacoesPeriodosAnteriores = periodosAnteriores.map((periodo) => {
        const transacoes = filtrarIntervalo(periodo.dataInicio, periodo.dataFim);
        return calcularValorTransacoes(transacoes, referencia, timeZone);
      });

      const contas = await prisma.conta.findMany({
        where: {
          usuarioId: usuario.id,
        },
      });

      const categorias = await prisma.categoria.findMany({
        where: {
          OR: [{ usuarioId: usuario.id }, { usuarioId: null }],
        },
      });

      // Balanço do período atual
      const balancoPeriodo = calcularValorTransacoes(
        transacoesFormatadas,
        referencia,
        timeZone,
      );

      const avanco = await processTransactions(
        transacoesFormatadas,
        usuario.id,
        timeZone,
        referencia,
      );

      const dadosCategorias = agruparPorCategoria(
        transacoesFormatadas,
        categorias,
        referencia,
        timeZone,
      );

      const patrimonio = calcularBalanco(contas);
      const obrigacoes = await getResumoObrigacoesUsuario(
        usuario.id,
        timeZone,
      );

      return res.status(200).json({
        avanco,
        balancoPeriodo,
        obrigacoes,
        periodosAnteriores,
        transacoesPeriodosAnteriores,
        patrimonio,
        categorias: dadosCategorias,
        transacoes: transacoesFormatadas,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async create(req: Request, res: Response) {
    try {
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      await prisma.relatorio.create({
        data: {
          usuarioId: user.id,
          descricao: "Teste",
          titulo: "Teste",
        },
      });

      return res.status(200).json();
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async analitico(req: Request, res: Response) {
    const createIntervaloReqQuery = z.object({
      dataInicio: z.string().datetime({ offset: true }),
      dataFim: z.string().datetime({ offset: true }),
      modalidade: z.enum(["semanal", "mensal", "semestral", "personalizado"]).default("personalizado"),
      timeZone: z.string().refine((value) => {
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, "Fuso horário inválido"),
    });

    try {
      const usuario = await getCurrentUser(req);
      if (!usuario) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      const { dataInicio, dataFim, timeZone, modalidade } =
        createIntervaloReqQuery.parse(req.query);
      const inicioPeriodo = new Date(dataInicio);
      const fimPeriodo = new Date(dataFim);

      if (inicioPeriodo >= fimPeriodo) {
        return res.status(400).json({ message: "Intervalo de análise inválido." });
      }

      const referencia = new Date();
      if (inicioPeriodo > referencia) {
        return res.status(400).json({ message: "O período de análise não pode começar no futuro." });
      }

      const inicioLocal = toZonedTime(inicioPeriodo, timeZone);
      const fimLocal = toZonedTime(fimPeriodo, timeZone);
      const periodoAlinhadoAMeses =
        inicioLocal.getDate() === 1 &&
        inicioLocal.getHours() === 0 &&
        inicioLocal.getMinutes() === 0 &&
        inicioLocal.getSeconds() === 0 &&
        inicioLocal.getMilliseconds() === 0 &&
        fimLocal.getDate() === 1 &&
        fimLocal.getHours() === 0 &&
        fimLocal.getMinutes() === 0 &&
        fimLocal.getSeconds() === 0 &&
        fimLocal.getMilliseconds() === 0;

      let inicioComparacao: Date;
      if (periodoAlinhadoAMeses) {
        const quantidadeMeses = differenceInCalendarMonths(fimLocal, inicioLocal);
        inicioComparacao = fromZonedTime(
          startOfMonth(subMonths(inicioLocal, quantidadeMeses)),
          timeZone,
        );
      } else {
        inicioComparacao = new Date(
          inicioPeriodo.getTime() - (fimPeriodo.getTime() - inicioPeriodo.getTime()),
        );
      }

      const inicioEvolucao = fromZonedTime(
        startOfMonth(subMonths(inicioLocal, 3)),
        timeZone,
      );
      const inicioJanela =
        inicioComparacao < inicioEvolucao ? inicioComparacao : inicioEvolucao;
      const periodoCompleto = fimPeriodo <= referencia;
      const tipoAnalise = periodoCompleto ? "retrospectiva" : "acompanhamento";
      const duracaoDias = (fimPeriodo.getTime() - inicioPeriodo.getTime()) / 86_400_000;
      const granularidade = modalidade === "semanal"
        ? "diaria"
        : modalidade === "mensal"
          ? "semanal"
          : modalidade === "semestral"
            ? "mensal"
            : duracaoDias <= 31 ? "diaria" : duracaoDias <= 180 ? "semanal" : "mensal";

      const transacoes = await getTransacoesPeriodo(
        usuario.id,
        inicioJanela,
        fimPeriodo,
        undefined,
        timeZone,
      );

      const payload = criarPayloadRelatorioAnalitico({
        transacoes,
        periodoSolicitado: {
          inicio: inicioPeriodo,
          fimExclusivo: fimPeriodo,
        },
        janelaAnalise: {
          inicio: inicioJanela,
          fimExclusivo: fimPeriodo,
        },
        timeZone,
        referencia,
        modalidade,
        tipoAnalise,
        periodoCompleto,
        granularidade,
      });

      const resultado = await solicitarRelatorioAnalitico(payload);
      return res.status(200).json(resultado);
    } catch (error) {
      if (error instanceof RelatorioAnaliticoServiceError) {
        return res.status(error.statusCode).json({ message: error.message });
      }

      if (error instanceof z.ZodError || error instanceof RangeError) {
        return res.status(400).json({ message: "Parâmetros do período inválidos." });
      }

      console.error("Erro ao gerar relatório analítico:", error);
      return res.status(500).json({ message: "Não foi possível gerar o relatório analítico." });
    }
  },
};
