import { addMonths, startOfMonth, subMonths } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { Request, Response } from "express";
import z from "zod";
import { prisma } from "../database";
import { getTransacoesPeriodo } from "../utils/formatar_transacaoes";
import { getResumoObrigacoesUsuario } from "../utils/obrigacoes";
import { getCurrentUser } from "../utils/getUser";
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
      const {
        dataInicio = startOfMonth(new Date()).toISOString(),
        dataFim = startOfMonth(addMonths(new Date(), 1)).toISOString(),
        timeZone = "UTC",
      } = createIntervaloReqQuery.parse(req.query);

      const inicioPeriodo = new Date(dataInicio);
      const fimPeriodo = new Date(dataFim);

      // Calcula os períodos anteriores no fuso do calendário do navegador.
      const inicioPeriodoLocal = toZonedTime(inicioPeriodo, timeZone);
      const periodosAnteriores = Array.from({ length: 3 }, (_, index) => {
        const inicioLocal = startOfMonth(subMonths(inicioPeriodoLocal, index + 1));
        const fimLocal = startOfMonth(subMonths(inicioPeriodoLocal, index));

        return {
          dataInicio: fromZonedTime(inicioLocal, timeZone),
          dataFim: fromZonedTime(fimLocal, timeZone),
        };
      });

      if (!usuario) {
        return res.status(404).json("Usuário não encontrado");
      }

      // Transações do período atual
      const transacoesFormatadas = await getTransacoesPeriodo(
        usuario.id,
        inicioPeriodo,
        fimPeriodo,
      );

      // Busca as transações dos 3 períodos anteriores
      const transacoesPeriodosAnteriores = await Promise.all(
        periodosAnteriores.map(async (periodo) => {
          const transacoes = await getTransacoesPeriodo(
            usuario.id,
            periodo.dataInicio,
            periodo.dataFim,
          );

          return calcularValorTransacoes(transacoes, new Date(), timeZone);
        }),
      );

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
      const balancoPeriodo = calcularValorTransacoes(transacoesFormatadas, new Date(), timeZone);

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

      const relatorios = await prisma.relatorio.create({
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
