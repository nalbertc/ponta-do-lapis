import { Router } from "express";
import UsuarioController from "../controllers/UsuarioController";
import { ensureAuthenticated } from "../middlewares/authentication";

export const usuarioRoutes = Router();

usuarioRoutes.get("/", ensureAuthenticated, UsuarioController.getAllUsers);

usuarioRoutes.post("/", UsuarioController.criarCadastro);
usuarioRoutes.get(
  "/usuario",
  ensureAuthenticated,
  UsuarioController.visualizarUsuario
);
