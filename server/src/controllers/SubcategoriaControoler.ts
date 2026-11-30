import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import { getCurrentUser } from "../utils/getUser";

export default {
  async getAllSubCategorias(req: Request, res: Response) {
    try {
      const subCategorias = await prisma.subCategoria.findMany({
        include: {
          Categoria: true,
        },
      });
      return res.status(200).json(subCategorias);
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

      const subCategorias = await prisma.subCategoria.findMany({
        where: {
          usuarioId: user.id,
        },
        include: {
          Categoria: true,
        },
      });

      return res.status(200).json(subCategorias);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarSubcategoria(req: Request, res: Response) {
    try {
      const getSubcategoriaRequestParams = z.object({
        subcategoriaId: z.string(),
      });

      const { subcategoriaId } = getSubcategoriaRequestParams.parse(req.params);

      const subCategorias = await prisma.subCategoria.findUnique({
        where: {
          id: subcategoriaId,
        },
        include: {
          Categoria: true,
          Transacao: true,
          Usuario: true,
        },
      });

      if (!subCategorias) {
        return res.status(404).json("Subcategoria não encontrada");
      }
      return res.status(200).json(subCategorias);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async criarSubcategoria(req: Request, res: Response) {
    try {
      const createSubcategoriaRequestBody = z.object({
        nome: z.string(),
        descricao: z.string().optional(),
        icone: z.string(),
      });

      const createSubcategoriaRequestParams = z.object({
        categoriaId: z.string(),
      });

      const { nome, descricao, icone } = createSubcategoriaRequestBody.parse(
        req.body
      );

      const { categoriaId } = createSubcategoriaRequestParams.parse(req.params);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const categoria = await prisma.categoria.findUnique({
        where: {
          id: categoriaId,
        },
      });

      if (!categoria) {
        return res.status(404).json("Categoria não encontrada");
      }

      const novaSubcategoria = await prisma.subCategoria.create({
        data: {
          nome,
          descricao,
          icone,
          usuarioId: user.id,
          categoriaId: categoria.id,
        },
      });

      return res.status(200).json("Subcategoria criada com sucesso");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};
