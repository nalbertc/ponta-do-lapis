import * as Dialog from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import clsx from "clsx";
import { LayoutGrid, Plus, Repeat, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { ReactNode, useState } from "react";
import { useDados } from "../contexts/DadosContext";
import { ModalNewAccaunt } from "./ModalNewAccaunt";
import { ModalNewTransaction } from "./ModalNewTransaction";

interface ModalProps {
  trigger: ReactNode
}

export function ModalNewOptions({ trigger }: ModalProps) {
  const { categorias, contas } = useDados()
  const [open, setOpen] = useState(false);

  const data = [
    {
      icone: TrendingUp,
      id: "despesa",
      nome: "Despesa"
    },
    {
      icone: TrendingDown,
      id: "receita",
      nome: "Receita"
    },
    {
      icone: Repeat,
      id: "transferencia",
      nome: "Transferência"
    },
    {
      icone: Wallet,
      id: "conta",
      nome: "Conta"
    },
    {
      icone: LayoutGrid,
      id: "categoria",
      nome: "Categoria"
    },
  ]

  return (
    <Dialog.Root open={open}>
      <Dialog.Trigger type="button" onClick={() => setOpen(true)}>
        {trigger}
      </Dialog.Trigger>

      <Dialog.Portal >
        <Dialog.Overlay className="bg-black/90 fixed top-0 left-0 w-full h-full flex items-center justify-center z-[70]" />

        <div className="fixed w-screen top-0 left-0 h-screen z-[100]">

          <Dialog.Content className="relative">
            <VisuallyHidden>
              <Dialog.Title>Scanner de QR Code</Dialog.Title>
            </VisuallyHidden>

            <VisuallyHidden>
              <Dialog.Description>Scanner de QR Code</Dialog.Description>
            </VisuallyHidden>

            <div className="absolute right-4 top-4 flex flex-col items-end">
              <div className="bg-primary rounded-full flex items-center justify-center w-10 h-10 cursor-pointer mb-4" onClick={() => setOpen(false)}>
                <Plus className="text-white rotate-45 ease-in-out transition-all transform" size={40} />
              </div>

              <div className="flex flex-col gap-4 items-end text-white">
                {data.map((item, i) => (
                  <div
                    key={i}


                    className={clsx("group flex items-center gap-4 cursor-pointer transition-all relative", {
                      "hover:text-despesa": item.id === "despesa",
                      "hover:text-receita": item.id === "receita",
                      "hover:text-transferencia": item.id === "transferencia",
                      "hover:text-[#8B4513]": item.id === "conta",
                      "hover:text-[#08e]": item.id === "categoria",
                    })}
                  >

                    {item.id === "despesa" || item.id === "receita" || item.id === "transferencia" ?
                      <ModalNewTransaction categorias={categorias} contas={contas} tipoTransacao={item.id} trigger={
                        <div className="absolute w-full h-full top-0" >

                        </div>
                      } setOutroModalOpen={setOpen} /> : item.id === "conta" ? <> <ModalNewAccaunt trigger={
                        <div className="absolute w-full h-full top-0" >

                        </div>
                      } setOutroModalOpen={setOpen} /> </> : <></>
                    }

                    <div className="">
                      {item.nome}
                    </div>

                    <div className={clsx("h-10 flex flex-row  px-2 rounded-full w-10 font-medium  justify-center bg-slate-100 items-center group-hover:text-white", {
                      "text-despesa group-hover:bg-despesa transition-all": item.id === "despesa",
                      "text-receita group-hover:bg-receita transition-all": item.id === "receita",
                      "text-transferencia group-hover:bg-transferencia transition-all": item.id === "transferencia",
                      "text-[#8B4513] group-hover:bg-[#8B4513] transition-all": item.id === "conta",
                      "text-[#08e] group-hover:bg-[#08e] transition-all": item.id === "categoria",
                    })}>
                      <item.icone size={30} />
                    </div>
                  </div>
                ))}

              </div>

            </div>
          </Dialog.Content>

        </div>
      </Dialog.Portal >
    </Dialog.Root >
  );
}
