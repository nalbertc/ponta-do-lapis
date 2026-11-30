import axios from "axios";

export const baseURL = "http://localhost:3000";
// export const baseURL = "https://ponta-do-lapis-server.vercel.app/";
// export const baseURL = "http://http://192.168.42.161:3000";
// export const baseURL = "http://127.17.0.1:3000";
// export const baseURL = "http://192.168.122.1:3000";
//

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
