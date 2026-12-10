import { Sexo } from "@prisma/client";
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import { encriptPassword } from "../services/auth";
import { getCurrentUser } from "../utils/getUser";

export default {
  async getAllUsers(req: Request, res: Response) {
    try {
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const usuarios = await prisma.usuario.findMany({
        where: {
          id: user.id,
        },
        select: {
          id: true,
          nome: true,
          email: true,
          sexo: true,
          nascimento: true,
          descricao: true,
          dataCriacao: true,
          dataAtualizacao: true,
          contas: true,
        },
      });

      return res.status(200).json(usuarios);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async criarCadastro(req: Request, res: Response) {
    try {
      const createUserRequestBody = z.object({
        nome: z.string(),
        email: z.string(),
        sexo: z.enum(Object.values(Sexo) as [Sexo, ...Sexo[]]).optional(),
        senha: z.string(),
      });

      const { nome, email, sexo, senha } = createUserRequestBody.parse(
        req.body,
      );

      const verifyEmail = await prisma.usuario.findUnique({
        where: {
          email,
        },
      });

      if (verifyEmail) {
        return res.status(400).json("Email já cadastrado");
      }

      const senhaEncriptada = await encriptPassword(senha);

      await prisma.usuario.create({
        data: {
          nome,
          email,
          sexo,
          senha: senhaEncriptada,
          contas: {
            create: {
              nome: "Carteira",
              valor: 0,
              cor: "#8B4513",
              icone: "wallet",
              ehVisivel: true,
            },
          },
        },
      });

      return res.status(201).json("Usuário Cadastrado com sucesso!");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarUsuario(req: Request, res: Response) {
    try {
      const getUser = await getCurrentUser(req);

      if (!getUser) {
        return res.status(404).json("Usuário não encontrado");
      }

      const usuario = await prisma.usuario.findUnique({
        where: {
          id: getUser.id,
        },
        select: {
          id: true,
          nome: true,
          email: true,
          sexo: true,
          nascimento: true,
          descricao: true,
          dataCriacao: true,
          dataAtualizacao: true,
          contas: true,
          categorias: true,
          metas: true,
        },
      });

      return res.status(200).json(usuario);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};
