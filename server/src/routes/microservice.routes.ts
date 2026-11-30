import { Router } from "express";
import { ensureAuthenticated } from "../middlewares/authentication";
import preverCategoriaUsuario from "../services/microservice-python/prever-categoria-usuario";

export const microserviceRoutes = Router();

microserviceRoutes.post(
  "/teste",
  ensureAuthenticated,
  preverCategoriaUsuario.preverCategoriaUsuario
);
