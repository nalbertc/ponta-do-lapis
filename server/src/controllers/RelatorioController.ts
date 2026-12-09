import { addMonths, startOfMonth, subMonths } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { Request, Response } from "express";
import z from "zod";
import { prisma } from "../database";
import { getTransacoesPeriodo } from "../utils/formatar_transacaoes";
import { getResumoObrigacoesUsuario } from "../utils/obrigacoes";
import { getCurrentUser } from "../utils/getUser";
import { criarPayloadRelatorioAnalitico } from "../utils/relatorioAnalitico";
import {
  RelatorioAnaliticoServiceError,
  solicitarRelatorioAnalitico,
} from "../services/relatorioAnalitico";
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

      // A janela contínua cobre os três meses anteriores e o período solicitado.
      // Uma única coleta evita repetir consultas e permite reutilizar os mesmos
      // registros no relatório legado e na análise Python.
      const inicioJanela = periodosAnteriores[2].dataInicio;
      const transacoesJanela = await getTransacoesPeriodo(
        usuario.id,
        inicioJanela,
        fimPeriodo,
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
      );

      const dadosCategorias = agruparPorCategoria(
        transacoesFormatadas,
        categorias,
      );

      const patrimonio = calcularBalanco(contas);
      const obrigacoes = await getResumoObrigacoesUsuario(
        usuario.id,
        timeZone,
      );

      const payloadAnalitico = criarPayloadRelatorioAnalitico({
        transacoes: transacoesJanela,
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
      });

      const relatorioAnalitico = await solicitarRelatorioAnalitico(
        payloadAnalitico,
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
        relatorioAnalitico,
      });
    } catch (error) {
      if (error instanceof RelatorioAnaliticoServiceError) {
        return res.status(error.statusCode).json({
          erro: "Falha ao gerar relatório analítico.",
          mensagem: error.message,
        });
      }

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
};
