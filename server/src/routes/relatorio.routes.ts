import { Router } from "express";
import RelatorioController from "../controllers/RelatorioController";
import { ensureAuthenticated } from "../middlewares/authentication";

export const relatorioRoutes = Router();

relatorioRoutes.get("/", ensureAuthenticated, RelatorioController.index);
relatorioRoutes.post("/analitico", ensureAuthenticated, RelatorioController.analitico);
relatorioRoutes.post("/novo", ensureAuthenticated, RelatorioController.create);
