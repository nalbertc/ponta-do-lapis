
import { createContext, useContext, useEffect, useState } from "react";
import { TransacoesResponse } from "../pages/Transacoes";
import { api } from "../services/api";
import { Categoria, Contas } from "../utils/types";
import { useGlobal } from "./GlobalContext";

interface DadosContextType {
  transacoes: TransacoesResponse
  setTransacoes: React.Dispatch<React.SetStateAction<TransacoesResponse>>
  categorias: Categoria[]
  setCategorias: React.Dispatch<React.SetStateAction<Categoria[]>>
  contas: Contas[]
  setContas: React.Dispatch<React.SetStateAction<Contas[]>>
}

interface DadosContextProviderProps {
  children: JSX.Element
}

export const DadosContext = createContext({} as DadosContextType);

export function DadosContextProvider({ children }: DadosContextProviderProps) {
  const { refresh } = useGlobal()

  const [transacoes, setTransacoes] = useState<TransacoesResponse>({} as TransacoesResponse);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [contas, setContas] = useState<Contas[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await api.get("/transacoes/usuario")
      setTransacoes(data)
    })();
  }, [refresh]);

  useEffect(() => {
    (async () => {
      const { data } = await api.get("/categorias/usuario")
      setCategorias(data)
    })();
  }, [refresh]);

  useEffect(() => {
    (async () => {
      const { data } = await api.get("/contas/usuario")
      setContas(data)
    })();
  }, [refresh]);

  return (
    <DadosContext.Provider value={{ transacoes, setTransacoes, categorias, setCategorias, contas, setContas }}>
      {children}
    </DadosContext.Provider>
  )
}

export function useDados() {
  return useContext(DadosContext);
}