import { Router } from "express";
import UtilController from "../controllers/UtilController";

export const utilRoutes = Router();

utilRoutes.get("/danfe", UtilController.recuperarInfoDanfe);
utilRoutes.get("/danf", UtilController.recuperaDanfe);
