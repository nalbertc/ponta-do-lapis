import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import { getCurrentUser } from "../utils/getUser";

export default {
  async getAllContas(req: Request, res: Response) {
    try {
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const contas = await prisma.conta.findMany({
        where: { usuarioId: user.id },
        orderBy: { dataCriacao: "asc" },
        include: {
          Transacoes: true,
        },
      });
      return res.status(200).json(contas);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarContas(req: Request, res: Response) {
    try {
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const contas = await prisma.conta.findMany({
        where: {
          usuarioId: user.id,
        },
        orderBy: {
          dataCriacao: "asc",
        },
        include: {
          Transacoes: true,
        },
      });

      return res.status(200).json(contas);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarConta(req: Request, res: Response) {
    try {
      const getContaRequestParams = z.object({
        contaId: z.string(),
      });

      const { contaId } = getContaRequestParams.parse(req.params);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const conta = await prisma.conta.findFirst({
        where: {
          id: contaId,
          usuarioId: user.id,
        },
        include: {
          Transacoes: true,
        },
      });

      if (!conta) {
        return res.status(404).json("Conta não encontrada");
      }

      return res.status(200).json(conta);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async cadastrarConta(req: Request, res: Response) {
    try {
      const createContaRequestBody = z.object({
        nome: z.string(),
        descricao: z.string().optional(),
        limiteGasto: z.number().optional(),
        cor: z.string(),
        valor: z.number(),
        icone: z.string(),
        ehVisivel: z.boolean(),

        ehCartao: z.boolean(),
        diaFechaFatura: z.number().optional(),
        diaPagamentoCartao: z.number().optional(),
      });

      const {
        nome,
        descricao,
        limiteGasto,
        valor,
        ehCartao,
        ehVisivel,
        icone,
        cor,
        diaFechaFatura,
        diaPagamentoCartao,
      } = createContaRequestBody.parse(req.body);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      await prisma.conta.create({
        data: {
          nome,
          descricao,
          ehVisivel,
          valor,
          cor,
          icone,
          limiteGasto,
          usuarioId: user.id,
          ehCartao,
          diaFechaFatura,
          diaPagamentoCartao,
        },
      });

      return res.status(201).json("Conta cadastrada com sucesso");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};
