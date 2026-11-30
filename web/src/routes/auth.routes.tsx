import { Route, Routes } from "react-router-dom";

import { Cadastro } from "../pages/Cadastro";
import { Categorys } from "../pages/Categorias";
import { SimuladorDecisoesFinanceiras } from "../pages/CenariosFuturos";
import { Contas } from "../pages/Contas";
import { Dashboard } from "../pages/Dashboard";
import { Login } from "../pages/Login";
import { NotFound } from "../pages/NotFound";
import { Relatorio } from "../pages/Relatorio";
import { InvestimentSimulation } from "../pages/SimularInvestimentos";
import { Transacoes } from "../pages/Transacoes";

export function AuthRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/transacoes" element={<Transacoes />} />
      <Route path="/contas" element={<Contas />} />
      <Route path="/categorias" element={<Categorys />} />
      <Route path="/relatorio" element={<Relatorio />} />
      <Route path="/simulacao" element={<InvestimentSimulation />} />
      <Route path="/cenariosfuturos" element={<SimuladorDecisoesFinanceiras />} />

      <Route path="/login" element={<Login />} />
      <Route path="/cadastro" element={<Cadastro />} />
      <Route path="/*" element={<NotFound />} />
    </Routes>
  )
}