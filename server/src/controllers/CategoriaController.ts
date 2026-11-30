import { TipoTransacao } from "@prisma/client";
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import { getCurrentUser } from "../utils/getUser";

export default {
  async getAllCategorias(req: Request, res: Response) {
    try {
      const categorias = await prisma.categoria.findMany({
        include: {
          subcategorias: true,
        },
      });
      return res.status(200).json(categorias);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarCategoriasUsuario(req: Request, res: Response) {
    try {
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }
      const categorias = await prisma.categoria.findMany({
        where: {
          OR: [{ usuarioId: user.id }, { usuarioId: null }],
        },
        include: {
          subcategorias: {
            where: {
              usuarioId: user.id,
            },
          },
          // Transacao: true,
        },
      });
      return res.status(200).json(categorias);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarCategoria(req: Request, res: Response) {
    try {
      const getCategoriaRequestParams = z.object({
        categoriaId: z.string(),
      });

      const { categoriaId } = getCategoriaRequestParams.parse(req.params);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const categoria = await prisma.categoria.findUnique({
        where: {
          id: categoriaId,
        },
        include: {
          subcategorias: {
            where: {
              usuarioId: user.id,
            },
          },
          Usuario: true,
          Transacao: true,
        },
      });

      if (!categoria) {
        return res.status(404).json("Categoria não encontrado");
      }

      return res.status(200).json(categoria);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async criarCategoria(req: Request, res: Response) {
    try {
      const createCategoriaRequestBody = z.object({
        nome: z.string(),
        tipo: z.nativeEnum(TipoTransacao),
        descricao: z.string().optional(),
        icone: z.string(),
        cor: z.string(),
      });

      const { tipo, nome, descricao, icone, cor } =
        createCategoriaRequestBody.parse(req.body);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const novaCategoria = await prisma.categoria.create({
        data: {
          tipo,
          nome,
          descricao,
          icone,
          cor,
          usuarioId: user.id,
        },
      });

      return res.status(200).json("Categoria criada com sucesso");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};
