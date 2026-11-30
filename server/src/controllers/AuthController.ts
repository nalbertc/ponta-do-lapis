import crypto from "crypto";
import { Request, Response } from "express";
import { sign } from "jsonwebtoken";
import { z } from "zod";
import { authConfig } from "../configs/authConfig";
import { prisma } from "../database";
import { comparePassword, encriptPassword } from "../services/auth";
import mailer from "../services/mail";

export default {
  async authenticateUser(req: Request, res: Response) {
    try {
      const userLoginRequestBody = z.object({
        email: z.string(),
        senha: z.string(),
      });

      const { email, senha } = userLoginRequestBody.parse(req.body);

      const userAlreadExists = await prisma.usuario.findUnique({
        where: {
          email,
        },
      });

      // verificar se usuario existe
      if (!userAlreadExists) {
        return res.status(400).json("Email ou senha inválidos");
      }

      if (!userAlreadExists.senha) {
        return res.status(400).json("Email ou senha inválidos");
      }

      // verificar se a senha esta correta
      const verifyPassword = await comparePassword(
        senha,
        userAlreadExists.senha
      );

      if (!verifyPassword) {
        return res.status(400).json("Email ou senha inválidos");
      }

      // gerar token do usuario
      const token = sign({}, authConfig.secret!, {
        subject: userAlreadExists.id,
        expiresIn: authConfig.expiresIn,
      });

      return res.status(201).json({
        user: {
          id: userAlreadExists.id,
          name: userAlreadExists.nome,
          email: userAlreadExists.email,
        },
        token,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async forgotPassword(req: Request, res: Response) {
    try {
      const forgotPassBody = z.object({
        email: z.string(),
      });

      const { email } = forgotPassBody.parse(req.body);

      const verifyEmail = await prisma.usuario.findUnique({
        where: {
          email,
        },
      });

      if (!verifyEmail) {
        return res.status(404).json("Email não encontrado");
      }

      const token = crypto.randomBytes(20).toString("hex");
      const dataExpiracaoToken = new Date();
      dataExpiracaoToken.setHours(dataExpiracaoToken.getHours() + 1);

      const saveToken = await prisma.usuario.update({
        where: {
          id: verifyEmail.id,
        },
        data: {
          tokenRecuperacaoSenha: token,
          dataExpiracaoToken,
        },
      });

      await mailer.emailRecoveryPass(saveToken);

      return res
        .status(200)
        .json(
          "Eviamos um e-mail de recuperação que expira em 60 minutos, verifique também a sua caixa de span."
        );
    } catch (error) {
      console.error(error);
      return res.status(500).json("Erro interno no servidor");
    }
  },

  async resetPassword(req: Request, res: Response) {
    try {
      const redefinePassBody = z.object({
        email: z.string(),
        password: z.string(),
      });

      const tokenValidationParams = z.object({
        token: z.string(),
      });

      const { email, password } = redefinePassBody.parse(req.body);
      const { token } = tokenValidationParams.parse(req.params);

      const verifyEmail = await prisma.usuario.findUnique({
        where: {
          email,
        },
      });

      if (!verifyEmail) {
        return res.status(404).json("E-mail inválido");
      }

      if (password.length < 8 || password.trim().length !== password.length) {
        return res.status(400).json("Senha inválida");
      }

      if (token !== verifyEmail.tokenRecuperacaoSenha) {
        return res.status(401).json("Token de recuperação inválido");
      }

      const now = new Date();

      if (now > verifyEmail.dataExpiracaoToken!) {
        return res
          .status(401)
          .json(
            "Periodo de recuperação expirado, peça para recuperar novamente"
          );
      }

      const encriptedPass = await encriptPassword(password);

      await prisma.usuario.update({
        where: {
          id: verifyEmail.id,
        },
        data: {
          senha: encriptedPass,
          tokenRecuperacaoSenha: null,
          dataExpiracaoToken: null,
        },
      });
      return res.status(200).json("Senha atualizada com sucesso");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};
