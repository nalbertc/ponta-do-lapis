import { Router } from "express";
import CategoriaController from "../controllers/CategoriaController";
import { ensureAuthenticated } from "../middlewares/authentication";

export const categoriaRoutes = Router();

categoriaRoutes.get("/", ensureAuthenticated, CategoriaController.getAllCategorias);
categoriaRoutes.get(
  "/usuario",
  ensureAuthenticated,
  CategoriaController.visualizarCategoriasUsuario
);
categoriaRoutes.get(
  "/categoria/:categoriaId",
  ensureAuthenticated,
  CategoriaController.visualizarCategoria
);
categoriaRoutes.post(
  "/",
  ensureAuthenticated,
  CategoriaController.criarCategoria
);
