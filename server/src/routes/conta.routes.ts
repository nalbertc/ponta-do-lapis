import { Router } from "express";
import ContaController from "../controllers/ContaController";
import { ensureAuthenticated } from "../middlewares/authentication";

export const contaRoutes = Router();

contaRoutes.get("/", ensureAuthenticated, ContaController.getAllContas);
contaRoutes.get(
  "/usuario",
  ensureAuthenticated,
  ContaController.visualizarContas
);
contaRoutes.get(
  "/conta/:contaId",
  ensureAuthenticated,
  ContaController.visualizarConta
);
contaRoutes.post("/conta", ensureAuthenticated, ContaController.cadastrarConta);
