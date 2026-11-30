import { Request, Response } from "express";
import { getCurrentUser } from "../../utils/getUser";

import axios from "axios";
import { z } from "zod";

const microserviceApi = axios.create({
  baseURL: process.env.HOST_MICROSERVICE,
  headers: {
    "Content-Type": "application/json",
  },
});

export default {
  async preverCategoriaUsuario(req: Request, res: Response) {
    try {
      const createUserRequestBody = z.object({
        descricao: z.string(),
        tipoTransacao: z.string(),
      });

      const { descricao, tipoTransacao } = createUserRequestBody.parse(
        req.body
      );
      const usuario = await getCurrentUser(req);

      if (!usuario) {
        return res.status(404).json("Usuário não encontrado");
      }

      const { data } = await microserviceApi.post(
        `/prever-categoria/${usuario.id}`,
        {
          descricao,
          tipoTransacao,
        }
      );

      return res.status(200).json(data);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};
