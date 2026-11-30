import "../styles/login.css";

import axios, { AxiosError } from "axios";
import { FormEvent, useState } from "react";
import { BiHome } from "react-icons/bi";
import { useNavigate } from "react-router-dom";

// import image from "../assets/anuncio.png";
import { FaEnvelope } from "react-icons/fa6";
import Swal from "sweetalert2";
import Logo from "../assets/logo.svg";
import { Button } from "../components/Button";
import { DarkMode } from "../components/DarkMode";
import { Heading } from "../components/Heading";
import { Input } from "../components/Input";
import { Text } from "../components/Text";
import { useAuth } from "../contexts/AuthContext";

export function Login() {
  const navigate = useNavigate()

  const { signIn } = useAuth()

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmitLogin(e: FormEvent) {
    e.preventDefault();
    if (email === "" || password === "") {
      Swal.fire({
        title: "Atenção!",
        text: "Insira email/senha válidos",
        icon: "warning"
      });
      return
    }

    try {
      await signIn(email, password)

    } catch (error) {

      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;
        if (axiosError.response?.status === 500) {
          Swal.fire({
            title: "Erro!",
            text: "Erro interno no servidor tente novamante mais tarde",
            icon: "error"
          });

        } else if (axiosError.response?.status === 400) {
          Swal.fire({
            title: "Erro!",
            text: String(axiosError.response?.data),
            icon: "error"
          });
        }
      }
    }
  }

  return (
    <div className="h-screen flex flex-col items-center justify-evenly relative">

      <div className="absolute bannerLogin top-0 h-full w-screen -z-50 overflow-hidden">
        <div className="bg-primary/25 rounded-full h-[600px] w-[600px] absolute -top-[20%] left-8" />
      </div>



      <div className="absolute top-4 right-4 text-white dark:text-primary hover:bg-primary/30 rounded-md" >
        <DarkMode />
      </div>

      <div className="absolute top-4 left-4 text-white dark:text-primary hover:bg-primary/30 rounded-md" onClick={() => navigate("/")}>
        <button className="relative h-10 min-w-10  flex items-center justify-center rounded hover:scale-110 active:scale-105" >
          <BiHome size={20} />
        </button>
      </div>

      <main className="flex md:flex-row flex-col px-4">
        <div className="w-full flex justify-center">

          <div className="md:max-w-lg max-w-28  w-full">
            <img src={Logo} className="w-full" alt="Logomarca " />
          </div>
        </div>

        <div className="flex items-center">

          <div className="formLogin w-full dark:bg-cardDark bg-cardLigth flex flex-col items-center justify-between rounded-xl px-4 py-6 shadow-lg">
            <div className="flex flex-col items-center pb-4">
              <Heading >Faça login na sua conta</Heading>
            </div>

            <form
              onSubmit={handleSubmitLogin}
              className="flex flex-col w-full items-center gap-6"
            >
              <div className="flex flex-col gap-4 w-full">
                <Input
                  placeholder="Email"
                  type="email"
                  value={email}
                  Icon={FaEnvelope}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <Input
                  type="password"
                  placeholder="Senha"
                  isPass
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>


              {/* <div className="flex items-center justify-center my-5 flex-col w-full">
              <div className="h-[1px] w-full bg-slate-400 flex items-center justify-center mb-5" >
                <p className="bg-cardLigth dark:bg-cardDark px-2 text-slate-400">OU</p>
              </div>

            </div> */}


              <Button type="submit" typeButton="primary">Entrar</Button>
            </form>

            <div className="flex flex-col items-center gap-1 text-notFocus pt-3">

              <Text size="sm" className="text-center">
                Esqueceu a senha? {" "}
                <a href="/forgotpass" className="underline text-blue-400 transition ">
                  Recuperar senha
                </a>
              </Text>

              <Text size="sm" className="text-center">
                Ainda não possui conta? {" "}
                <a href="/cadastro" className="underline text-blue-400 transition ">
                  Criar conta
                </a>
              </Text>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}