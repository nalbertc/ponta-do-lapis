import { Router } from "express";
import InsghtController from "../controllers/InsghtController";
import { ensureAuthenticated } from "../middlewares/authentication";

export const insightRoutes = Router();

insightRoutes.get("/", ensureAuthenticated, InsghtController.index);
