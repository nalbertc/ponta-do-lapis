import { Router } from "express";
import TransacaoController from "../controllers/TransacaoController";
import { ensureAuthenticated } from "../middlewares/authentication";

export const transacaoRoutes = Router();

transacaoRoutes.get(
  "/",
  ensureAuthenticated,
  TransacaoController.getAllTransactions
);
transacaoRoutes.get(
  "/usuario",
  ensureAuthenticated,
  TransacaoController.visualizarTransacoesUsuario
);

transacaoRoutes.get(
  "/transacao/:transacaoId",
  ensureAuthenticated,
  TransacaoController.visualizarTransacao
);

transacaoRoutes.post(
  "/:contaId/:categoriaId",
  ensureAuthenticated,
  TransacaoController.cadastrarTransacao
);

transacaoRoutes.post(
  "/transferencia/:contaId/:contaDestinoId",
  ensureAuthenticated,
  TransacaoController.cadastrarTransferencia
);

transacaoRoutes.post(
  "/:contaId/:categoriaId/:subcategoriaId",
  ensureAuthenticated,
  TransacaoController.cadastrarTransacao
);

transacaoRoutes.put(
  "/transacao/:transacaoId",
  ensureAuthenticated,
  TransacaoController.atualizarTransacao
);

transacaoRoutes.delete(
  "/transacao/:transacaoId",
  ensureAuthenticated,
  TransacaoController.deletarTransacao
);

transacaoRoutes.get(
  "/formatadas",
  ensureAuthenticated,
  TransacaoController.transacoesFormatadas
);
