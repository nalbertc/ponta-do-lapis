import { Router } from "express";
import AuthController from "../controllers/AuthController";

export const autenticacaoRoutes = Router();

autenticacaoRoutes.post("/login", AuthController.authenticateUser);
