import axios from "axios";

const configuredBaseURL = import.meta.env.VITE_API_URL?.trim();

// Mantém o endereço local como padrão para desenvolvimento.
export const baseURL = (configuredBaseURL || "http://localhost:3000").replace(/\\/+$/, "");

export const api = axios.create({
  baseURL,
});

export const createSession = async (email: string, senha: string) => {
  const session = api.post("/login", { email, senha });

  return session;
};

export const bacen = axios.create({
  baseURL: "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata",
});
