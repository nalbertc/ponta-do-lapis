import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import { getCurrentUser } from "../utils/getUser";

export default {
  async getAllmetas(req: Request, res: Response) {
    try {
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const metas = await prisma.meta.findMany({
        where: {
          usuarioId: user.id,
        },
      });

      return res.status(200).json(metas);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarMetasUsuario(req: Request, res: Response) {
    try {
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const metas = await prisma.meta.findMany({
        where: {
          usuarioId: user.id,
        },
      });

      return res.status(200).json(metas);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarMeta(req: Request, res: Response) {
    try {
      const { metaId } = z.object({ metaId: z.string() }).parse(req.params);
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const meta = await prisma.meta.findFirst({
        where: {
          id: metaId,
          usuarioId: user.id,
        },
      });

      if (!meta) {
        return res.status(404).json("Meta não encontrada");
      }

      return res.status(200).json(meta);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async criarMeta(req: Request, res: Response) {
    try {
      const createMetaRequestBody = z.object({
        objetivo: z.number(),
        descricao: z.string(),
        dataConclusao: z.coerce.date(),
      });

      const { descricao, objetivo, dataConclusao } =
        createMetaRequestBody.parse(req.body);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const contaParaMeta = await prisma.conta.create({
        data: {
          ehVisivel: false,
          nome: "",
          valor: 0,
          usuarioId: user.id,
        },
      });

      await prisma.meta.create({
        data: {
          dataConclusao,
          descricao,
          objetivo,
          usuarioId: user.id,
          contaId: contaParaMeta.id,
        },
      });

      return res.status(200).json("Meta criada com sucesso");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};
