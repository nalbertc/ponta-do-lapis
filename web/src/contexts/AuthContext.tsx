import { createContext, useContext, useEffect, useState } from "react";

import Swal from "sweetalert2";
import { api, createSession } from "../services/api";
import { IQuestionario } from "../utils/types";

export interface UserProps {
  id: string;
  name: string;
  email: string;
  image?: string
}

interface AuthContextType {
  user: UserProps | undefined;
  authenticated: boolean;
  loading: boolean;
  newUser: (name: string, email: string, password: string, questionario: IQuestionario) => Promise<any>;
  signIn: (username: string, password: string) => Promise<any>;
  signOut: () => void;
}

interface AuthContextProviderProps {
  children: JSX.Element
}

export const AuthContext = createContext({} as AuthContextType);

export function AuthContextProvider({ children }: AuthContextProviderProps) {
  const [user, setUser] = useState<UserProps>({} as UserProps);
  const [loading, setLoading] = useState(true);

  async function loadUserStorageData() {
    const storage = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (storage && token) {

      const data = JSON.parse(storage) as UserProps;
      //Guarda o token
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;

      setUser(data);
      setLoading(false);
    }
  }

  // Configurar interceptor para verificar token expirado/inválido
  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      (response) => response,
      (error) => {
        // Verifica se o erro é de autenticação (401 - Unauthorized)
        // ou token expirado/inválido (normalmente 401 ou 403)
        if (error.response && (error.response.status === 401 || error.response.status === 403)) {
          // Evita múltiplos alerts
          if (!Swal.isVisible()) {
            let timeoutId: number;

            signOut();

            Swal.fire({
              title: "Atenção!",
              text: "Sessão do usuário expirada, faça login novamente",
              icon: "warning",
              showConfirmButton: false,
              timer: 3000,
              timerProgressBar: true,
              willClose: () => {
                // Limpa o timeout se o alerta fechar antes do tempo
                if (timeoutId) clearTimeout(timeoutId);
                signOut();
              }
            });

            // Backup: garante logout mesmo se algo der errado com o SweetAlert
            timeoutId = setTimeout(() => {
              if (Swal.isVisible()) {
                Swal.close();
              }

            }, 3500); // 500ms a mais que o timer do SweetAlert
          }
        }
        return Promise.reject(error);
      }
    );

    // Limpar o interceptor quando o componente for desmontado
    return () => {
      api.interceptors.response.eject(interceptor);
    };
  }, []);

  useEffect(() => {
    (async () => {
      await loadUserStorageData();
    })();
  }, []);

  async function signIn(username: string, password: string) {
    localStorage.removeItem("user");
    localStorage.removeItem("token");

    try {
      const { data } = await createSession(username, password);
      const loggedUser = data.user;
      const token = data.token;

      localStorage.setItem("user", JSON.stringify(loggedUser));
      localStorage.setItem("token", token);

      await loadUserStorageData();

      window.location.href = '/';


    } catch (error) {
      throw error
    } finally {
      setLoading(false);
    }
  }

  const signOut = async () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    localStorage.removeItem("signWithEmailPass");

    setUser({} as UserProps);
    setLoading(false);
    window.location.href = '/login';
  };


  async function newUser(name: string, email: string, password: string, questionario: IQuestionario) {
    localStorage.removeItem("user");
    localStorage.removeItem("token");

    try {
      await api.post("/usuarios", {
        nome: name,
        email,
        senha: password,
        questionario
      })


      const { data } = await createSession(email, password);
      const loggedUser = data.user;
      const token = data.token;

      localStorage.setItem("user", JSON.stringify(loggedUser));
      localStorage.setItem("token", token);

      await loadUserStorageData();

      Swal.fire({
        title: "Conta criada!",
        text: "Bem-vindo 😄",
        icon: "success",
      });

      window.location.href = '/';
    } catch (error) {
      throw error
    } finally {
      setLoading(false);
    }
  }





  return (
    <AuthContext.Provider value={{ authenticated: !!user.id, user, loading, signIn, signOut, newUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext);
}
