import "../styles/login.css";


import axios, { AxiosError } from "axios";
import { FormEvent, useState } from "react";
import { BiHome } from "react-icons/bi";
import { useNavigate } from "react-router-dom";

// import image from "../assets/anuncio.png";
import { FaUserAlt } from "react-icons/fa";
import { FaEnvelope } from "react-icons/fa6";
import Swal from "sweetalert2";
import Logo from "../assets/logo.svg";
import { Button } from "../components/Button";
import { DarkMode } from "../components/DarkMode";
import { Heading } from "../components/Heading";
import { Input } from "../components/Input";
import { Select } from "../components/Select";
import { Text } from "../components/Text";
import { useAuth } from "../contexts/AuthContext";
import {
  ComprometimentoRenda,
  DinamicaRecebimento,
  EstiloPagamento,
  PrevisibilidadeGastosMaiores,
  SensibilidadeOrcamento
} from "../utils/types";

export function Cadastro() {
  const navigate = useNavigate()



  const { newUser } = useAuth()

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfitmPassword] = useState("");

  const [step, setStep] = useState<1 | 2>(1);
  const [dinamicaRecebimento, setDinamicaRecebimento] = useState<DinamicaRecebimento | null>(null);
  const [estiloPagamento, setEstiloPagamento] = useState<EstiloPagamento | null>(null);
  const [previsibilidadeGastosMaiores, setPrevisibilidadeGastosMaiores] =
    useState<PrevisibilidadeGastosMaiores | null>(null);

  const [sensibilidadeOrcamento, setSensibilidadeOrcamento] = useState<SensibilidadeOrcamento | null>(null);
  const [comprometimentoRenda, setComprometimentoRenda] =
    useState<ComprometimentoRenda | null>(null);


  async function handleSubmitLogin(e: FormEvent) {
    e.preventDefault();

    // STEP 1: validação dos campos obrigatórios
    if (step === 1) {
      if (email === "" || password === "" || confirmPassword === "" || name === "") {
        Swal.fire({
          title: "Atenção!",
          text: "Todos os campos devem ser preenchidos",
          icon: "warning",
        });
        return;
      }

      if (password !== confirmPassword) {
        Swal.fire({
          title: "Atenção!",
          text: "As senhas não coincidem",
          icon: "warning",
        });
        return;
      }

      setStep(2);
      return;
    }

    // STEP 2: cria usuário com onboarding (opcional)
    try {

      if (dinamicaRecebimento === null || estiloPagamento === null || previsibilidadeGastosMaiores === null || sensibilidadeOrcamento === null || comprometimentoRenda === null) {
        Swal.fire({
          title: "Atenção!",
          text: "Todos os campos devem ser preenchidos",
          icon: "warning",
        });
        return
      }

      await newUser(name, email, password, {
        dinamicaRecebimento,
        estiloPagamento,
        previsibilidadeGastosMaiores,
        sensibilidadeOrcamento,
        comprometimentoRenda
      });


    } catch (error) {
      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;

        if (axiosError.response?.status === 500) {
          Swal.fire({
            title: "Erro!",
            text: "Erro interno no servidor tente novamente mais tarde",
            icon: "error",
          });
        } else if (axiosError.response?.status === 400) {
          Swal.fire({
            title: "Erro!",
            text: String(axiosError.response?.data),
            icon: "error",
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

      <div className="absolute top-4 right-4 text-white dark:text-primary hover:bg-primary/30 rounded-full" >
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

          <div className="formCad w-full dark:bg-cardDark bg-cardLigth flex flex-col items-center justify-between rounded-xl px-4 py-6 shadow-lg">
            <div className="flex flex-col items-center pb-4">
              <Heading >Crie sua conta agora mesmo</Heading>
            </div>

            <form
              onSubmit={handleSubmitLogin}
              className="flex flex-col w-full items-center gap-6"
            >

              {step === 1 ? (
                <div className="flex flex-col gap-4 w-full">
                  <Input
                    placeholder="Nome Completo"
                    type="text"
                    value={name}
                    Icon={FaUserAlt}
                    onChange={(e) => setName(e.target.value)}
                  />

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

                  <Input
                    type="password"
                    placeholder="Confirmar senha"
                    value={confirmPassword}
                    onChange={(e) => setConfitmPassword(e.target.value)}
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-4 w-full dark:text-white">

                  <Select
                    value={dinamicaRecebimento ?? ""}
                    onChange={(e) => setDinamicaRecebimento(e.target.value as DinamicaRecebimento)}
                    className="w-full rounded-xl border px-3 py-2 bg-transparent dark:border-zinc-800"
                  >
                    <option value="">Como você descreveria a chegada do seu dinheiro?</option>
                    <option value="FIXO_DATAS_CERTAS">Recebo valores fixos em datas certas (Ex: Salário)</option>
                    <option value="FIXO_COM_EXTRAS">Meu ganho base é fixo, mas sempre tem extras (Ex: Comissões).</option>
                    <option value="MUITO_VARIAVEL">Meus ganhos mudam muito todo mês (Ex: Autônomo).</option>
                  </Select>

                  <Select
                    value={estiloPagamento ?? ""}
                    onChange={(e) => setEstiloPagamento(e.target.value as EstiloPagamento)}
                    className="w-full rounded-xl border px-3 py-2 bg-transparent dark:border-zinc-800"
                  >
                    <option value="">Como você costuma pagar suas compras do dia a dia?</option>
                    <option value="A_VISTA">Prefiro pagar tudo à vista (Pix/Débito).</option>
                    <option value="CARTAO_SEM_PARCELAR">Uso cartão de crédito, mas evito parcelar.</option>
                    <option value="PARCELA_FREQUENTE">Parcelo compras frequentes para aliviar o mês.</option>
                  </Select>

                  <Select
                    value={previsibilidadeGastosMaiores ?? ""}
                    onChange={(e) => setPrevisibilidadeGastosMaiores(e.target.value as PrevisibilidadeGastosMaiores)}
                    className="w-full rounded-xl border px-3 py-2 bg-transparent dark:border-zinc-800"
                  >
                    <option value="">Você costuma se planejar para gastos anuais (como impostos, seguros ou festas)?</option>
                    <option value="SEI_OS_MESES">Sim, já sei em quais meses eles acontecem.</option>
                    <option value="SEI_QUE_EXISTE_SURPREENDE">Sei que eles existem, mas acabam me surpreendendo.</option>
                    <option value="NAO_PENSA_ATE_CHEGAR">Não costumo pensar neles até o boleto chegar.</option>
                  </Select>

                  <Select
                    value={sensibilidadeOrcamento ?? ""}
                    onChange={(e) => setSensibilidadeOrcamento(e.target.value as SensibilidadeOrcamento)}
                    className="w-full rounded-xl border px-3 py-2 bg-transparent dark:border-zinc-800"
                  >
                    <option value="">Qual desses gastos mais impacta sua sensação de 'dinheiro acabando'?</option>
                    <option value="FIXOS_ALTOS">Contas fixas e altas (Aluguel, Financiamentos).</option>
                    <option value="MICROGASTOS">Pequenos gastos frequentes (Delivery, Café, Lazer).</option>
                    <option value="IMPREVISTOS">Imprevistos e emergências (Saúde, Manutenções).</option>
                  </Select>

                  <Select
                    value={comprometimentoRenda ?? ""}
                    onChange={(e) => setComprometimentoRenda(e.target.value as ComprometimentoRenda)}
                    className="w-full rounded-xl border px-3 py-2 bg-transparent dark:border-zinc-800"
                  >
                    <option value="">Quanto do seu orçamento você sente que já está 'preso' antes do mês começar?</option>
                    <option value="QUASE_TUDO">Quase tudo (Muitas contas fixas e assinaturas).</option>
                    <option value="METADE">Metade (Tenho um bom equilíbrio entre fixo e variável).</option>
                    <option value="POUCO">Pouco (Meus gastos dependem muito do que decido fazer no mês).</option>
                  </Select>
                </div>
              )}

              {/* <div className="flex items-center justify-center my-5 flex-col w-full">
              <div className="h-[1px] w-full bg-slate-400 flex items-center justify-center mb-5" >
                <p className="bg-cardLigth dark:bg-cardDark px-2 text-slate-400">OU</p>
              </div>

            </div> */}
              <div className="flex w-full gap-2">
                {step === 2 && (
                  <Button
                    type="button"
                    typeButton="secondary"
                    onClick={() => setStep(1)}
                  >
                    Voltar
                  </Button>
                )}

                <Button type="submit" typeButton="primary">
                  {step === 1 ? "Continuar" : "Criar conta"}
                </Button>
              </div>
            </form>

            <div className="flex flex-col items-center gap-1 text-notFocus pt-3">


              <Text size="sm" className="text-center">
                Já possui conta? {" "}
                <a href="/login" className="underline text-blue-400 transition ">
                  Ir para login
                </a>
              </Text>
            </div>
          </div></div>
      </main>
    </div>
  );
}