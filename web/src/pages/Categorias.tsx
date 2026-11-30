import "../styles/admin.css";
import "../styles/dashboard.css";

import { Button } from "../components/Button";
import { Heading } from "../components/Heading";
import { MainDash } from "../components/MainDash";
import { Page } from "../components/Page";
import { Sidebar } from "../components/Sidebar";
import { Text } from "../components/Text";

import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { useState } from "react";
import { FaArrowLeft } from "react-icons/fa6";
import { iconList } from "../assets/icons/icons";
import { localIcons } from "../assets/icons/importIcons";
import { Input } from "../components/Input";
import { Option } from "../components/Option";
import { Select } from "../components/Select";
import { useDados } from "../contexts/DadosContext";
import { api } from "../services/api";
import { LocalIcon } from "./Transacoes";

export function Categorys() {
  const [selectItem, setSelectItem] = useState("")
  const { categorias } = useDados()

  const [open, setOpen] = useState(false);
  const [cor, setCor] = useState("");

  const [categoria, setCategoria] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState("0");

  async function handleNewCategory() {
    if (categoria === "" || cor === "" || tipo === "0") {
      return alert("Adicione um valor válido")
    }

    if (selectItem === "") {
      return alert("Selecione um icone")

    }

    try {
      await api.post(`/categorias`, {
        nome: categoria,
        descricao,
        cor,
        icone: selectItem,
        tipo
      })
      setOpen(false)
    } catch (error) {
      console.log(error)
    }
  }

  return (
    <Page>
      <Sidebar selected={4} />
      <div className="max-w-full w-full overflow-hidden h-full relative">
        <MainDash>
          <div className=" w-full h-full flex flex-col gap-4 py-2 px-4">
            <div className="">
              <Heading size="lg">Categorias</Heading>

            </div>
            <div className="">
              <div className="flex flex-col gap-2">
                {categorias.map(categoria => (
                  <div key={categoria.id} className="bg-cardLigth dark:bg-cardDark rounded-md p-4 dark:text-white text-black flex items-center gap-2" >
                    <div className="h-6 w-6 rounded-full" style={{ backgroundColor: categoria.cor }} />
                    <div className="flex flex-col">

                      <div className="w-[15%] relative" style={{ color: categoria.cor ? categoria?.cor : "#eab308" }}>{categoria?.nome ?
                        <div>
                          <LocalIcon size={28} color={categoria?.cor} name={categoria?.icone as keyof typeof localIcons} />
                        </div>
                        : "Tr"}
                      </div>

                      <Text>{categoria.nome}</Text>
                      <Text size="sm">{categoria.tipo}</Text>
                    </div>
                  </div>
                ))}

                <Dialog.Root open={open}>
                  <Dialog.Trigger type="button"
                    onClick={() => setOpen(true)}
                  >

                    <Button typeButton="primary">Adicionar categoria</Button>

                  </Dialog.Trigger>

                  <Dialog.Portal >
                    <Dialog.Overlay className="bg-black/80 fixed top-0 left-0 w-full h-full flex items-center justify-center z-50" />

                    <div className="fixed flex items-center justify-center w-screen top-0 left-0 h-screen z-50 px-2">
                      <Dialog.Content className="relative modal max-w-2xl w-full rounded-lg font-poppins focus:shadow focus:outline-0 items-center justify-center bg-cardLigth dark:bg-cardDark px-4 py-8">
                        <Dialog.Title className="font-bold  flex items-center relative justify-center pb-4 ">
                          <Dialog.Close className="absolute left-0 focus:shadow-0 focus:outline-0" onClick={() => setOpen(false)}>
                            <FaArrowLeft size={22} aria-label="Fechar" />
                          </Dialog.Close>

                          <Heading>
                            Cadastrar categoria
                          </Heading>
                        </Dialog.Title>

                        <div className="mt-2 flex flex-col gap-2 pb-10">
                          <div className="flex flex-col gap-4">
                            <div className="flex gap-4 items-center flex-col">
                              <div className="flex w-full gap-4 items-center">
                                <div className='flex flex-col gap-1 w-full'>
                                  <Text >Categoria</Text>

                                  <Input value={categoria} onChange={e => setCategoria(e.target.value)} required />
                                </div>

                              </div>

                              <div className="flex w-full gap-4 items-center">
                                <div className='flex flex-col gap-1 w-full'>
                                  <Text >Tipo</Text>

                                  <Select
                                    onChange={(event) => {
                                      setTipo(event.target.value);
                                    }}>
                                    <Option value="0">Selecione o tipo</Option>

                                    <Option value="despesa" >Despesa</Option>
                                    <Option value="receita" >Receita</Option>

                                  </Select>


                                </div>

                                <div className='flex flex-col gap-1 '>
                                  <Text >Cor</Text>

                                  <input className="h-8 rounded-md" type="color" value={cor} onChange={e => setCor(e.target.value)} />
                                </div>
                              </div>

                              <div className="flex w-full gap-4 items-center">
                                <div className='flex flex-col gap-1 w-full'>
                                  <Text >Descrição</Text>

                                  <Input value={descricao} onChange={e => setDescricao(e.target.value)} />
                                </div>
                              </div>

                              {/* <div className="flex w-full gap-4 items-center">
                                <div className='flex flex-col gap-1 w-full'>
                                  <Text >Valor inicial</Text>

                                  <InputMoney value={saldo} onChange={e => setSaldo(Number(e.target.value))} />
                                </div>
                              </div> */}


                            </div>
                          </div>

                        </div>
                        <div className="flex flex-wrap pb-4 gap-1">

                          {
                            iconList.map((item) => (
                              <div title={item} onClick={() => {
                                setSelectItem(item)
                              }} className={clsx(" p-1 rounded", {
                                "bg-primary": selectItem === item
                              })}>
                                <LocalIcon size={28} name={item as keyof typeof localIcons} />
                              </div>
                            ))
                          }

                        </div>


                        <Button typeButton="primary" onClick={handleNewCategory}>Adicionar categoria</Button>

                      </Dialog.Content>


                    </div>
                  </Dialog.Portal >
                </Dialog.Root >
              </div>





            </div>
          </div>
        </MainDash>
      </div>
    </Page >
  )
}