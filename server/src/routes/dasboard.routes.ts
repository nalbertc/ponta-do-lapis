import { Router } from "express";
import DasboardController from "../controllers/DasboardController";
import DasboardControllerCopy from "../controllers/DasboardController copy";
import { ensureAuthenticated } from "../middlewares/authentication";

export const dashboardRoutes = Router();

dashboardRoutes.get("/", ensureAuthenticated, DasboardController.index);

// dashboardRoutes.get("/d", ensureAuthenticated, DasboardControllerCopy2.index);

dashboardRoutes.post(
  "/projecoes",
  ensureAuthenticated,
  DasboardControllerCopy.projecoes,
);
