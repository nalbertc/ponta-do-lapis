import { Router } from "express";
import { autenticacaoRoutes } from "./routes/autencacao.routes";
import { categoriaRoutes } from "./routes/categoria.routes";
import { contaRoutes } from "./routes/conta.routes";
import { dashboardRoutes } from "./routes/dasboard.routes";
import { insightRoutes } from "./routes/insight.routes";
import { metasRoutes } from "./routes/meta.routes";
import { microserviceRoutes } from "./routes/microservice.routes";
import { relatorioRoutes } from "./routes/relatorio.routes";
import { subCategoriaRoutes } from "./routes/subcategoria.routes";
import { transacaoRoutes } from "./routes/transacao.routes";
import { usuarioRoutes } from "./routes/usuario.routes";
import { utilRoutes } from "./routes/utils.routes";

export const routes = Router();

routes.get("/", (req, res) => {
  return res.status(200).json("Hello World!");
});

routes.use("/", autenticacaoRoutes);

routes.use("/dashboard", dashboardRoutes);

routes.use("/relatorios", relatorioRoutes);

routes.use("/insight", insightRoutes);

routes.use("/usuarios", usuarioRoutes);

routes.use("/transacoes", transacaoRoutes);

routes.use("/categorias", categoriaRoutes);

routes.use("/subcategorias", subCategoriaRoutes);

routes.use("/contas", contaRoutes);

routes.use("/metas", metasRoutes);

routes.use("/", utilRoutes);

routes.use("/", microserviceRoutes);
