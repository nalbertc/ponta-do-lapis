import * as Dialog from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import clsx from "clsx";
import { Plus, X } from "lucide-react";
import React, { ReactNode, useState } from "react";
import { useGlobal } from "../contexts/GlobalContext";
import { Button } from "./Button";
import { Heading } from "./Heading";
import { Input } from "./Input";
import { InputMoney } from "./InputMoney";
import { Text } from "./Text";

interface ModalProps {
  openModal?: boolean
  trigger?: ReactNode
  outroModalOpen?: boolean
  setOutroModalOpen?: React.Dispatch<React.SetStateAction<boolean>>
}

export function ModalNewAccaunt({ openModal = false, trigger, setOutroModalOpen }: ModalProps) {
  const [valor, setValor] = useState(0);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [cor, setCor] = useState("#000");
  const [diaFechaFatura, setDiaFechaFatura] = useState("");
  const [diaPagamentoCartao, setDiaPagamentoCartao] = useState("");
  const [open, setOpen] = useState(openModal);
  const [tipo, setTipo] = useState<"conta" | "cartao">("conta");
  const [icone, setIcone] = useState("");
  const { refresh, setRefresh } = useGlobal()

  async function handleNewAccount() {
    if (nome === "") {
      alert("Adicione o nome a conta")
      return
    }

    if (icone === "") {
      alert("Selecione um ícone para a conta")
      return
    }

    if (tipo === "cartao" && diaFechaFatura === "") {
      alert("Informe o dia de fechamento da fatura")
      return
    }

    if (tipo === "cartao" && diaPagamentoCartao === "") {
      alert("Informe o dia de pagamento da fatura")
      return
    }

    try {
      await api.post(`/contas/conta`, {
        nome,
        descricao,
        limiteGasto: undefined,
        valor,
        cor,
        ehVisivel: true,
        icone,

        ehCartao: tipo === "cartao" ? true : false,
        diaFechaFatura: tipo === "cartao" ? Number(diaFechaFatura) : undefined,
        diaPagamentoCartao: tipo === "cartao" ? Number(diaPagamentoCartao) : undefined
      })

      Swal.fire({
        title: "Sucesso!",
        text: "A conta foi cadastrada com sucesso.",
        icon: "success"
      });

      // alert("Ok")
      // return

      setOpen(false)
      setRefresh(!refresh)
      if (setOutroModalOpen) {
        setOutroModalOpen(false)
      }
    } catch (error) {
      console.log(error)
      alert("Não foi possível criar a conta")

    }

  }

  return (
    <Dialog.Root open={open} >
      <Dialog.Trigger
        onClick={() => setOpen(true)} className="">
        {trigger}
      </Dialog.Trigger>

      <Dialog.Portal >
        <Dialog.Overlay className="bg-black/80 fixed top-0 left-0 w-full h-full flex items-center justify-center z-[100]" />

        <div className="fixed flex items-center justify-center w-screen top-0 left-0 h-screen z-[100] px-2">
          <Dialog.Content className={clsx("relative modal max-w-2xl w-full rounded-2xl font-poppins focus:shadow focus:outline-0 items-center justify-center overflow-hidden",

          )}>
            <Dialog.Description className="hidden">Nova conta</Dialog.Description>

            <div className="flex flex-col gap-3 bg-cardLigth dark:bg-cardDark rounded-2xl p-4 dark:text-white text-black">

              <Dialog.Title className="font-bold  flex items-center relative justify-center">

                <Heading>
                  Adicionar
                </Heading>
              </Dialog.Title>

              <div className="rounded-md flex h-10 justify-between cursor-pointer">
                <div className={clsx("w-full overflow-hidden flex items-center justify-center rounded-l-md", {
                  "font-semibold bg-blue-500": tipo === "conta",
                  "bg-slate-100 dark:bg-drawerDark": tipo === "cartao"
                })} onClick={() => setTipo("conta")} >Conta</div>

                <div className={clsx(" w-full overflow-hidden flex items-center justify-center rounded-r-md", {
                  "font-semibold bg-green-500": tipo === "cartao",
                  "bg-slate-100 dark:bg-drawerDark": tipo === "conta",
                })} onClick={() => setTipo("cartao")}>Cartão de crédito</div>
              </div>

              <div className="flex flex-col gap-3">

                <div className="flex gap-2">

                  <div className='flex flex-col gap-1'>
                    <Text className="font-semibold">Ícone</Text>

                    <ModalIcon trigger={

                      <div className="bg-slate-100 dark:bg-backgroundDark h-10 w-10 rounded-md text-black dark:text-white outline-none border dark:border-[#353751] flex items-center justify-center cursor-pointer" style={{
                        borderColor: cor,
                        backgroundColor: getBackgroundColor(cor)
                      }} >

                        {icone === "" ?
                          <Plus size={34} />
                          : <AccountIcon size={32} bankName={icone as keyof typeof AccountsIcons} color={cor} />
                        }
                      </div>
                    } cor={cor} setCor={setCor} icone={icone} setIcone={setIcone} />
                  </div>

                  <div className="flex flex-col gap-1 w-full">
                    <Text className="font-semibold">Nome</Text>
                    <div className="flex items-center gap-2">

                      <Input placeholder={tipo === "conta" ? "Ex: Caixa" : "Ex: Cartão Nubank"} value={nome} onChange={e => setNome(e.target.value)} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex w-full">
                    <Text className="font-semibold">Descrição (Opicional)</Text>



                  </div>
                  <div className="flex items-center gap-2">
                    <Input placeholder="Descrição" value={descricao} onChange={e => setDescricao(e.target.value)} />
                  </div>
                </div>

                <div className="flex flex-col gap-1 ">

                  <Text className="font-semibold">
                    {tipo === "conta" ? "Saldo" : "Limite"}

                  </Text>
                  <div className="flex gap-3">
                    <InputMoney value={valor} onChange={e => setValor(Number(e.target.value))} />
                  </div>

                </div>

                {tipo === "cartao" ?
                  <div className="flex w-full gap-4">
                    <div className="flex flex-col gap-1 w-full">
                      <Text className="font-semibold">Data de fechamento da fatura</Text>
                      <div className="flex gap-3">
                        <input type="number" min={1} max={31} className="bg-slate-100 dark:bg-backgroundDark h-10 flex-1 rounded-lg px-4 text-black dark:text-white outline-none border dark:border-[#353751] placeholder:text-slate-400" value={diaFechaFatura} onChange={e => setDiaFechaFatura(e.target.value)} />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 w-full">
                      <Text className="font-semibold">Data de pagamento</Text>
                      <div className="flex gap-3">
                        <input type="number" min={1} max={31} className="bg-slate-100 dark:bg-backgroundDark h-10 flex-1 rounded-lg px-4 text-black dark:text-white outline-none border dark:border-[#353751] placeholder:text-slate-400" value={diaPagamentoCartao} onChange={e => setDiaPagamentoCartao(e.target.value)} />
                      </div>
                    </div>
                  </div> : <></>}
              </div>


              <div className="flex gap-4">
                <Button typeButton="secondary" onClick={(e) => {
                  e.currentTarget.blur();   // remove foco
                  setOpen(false);

                }}>Cancelar</Button>

                <Button typeButton="primary" onClick={handleNewAccount} >Salvar</Button>
              </div>
            </div>
          </Dialog.Content>
        </div >
      </Dialog.Portal >
    </Dialog.Root >
  );
}

