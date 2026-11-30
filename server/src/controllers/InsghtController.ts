import { Request, Response } from "express";
import { prisma } from "../database";
import { getCurrentUser } from "../utils/getUser";

export default {
  async index(req: Request, res: Response) {
    try {
      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const insights = await prisma.insight.findMany({
        where: {
          usuarioId: user.id,
        },
      });

      return res.status(200).json(insights);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async create(req: Request, res: Response) {},

  async update(req: Request, res: Response) {},

  async delete(req: Request, res: Response) {},
};
