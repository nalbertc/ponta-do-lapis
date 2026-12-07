import { addMonths, startOfMonth, subMonths } from "date-fns";
import { Request, Response } from "express";
import z from "zod";
import { prisma } from "../database";
import { getTransacoesPeriodo } from "../utils/formatar_transacaoes";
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
    });

    try {
      const usuario = await getCurrentUser(req);
      const {
        dataInicio = startOfMonth(new Date()).toISOString(),
        dataFim = startOfMonth(addMonths(new Date(), 1)).toISOString(),
      } = createIntervaloReqQuery.parse(req.query);

      const inicioPeriodo = new Date(dataInicio);
      const fimPeriodo = new Date(dataFim);

      // Busca os 3 meses anteriores
      const periodosAnteriores = Array.from({ length: 3 }, (_, index) => {
        const mes = subMonths(inicioPeriodo, index + 1);

        return {
          dataInicio: startOfMonth(mes),
          dataFim: startOfMonth(addMonths(mes, 1)),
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

          return calcularValorTransacoes(transacoes);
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
      const balancoPeriodo = calcularValorTransacoes(transacoesFormatadas);

      const avanco = await processTransactions(
        transacoesFormatadas,
        usuario.id,
      );

      const dadosCategorias = agruparPorCategoria(
        transacoesFormatadas,
        categorias,
      );

      const patrimonio = calcularBalanco(contas);

      return res.status(200).json({
        avanco,
        balancoPeriodo,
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