interface ModalIconProps {
  trigger: ReactNode,
  cor: string
  setCor: React.Dispatch<React.SetStateAction<string>>
  icone: string
  setIcone: React.Dispatch<React.SetStateAction<string>>
}

import Swal from "sweetalert2";
import { AccountsIcons } from "../assets/icons/accounts/accounts";
import { AccountIcon } from "../pages/Contas";
import { getBackgroundColor } from "../pages/Dashboard";
import { api } from "../services/api";



export function ModalIcon({ trigger, cor, setCor, icone, setIcone }: ModalIconProps) {

  return (
    <Dialog.Root >
      <Dialog.Trigger type="button" >
        {trigger}
      </Dialog.Trigger>

      <Dialog.Portal >
        <Dialog.Overlay className="bg-black/80 fixed top-0 left-0 w-full h-full flex items-center justify-center z-[100]" />

        <div className="fixed flex items-center justify-center w-screen top-0 left-0 h-screen z-[100] p-4">
          <Dialog.Content className="relative modal max-w-2xl w-full max-h-screen focus:shadow focus:outline-0 items-center justify-center overflow-hidden">
            <div className="flex flex-col gap-3 bg-cardLigth dark:bg-cardDark rounded-2xl p-4 dark:text-white text-black">

              <Dialog.Title className="relative flex justify-center">
                <Heading size="sm">Selecione</Heading>

                <Dialog.Close className="absolute right-0">

                  <X size={24} color="#f00" />
                </Dialog.Close>

              </Dialog.Title>


              <VisuallyHidden>
                <Dialog.Description>Scanner de QR Code</Dialog.Description>
              </VisuallyHidden>

              <div className="flex flex-col gap-3">
                <div className='flex flex-col gap-1'>
                  <Text className="font-semibold">Cor</Text>

                  <input className="bg-slate-100 dark:bg-backgroundDark h-10 w-10 rounded-md text-black dark:text-white outline-none border dark:border-[#353751] flex items-center justify-center cursor-pointer" type="color" value={cor} onChange={e => setCor(e.target.value)} />
                </div>

                <div className='flex flex-col gap-1'>
                  <Text className="font-semibold">Ícone</Text>

                  <div className="flex  flex-wrap">


                    {Object.keys(AccountsIcons).map((item) => (
                      <div className={clsx("p-1 rounded-md", {
                        "bg-primary": icone === item
                      })} onClick={() => {
                        setIcone(item)
                      }}>
                        <AccountIcon size={28} bankName={item as keyof typeof AccountsIcons} color={cor} />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-4">
                  <Dialog.Close className="w-full">
                    <Button typeButton="primary" >Confirmar</Button>
                  </Dialog.Close>
                </div>


              </div>
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal >
    </Dialog.Root >
  );
}