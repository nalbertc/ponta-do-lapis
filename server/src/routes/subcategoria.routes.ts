import { Router } from "express";
import SubcategoriaControoler from "../controllers/SubcategoriaControoler";
import { ensureAuthenticated } from "../middlewares/authentication";

export const subCategoriaRoutes = Router();

subCategoriaRoutes.get("/", ensureAuthenticated, SubcategoriaControoler.getAllSubCategorias);
subCategoriaRoutes.get(
  "/usuario",
  ensureAuthenticated,
  SubcategoriaControoler.visualizarCategoriasUsuario
);
subCategoriaRoutes.get(
  "/subcategoria/:subcategoriaId",
  ensureAuthenticated,
  SubcategoriaControoler.visualizarSubcategoria
);
subCategoriaRoutes.post(
  "/categoria/:categoriaId",
  ensureAuthenticated,
  SubcategoriaControoler.criarSubcategoria
);
