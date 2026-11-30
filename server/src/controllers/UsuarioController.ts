import {
  ComprometimentoRenda,
  DinamicaRecebimento,
  EstiloPagamento,
  PrevisibilidadeGastosMaiores,
  SensibilidadeOrcamento,
  Sexo,
} from "@prisma/client";
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import { encriptPassword } from "../services/auth";
import { calcularFinanceScore } from "../utils/calcular_perfil_finaceiro";
import { getCurrentUser } from "../utils/getUser";

export default {
  async getAllUsers(req: Request, res: Response) {
    try {
      const usuarios = await prisma.usuario.findMany({
        include: {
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
      const createPerfilFinanceiroUsuario = z.object({
        dinamicaRecebimento: z.nativeEnum(DinamicaRecebimento),
        estiloPagamento: z.nativeEnum(EstiloPagamento),
        previsibilidadeGastosMaiores: z.nativeEnum(
          PrevisibilidadeGastosMaiores,
        ),
        sensibilidadeOrcamento: z.nativeEnum(SensibilidadeOrcamento),
        comprometimentoRenda: z.nativeEnum(ComprometimentoRenda),
      });

      const createUserRequestBody = z.object({
        nome: z.string(),
        email: z.string(),
        sexo: z.enum(Object.values(Sexo) as [Sexo, ...Sexo[]]).optional(),
        senha: z.string(),
        questionario: createPerfilFinanceiroUsuario.optional(),
      });

      const { nome, email, sexo, senha, questionario } =
        createUserRequestBody.parse(req.body);

      const verifyEmail = await prisma.usuario.findUnique({
        where: {
          email,
        },
      });

      if (verifyEmail) {
        return res.status(400).json("Email já cadastrado");
      }

      const senhaEncriptada = await encriptPassword(senha);

      const user = await prisma.usuario.create({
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

      if (questionario) {
        const resultado = calcularFinanceScore({
          dinamicaRecebimento: questionario.dinamicaRecebimento,
          estiloPagamento: questionario.estiloPagamento,
          previsibilidadeGastosMaiores:
            questionario.previsibilidadeGastosMaiores,
          sensibilidadeOrcamento: questionario.sensibilidadeOrcamento,
          comprometimentoRenda: questionario.comprometimentoRenda,
        });

        await prisma.perfilFinanceiro.create({
          data: {
            usuarioId: user.id,
            dinamicaRecebimento: questionario.dinamicaRecebimento,
            estiloPagamento: questionario.estiloPagamento,
            previsibilidadeGastosMaiores:
              questionario.previsibilidadeGastosMaiores,
            sensibilidadeOrcamento: questionario.sensibilidadeOrcamento,
            comprometimentoRenda: questionario.comprometimentoRenda,
            pontuacao: resultado.pontuacaoTotal,
            classificacao: resultado.perfil,
            preenchidoNoOnboarding: true,
          },
        });
      }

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
        include: {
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
