import { BrowserRouter as Router } from "react-router-dom";

import { useAuth } from "../contexts/AuthContext";
import { DadosContextProvider } from "../contexts/DadosContext";
import { AuthRoutes } from "./auth.routes";
import { PublicRoutes } from "./public.routes";

export function WebRoutes() {
  const { user } = useAuth();

  return (
    <Router future={{
      v7_relativeSplatPath: true,
      v7_startTransition: true,
    }}>
      {user?.id ? <DadosContextProvider>
        <AuthRoutes />
      </DadosContextProvider>
        :
        <PublicRoutes />
      }
    </Router>
  )
}