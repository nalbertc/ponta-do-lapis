import { Router } from "express";
import MetaController from "../controllers/MetaController";
import { ensureAuthenticated } from "../middlewares/authentication";

export const metasRoutes = Router();

metasRoutes.get("/", ensureAuthenticated, MetaController.getAllmetas);

metasRoutes.get(
  "/usuario",
  ensureAuthenticated,
  MetaController.visualizarMetasUsuario
);
