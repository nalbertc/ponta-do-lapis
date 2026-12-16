import * as Dialog from "@radix-ui/react-dialog";
import * as ScrollArea from "@radix-ui/react-scroll-area";
import * as SelectRadix from "@radix-ui/react-select";

import clsx from "clsx";
import { addMonths } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { CheckCircle, ChevronDown, ChevronUp, Repeat, ScanQrCode, TrendingDown, TrendingUp } from "lucide-react";
import React, { ReactNode, useEffect, useState } from "react";
import Switch from "react-switch";
import { AccountsIcons } from "../assets/icons/accounts/accounts";
import { localIcons } from "../assets/icons/importIcons";
import { useGlobal } from "../contexts/GlobalContext";
import { AccountIcon } from "../pages/Contas";
import { LocalIcon } from "../pages/Transacoes";
import { api } from "../services/api";
import { Categoria, Conta } from "../utils/types";
import { Button } from "./Button";
import { Input } from "./Input";
import { ModalScanQRCode } from "./ModalScanQRCode";
import { Option } from "./Option";
import { Select } from "./Select";
import { SeloMovimentacao, TipoSelo } from "./SeloMovimentacao";
import { Text } from "./Text";

const FUSO_PARCELAMENTO = "America/Sao_Paulo";

interface ModalProps {
  openModal?: boolean
  categorias: Categoria[]
  tipoTransacao?: "despesa" | "receita" | "transferencia"
  contas: Conta[]
  trigger?: ReactNode
  outroModalOpen?: boolean
  setOutroModalOpen?: React.Dispatch<React.SetStateAction<boolean>>
}

export function ModalNewTransaction({ categorias, contas, tipoTransacao, openModal = false, trigger, setOutroModalOpen }: ModalProps) {
  const [valor, setValor] = useState(0);
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState<"0" | "despesa" | "receita" | "transferencia">(tipoTransacao || "despesa");
  const [dataLancamento, setDataLancamento] = useState("");
  const [ultimaDataParcela, setUltimaDataParcela] = useState<Date | undefined>(undefined);
  const [dataPagarAte, setDataPagarAte] = useState("");
  const [conta, setConta] = useState("0");
  const [contaDestino, setContaDestino] = useState("0");
  const [categoria, setCategoria] = useState("0");
  const [categoriaSugerida, setCategoriaSujerida] = useState(false);
  const [open, setOpen] = useState(openModal);
  const [datails, setDatails] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [parcela, setParcela] = useState(false);
  const [numParcelas, setNumParcela] = useState(1);
  const [seloSected, setSeloSected] = useState<TipoSelo | undefined>(undefined);
  const [selectedFrequencia, setSelectedFrequencia] = useState('');
  const [isPaid, setIspaid] = useState(false);
  const [selectedDateFim, setSeletedDataFim] = useState("");
  const { refresh, setRefresh } = useGlobal()

  const frequencias = [
    "DIARIA",
    "SEMANAL",
    "QUINZENAL",
    "MENSAL",
    "BIMESTRAL",
    "TRIMESTRAL",
    "SEMESTRAL",
    "ANUAL"
    ,];

  async function handleNewTransaction() {
    if (tipo === "0") {
      alert("Selicione o tipo da transação")
      return
    }

    if (descricao === "") {
      alert("Adicione uma breve descrição à transação")
      return
    }

    if (dataLancamento === "") {
      alert("Selicione a data da transação")
      return
    }

    if (conta === "0") {
      alert("Selicione a conta")
      return
    }

    if (valor === 0) {
      alert("Adicione um valor a transação")
      return
    }

    try {
      if (tipo === "transferencia") {
        await api.post(`/transacoes/transferencia/${conta}/${contaDestino}`, {
          valor,
          descricao,
          dataLancamento: fromZonedTime(dataLancamento, FUSO_PARCELAMENTO),
          pago: isPaid
        })

      } else {
        if (categoria === "0") {
          alert("Selicione a categoria")
          return
        }

        await api.post(`/transacoes/${conta}/${categoria}`, {
          tipo,
          valor,
          descricao,
          dataLancamento: fromZonedTime(dataLancamento, FUSO_PARCELAMENTO),
          pago: isPaid,
          pagarAte: isPaid ? undefined : dataPagarAte === "" ? undefined : dataPagarAte,
          ehParcelado: parcela,
          repetirAte: parcela
            ? ultimaDataParcela
              ? formatarParaInputDate(toZonedTime(ultimaDataParcela, FUSO_PARCELAMENTO))
              : undefined
            : repeat ? selectedDateFim : undefined,
          numeroParcelas: parcela ? numParcelas : 1,
          frequencia: parcela ? "MENSAL" : repeat ? selectedFrequencia : undefined,
          classificacao: seloSected
        })
      }

      setOpen(false)
      setTipo("0")
      setValor(0)
      setDescricao("")
      setConta("0")
      setCategoria("0")
      setDataLancamento("")
      setRefresh(!refresh)
      if (setOutroModalOpen) {
        setOutroModalOpen(false)
      }
    } catch (error) {
      console.log(error)
    }
  }

  // const handleBlur = async () => {
  //   // Se o usuário sair do campo e tiver algo digitado, faz a consulta
  //   if (tipo !== "transferencia" && descricao.length > 3 && tipo !== "0") {

  //     try {
  //       const { data } = await api.post("/teste", {
  //         descricao,
  //         tipoTransacao: tipo
  //       })

  //       if (data.categoria_prevista) {
  //         setCategoria(data.id_categoria)
  //         setCategoriaSujerida(true)

  //       }
  //       console.log(data)
  //     } catch (error) {
  //       alert(error)
  //     }
  //   }
  // };

  function calcularDataPagamentoSugerida(
    dataLancamento: Date,
    conta?: Conta,
  ): string | null {
    // Se não for cartão ou não tem datas de fechamento/pagamento
    if (!conta?.ehCartao || !conta.diaFechaFatura || !conta.diaPagamentoCartao) {
      return null;
    }

    const dataCompra = toZonedTime(dataLancamento, FUSO_PARCELAMENTO);
    const ano = dataCompra.getFullYear();
    const mes = dataCompra.getMonth();
    const dia = dataCompra.getDate();

    const diaFechamento = conta.diaFechaFatura;
    const diaPagamento = conta.diaPagamentoCartao;

    // Cria datas válidas mesmo quando o fechamento ou pagamento cai
    // em um dia inexistente no mês (por exemplo, dia 31 em fevereiro).
    function criarDataSegura(anoData: number, mesData: number, diaDesejado: number): Date {
      const ultimoDiaMes = new Date(anoData, mesData + 1, 0).getDate();
      return new Date(anoData, mesData, Math.min(diaDesejado, ultimoDiaMes));
    }

    // Determinar data de fechamento
    const dataFechamento =
      dia <= diaFechamento
        ? criarDataSegura(ano, mes, diaFechamento)
        : criarDataSegura(ano, mes + 1, diaFechamento);

    // Determinar data de pagamento
    const dataPagamentoCalculada =
      diaPagamento > diaFechamento
        ? criarDataSegura(
            dataFechamento.getFullYear(),
            dataFechamento.getMonth(),
            diaPagamento,
          )
        : criarDataSegura(
            dataFechamento.getFullYear(),
            dataFechamento.getMonth() + 1,
            diaPagamento,
          );

    return formatarParaInputDate(dataPagamentoCalculada);
  }

  // Função auxiliar para formatar data no padrão YYYY-MM-DD
  function formatarParaInputDate(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
  }

  useEffect(() => {
    if (dataLancamento && conta !== "0") {
      const contaSelecionada = contas.find(c => c.id === conta);
      if (contaSelecionada?.ehCartao && tipo === "despesa") {
        const dataSugerida = calcularDataPagamentoSugerida(fromZonedTime(dataLancamento, FUSO_PARCELAMENTO), contaSelecionada);
        if (dataSugerida) {
          // Só preenche automaticamente se o campo estiver vazio
          setDataPagarAte(dataSugerida);
        }
      }
    }
  }, [dataLancamento, conta, tipo]);

  useEffect(() => {
    if (dataLancamento && numParcelas > 1) {
      const dataInicial = fromZonedTime(dataLancamento, FUSO_PARCELAMENTO);
      if (!Number.isNaN(dataInicial.getTime())) {
        setUltimaDataParcela(
          adicionarMesesMantendoDia(dataInicial, numParcelas - 1),
        );
      }
    } else {
      setUltimaDataParcela(undefined);
    }
  }, [dataLancamento, numParcelas]);

  // Função para adicionar meses mantendo o dia
  function adicionarMesesMantendoDia(data: Date, meses: number): Date {
    const dataLocal = toZonedTime(data, FUSO_PARCELAMENTO);
    return fromZonedTime(addMonths(dataLocal, meses), FUSO_PARCELAMENTO);
  }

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
  ]

  const quantParcelas = Array.from({ length: 23 }, (_, i) => i + 2)

  function calcularValorParcelaPreview(numero: number, quantidade: number): number {
    const totalCentavos = Math.round(valor * 100);
    const valorBase = Math.floor(totalCentavos / quantidade);
    const residuo = totalCentavos % quantidade;
    return (valorBase + (numero === quantidade ? residuo : 0)) / 100;
  }

  const contaSelect = contas.find(c => c.id === conta)
  const ehCartaoSelecionado = contaSelect?.ehCartao;

  // Calcular data sugerida para mostrar no placeholder
  const dataSugerida = dataLancamento && contaSelect ?
    calcularDataPagamentoSugerida(fromZonedTime(dataLancamento, FUSO_PARCELAMENTO), contaSelect) : null;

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
            {
              "bg-despesa": tipo === "despesa",
              "bg-receita": tipo === "receita",
              "bg-transferencia": tipo === "transferencia",
              "bg-cardLigth dark:bg-cardDark": tipo === "0"
            }
          )}>
            <Dialog.Title className="hidden">Nova transação</Dialog.Title>
            <Dialog.Description className="hidden">Nova transação</Dialog.Description>

            <div className="p-4 w-full flex flex-col items-center justify-center gap-3 text-white">

              <SelectRadix.Root value={tipo} onValueChange={e => setTipo(e as "despesa" | "receita" | "transferencia")}>
                <SelectRadix.Trigger className="h-10 rounded-full font-medium bg-black/30 px-4 flex items-center justify-between" aria-hidden="false">
                  <SelectRadix.Value placeholder="Selecione categoria" />
                  <SelectRadix.Icon>
                    <ChevronDown />
                  </SelectRadix.Icon>
                </SelectRadix.Trigger>

                <SelectRadix.Portal>
                  <SelectRadix.Content className="bg-white dark:bg-drawerDark shadow-md rounded-3xl overflow-hidden z-[9999]">
                    <SelectRadix.ScrollUpButton className="flex items-center justify-center py-1">
                      <ChevronUp />
                    </SelectRadix.ScrollUpButton>

                    <SelectRadix.Viewport className="p-2">
                      {data
                        .map(item => (
                          <SelectRadix.Item
                            key={item.id}
                            value={item.id}
                            className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer dark:text-white text-black z-[100]"
                          >
                            <SelectRadix.ItemText>
                              <div className="flex items-center gap-2">
                                <item.icone />
                                <span>{item.nome}</span>
                              </div>
                            </SelectRadix.ItemText>

                            <SelectRadix.ItemIndicator className="ml-auto">
                              ✓
                            </SelectRadix.ItemIndicator>
                          </SelectRadix.Item>
                        ))}
                    </SelectRadix.Viewport>

                    <SelectRadix.ScrollDownButton className="flex items-center justify-center py-1">
                      <ChevronDown />
                    </SelectRadix.ScrollDownButton>
                  </SelectRadix.Content>
                </SelectRadix.Portal>
              </SelectRadix.Root>
              <div className="w-full">
                <div>Valor da transação</div>
                <InputMoney value={valor} onChange={e => setValor(Number(e.target.value))} className="text-4xl" />

              </div>
            </div>

            <div className="flex flex-col gap-3 bg-cardLigth dark:bg-cardDark rounded-2xl p-4 dark:text-white text-black">
              <div className="flex flex-col gap-3">

                {contas.find(cont => cont.id === conta)?.ehCartao && tipo === "despesa" ? <>
                </> : <>
                  <div className="flex gap-4 items-center justify-between border-b pb-3 dark:border-gray-600">
                    <div className="flex items-center gap-2">
                      <CheckCircle size={22} />
                      <Text className="font-medium">Pago</Text>
                    </div>

                    <Switch
                      checkedIcon={false}
                      onColor={tipo === "receita" ? "#22C55E" : tipo === "despesa" ? "#E85C70" : tipo === "transferencia" ? "#F6BA60" : "#ededed"}
                      uncheckedIcon={false}
                      checked={isPaid} onChange={(checked) => setIspaid(checked)} />
                  </div>
                </>}

                <div className="flex flex-col gap-1">
                  <Text className="font-semibold">Notas</Text>
                  <div className="flex items-center gap-2">
                    <Input placeholder="Descrição" value={descricao} onChange={e => setDescricao(e.target.value)} disabled={tipo === "0"} />

                    <ModalScanQRCode
                      setValor={setValor}
                      setDescricao={setDescricao}
                      setDataLancamento={setDataLancamento}
                      trigger={
                        <div className="bg-slate-100 dark:bg-backgroundDark h-10 rounded-md px-2 flex items-center justify-center text-black dark:text-white cursor-pointer outline-none border dark:border-[#353751]">
                          <ScanQrCode />
                        </div>
                      } />
                  </div>
                </div>

                {/* data lancamento */}
                <div className="flex flex-col gap-1 ">

                  <Text className="font-semibold">Data e hora</Text>
                  <div className="flex gap-3">
                    <input type="datetime-local" className="bg-slate-100 dark:bg-backgroundDark h-10 flex-1 rounded-lg px-4 text-black dark:text-white outline-none border dark:border-[#353751] placeholder:text-slate-400" value={dataLancamento} onChange={e => setDataLancamento(e.target.value)} />
                  </div>

                </div>

                <div className="flex gap-3 py-2">
                  {
                    tipo !== "transferencia" ? <>
                      {/* categoria  */}
                      {<div className="flex flex-col gap-1 w-full">
                        <Text className="font-semibold">Categoria   {categoriaSugerida ? "sugerida" : ""} </Text>

                        <SelectRadix.Root value={categoria} onValueChange={e => {
                          setCategoriaSujerida(false)
                          setCategoria(e)
                        }}>
                          <SelectRadix.Trigger className="h-10 w-full bg-slate-100 dark:bg-drawerDark rounded-xl px-4 text-black dark:text-white flex items-center justify-between">
                            <SelectRadix.Value placeholder="Selecione categoria" className="" />
                            <SelectRadix.Icon>
                              <ChevronDown />
                            </SelectRadix.Icon>
                          </SelectRadix.Trigger>

                          <SelectRadix.Portal>
                            <SelectRadix.Content className="bg-white dark:bg-drawerDark shadow-md rounded-xl overflow-hidden  z-[9999]">
                              <SelectRadix.ScrollUpButton className="flex items-center justify-center py-1">
                                <ChevronUp />
                              </SelectRadix.ScrollUpButton>

                              <SelectRadix.Viewport className="p-2">
                                {categorias
                                  .filter(c => c.tipo === tipo)
                                  .map(categoria => (
                                    <SelectRadix.Item
                                      key={categoria.id}
                                      value={categoria.id}
                                      className="flex items-center gap-2 px-4 py-2 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer dark:text-white text-black"
                                    >
                                      <SelectRadix.ItemText>
                                        <div className="flex items-center gap-2">
                                          <LocalIcon
                                            size={22}
                                            color={categoria.cor}
                                            name={categoria.icone as keyof typeof localIcons}
                                          />
                                          <span>{categoria.nome}</span>
                                        </div>
                                      </SelectRadix.ItemText>

                                      <SelectRadix.ItemIndicator className="ml-auto">
                                        ✓
                                      </SelectRadix.ItemIndicator>
                                    </SelectRadix.Item>
                                  ))}
                              </SelectRadix.Viewport>

                              <SelectRadix.ScrollDownButton className="flex items-center justify-center py-1">
                                <ChevronDown />
                              </SelectRadix.ScrollDownButton>
                            </SelectRadix.Content>
                          </SelectRadix.Portal>
                        </SelectRadix.Root>
                      </div>}
                    </> : <></>
                  }
                  {/* conta  */}
                  <div className="flex flex-col gap-1 w-full">
                    <Text className="font-semibold">Conta</Text>

                    <SelectRadix.Root value={conta} onValueChange={e => {
                      setConta(e)
                    }}>
                      <SelectRadix.Trigger className="h-10 w-full bg-slate-100 dark:bg-drawerDark rounded-xl px-4 text-black dark:text-white flex items-center justify-between">
                        <SelectRadix.Value />
                        <SelectRadix.Icon>
                          <ChevronDown />
                        </SelectRadix.Icon>
                      </SelectRadix.Trigger>

                      <SelectRadix.Portal>
                        <SelectRadix.Content className="bg-white dark:bg-drawerDark shadow-md rounded-xl overflow-hidden z-[9999]">
                          <SelectRadix.ScrollUpButton className="flex items-center justify-center py-1">
                            <ChevronUp />
                          </SelectRadix.ScrollUpButton>

                          <SelectRadix.Viewport className="p-2">
                            {contas
                              .map(conta => (
                                <SelectRadix.Item
                                  key={conta.id}
                                  value={conta.id}
                                  className="flex items-center gap-2 px-4 py-2 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer dark:text-white text-black ">
                                  <SelectRadix.ItemText >
                                    <div className="flex items-center gap-2 justify-between flex-1 ">
                                      <div className="flex items-center gap-2 ">
                                        <AccountIcon size={28} bankName={conta.icone as keyof typeof AccountsIcons} color={conta.cor} />
                                        <span>{conta.nome}</span>
                                      </div> -
                                      <span>{new Intl.NumberFormat(
                                        "pt-BR", {
                                        style: "currency",
                                        currency: "BRL",
                                      }).format(conta.valor)}</span>
                                    </div>
                                  </SelectRadix.ItemText>

                                  <SelectRadix.ItemIndicator className="ml-auto">
                                    ✓
                                  </SelectRadix.ItemIndicator>
                                </SelectRadix.Item>
                              ))}
                          </SelectRadix.Viewport>

                          <SelectRadix.ScrollDownButton className="flex items-center justify-center py-1">
                            <ChevronDown />
                          </SelectRadix.ScrollDownButton>
                        </SelectRadix.Content>
                      </SelectRadix.Portal>
                    </SelectRadix.Root>
                  </div>

                  {/* conta destino  */}
                  {
                    tipo === "transferencia" ? <>
                      <div className="flex flex-col gap-1 w-full">
                        <Text className="font-semibold">Conta destino</Text>

                        <SelectRadix.Root value={contaDestino} onValueChange={e => {
                          setContaDestino(e)
                        }}>
                          <SelectRadix.Trigger className="h-10 w-full bg-slate-100 dark:bg-drawerDark rounded-xl px-4 text-black dark:text-white flex items-center justify-between">
                            <SelectRadix.Value placeholder="Selecione categoria" className="" />
                            <SelectRadix.Icon>
                              <ChevronDown />
                            </SelectRadix.Icon>
                          </SelectRadix.Trigger>

                          <SelectRadix.Portal>
                            <SelectRadix.Content className="bg-white dark:bg-drawerDark shadow-md rounded-xl overflow-hidden  z-[9999]">
                              <SelectRadix.ScrollUpButton className="flex items-center justify-center py-1">
                                <ChevronUp />
                              </SelectRadix.ScrollUpButton>

                              <SelectRadix.Viewport className="p-2">
                                {contas
                                  .filter(contaDestino => contaDestino.id !== conta)
                                  .map(conta => (
                                    <SelectRadix.Item
                                      key={conta.id}
                                      value={conta.id}
                                      className="flex items-center gap-2 px-4 py-2 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer dark:text-white text-black">
                                      <SelectRadix.ItemText>
                                        <div className="flex items-center gap-2">
                                          <AccountIcon size={28} bankName={conta.icone as keyof typeof AccountsIcons} color={conta.cor} />
                                          <span>{conta.nome}</span>
                                        </div>
                                      </SelectRadix.ItemText>

                                      <SelectRadix.ItemIndicator className="ml-auto">
                                        ✓
                                      </SelectRadix.ItemIndicator>
                                    </SelectRadix.Item>
                                  ))}
                              </SelectRadix.Viewport>

                              <SelectRadix.ScrollDownButton className="flex items-center justify-center py-1">
                                <ChevronDown />
                              </SelectRadix.ScrollDownButton>
                            </SelectRadix.Content>
                          </SelectRadix.Portal>
                        </SelectRadix.Root>
                      </div>
                    </> : <></>
                  }
                </div>

                {tipo !== "transferencia" ?
                  <div className=" flex flex-col gap-3 ">

                    <div className="flex flex-col gap-1">

                      <div className="flex flex-col gap-2 w-full">
                        <Text className="font-semibold">Classificação financeira</Text></div>

                      <div className="flex w-full gap-3 justify-">

                        <SeloMovimentacao tipo="REGULAR" selected={seloSected} setSeloSected={setSeloSected} />
                        <SeloMovimentacao tipo="SAZONAL" selected={seloSected} setSeloSected={setSeloSected} />
                        <SeloMovimentacao tipo="EXTRAORDINARIA" selected={seloSected} setSeloSected={setSeloSected} />

                      </div>
                    </div>

                    <div className="flex justify-center">
                      <div onClick={() => {
                        setDatails(!datails);
                        if (!datails) {
                          setRepeat(false)
                        }

                      }} className="text-black dark:text-white flex  justify-center w-full cursor-pointer items-center font-medium">
                        {
                          !datails ? <><ChevronDown /></> : <><ChevronUp /></>
                        }
                      </div>
                    </div>

                    {datails &&
                      <ScrollArea.Root className="overflow-hidden relative">
                        <ScrollArea.Viewport className="h-[200px] mr-2 flex">

                          <div className="flex flex-col gap-3">


                            <div className="flex flex-col gap-3">

                              {!ehCartaoSelecionado &&
                                <>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold">Repetir transação</span>
                                    <Switch
                                      checkedIcon={false}
                                      uncheckedIcon={false}
                                      checked={repeat} onChange={(checked) => setRepeat(checked)} />
                                  </div>

                                  {repeat &&
                                    <div className="flex gap-4">
                                      <span className="w-full flex flex-col gap-1">
                                        Data do fim
                                        <input type="date" className="bg-slate-100 dark:bg-backgroundDark h-10 w-full rounded-lg px-4 text-black dark:text-white outline-none border dark:border-[#353751]" value={selectedDateFim} onChange={e => setSeletedDataFim(e.target.value)} />
                                      </span>
                                      <span className="w-full flex flex-col gap-1">
                                        Frequência
                                        <Select
                                          onChange={(event) => {
                                            setSelectedFrequencia(event.target.value);
                                          }}>
                                          <Option value="0">Selecione o frequência</Option>

                                          {frequencias.map(frequencia => (
                                            <Option key={frequencia} value={frequencia} >{frequencia}</Option>
                                          ))}
                                        </Select>
                                      </span>
                                    </div>}

                                </>}

                              {
                                ehCartaoSelecionado && <>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold">Parcelar compra</span>
                                    <Switch
                                      checkedIcon={false}
                                      uncheckedIcon={false}
                                      checked={parcela} onChange={(checked) => setParcela(checked)} />
                                  </div>

                                  {parcela && <>
                                    <div className="flex flex-col gap-2 w-full">
                                      <Text className="font-semibold">Número de parcelas</Text>


                                      <Select onChange={(event) => {
                                        setNumParcela(Number(event.target.value));
                                      }}>
                                        <Option value="0">Selecione</Option>
                                        {
                                          quantParcelas
                                            .map((numP) => (
                                              <Option value={String(numP)} >{numP}x {valor > 0 ? `de ${new Intl.NumberFormat(
                                                "pt-BR", {
                                                style: "currency",
                                                currency: "BRL",
                                              }).format(calcularValorParcelaPreview(1, numP))}` : ""}</Option>
                                            ))}
                                      </Select>
                                    </div>
                                  </>}
                                </>
                              }

                              {/* prazo pagamento */}
                              <div className="flex flex-col gap-1">
                                <Text className="font-semibold">Prazo de pagamento</Text>

                                
                                <div className="flex gap-3">
                                  <input type="date" className="bg-slate-100 dark:bg-backgroundDark h-10 flex-1 rounded-lg px-4 text-black dark:text-white outline-none border dark:border-[#353751] placeholder:text-slate-400" disabled={contas.find(cont => cont.id === conta)?.ehCartao} value={dataPagarAte}
                                    onChange={e => setDataPagarAte(e.target.value)}
                                    placeholder={dataSugerida || "Opcional"} />
                                </div>
                              </div>

                              {/* Detalhes de parcelas */}

                              {ehCartaoSelecionado ? <>
                                <div className="flex flex-col gap-1">
                                  <div>
                                    <div className="flex justify-between w-full py-2 border-b">
                                      <div className="font-medium">
                                        Parcela 1/{numParcelas}
                                      </div>
                                      <div className="text-gray-600">
                                        {fromZonedTime(dataLancamento, FUSO_PARCELAMENTO).toLocaleDateString('pt-BR', {
                                          timeZone: FUSO_PARCELAMENTO,
                                          day: '2-digit',
                                          month: '2-digit',
                                          year: 'numeric'
                                        })}
                                      </div>
                                      <div className="text-gray-600">
                                        {new Date(`${dataPagarAte}T12:00:00.000Z`).toLocaleDateString('pt-BR', {
                                          timeZone: FUSO_PARCELAMENTO,
                                          day: '2-digit',
                                          month: '2-digit',
                                          year: 'numeric'
                                        })}
                                      </div>
                                      <div className="font-bold">
                                        R$ {calcularValorParcelaPreview(1, numParcelas).toFixed(2)}
                                      </div>
                                    </div>

                                    {Array.from({ length: numParcelas - 1 }, (_, i) => i + 2).map((parcelaNumero) => {
                                      const dataLancamentoParcela = adicionarMesesMantendoDia(
                                        fromZonedTime(dataLancamento, FUSO_PARCELAMENTO),
                                        parcelaNumero - 1,
                                      );

                                      const lancamento = dataLancamentoParcela.toLocaleDateString('pt-BR', {
                                        timeZone: FUSO_PARCELAMENTO,
                                        day: '2-digit',
                                        month: '2-digit',
                                        year: 'numeric'
                                      });

                                      const vencimentoParcela = calcularDataPagamentoSugerida(
                                        dataLancamentoParcela,
                                        contaSelect,
                                      );

                                      const dataFormatada = vencimentoParcela
                                        ? new Date(`${vencimentoParcela}T12:00:00.000Z`).toLocaleDateString('pt-BR', {
                                            timeZone: FUSO_PARCELAMENTO,
                                            day: '2-digit',
                                            month: '2-digit',
                                            year: 'numeric'
                                          })
                                        : "—";

                                      return (
                                        <div key={parcelaNumero} className="flex justify-between w-full py-2 border-b">
                                          <div className="font-medium">
                                            Parcela {parcelaNumero}/{numParcelas}
                                          </div>
                                          <div className="text-gray-600">
                                            {lancamento}
                                          </div>
                                          <div className="text-gray-600">
                                            {dataFormatada}
                                          </div>
                                          <div className="font-bold">
                                            R$ {calcularValorParcelaPreview(parcelaNumero, numParcelas).toFixed(2)}
                                          </div>
                                        </div>
                                      );
                                    })
                                    }
                                  </div>
                                </div></> : <>
                              </>}

                            </div>

                          </div>
                        </ScrollArea.Viewport>
                        <ScrollArea.Scrollbar
                          className="my-1 select-none absolute right-0 bottom-0 bg-primary/25 rounded-full w-1 transition-colors duration-[160ms] ease-out"
                          orientation="vertical">
                          <ScrollArea.Thumb className="rounded-full w-full bg-primary cursor-pointer" />
                        </ScrollArea.Scrollbar>
                      </ScrollArea.Root>
                    }
                  </div>
                  : <></>}
              </div>
              <div className="flex gap-4">
                <Button typeButton="secondary" onClick={(e) => {
                  e.currentTarget.blur();   // remove foco
                  setOpen(false);
                }}>Cancelar</Button>

                <Button typeButton="primary" onClick={handleNewTransaction}>Salvar</Button>
              </div>
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal >
    </Dialog.Root >
  );
}

interface InputMoneyProps {
  value: number;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  addonBefore?: string;
  max?: number,
  className?: string
}

const DECIMAL_SIZE = 2;

export const InputMoney = ({ value, max, onChange, className, ...props }: InputMoneyProps) => {
  const [currentValue, setCurrentValue] = useState<string>(`${value}`);

  useEffect(() => {
    const valueString = `${value}`;

    if (!/\D/.test(valueString.replace('.', ''))) {
      setCurrentValue(value.toFixed(DECIMAL_SIZE).toString().replace('.', ','));
    }
  }, [value]);

  const handleOnChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const valueRemoved = event.target.value.replace(',', '');

    const sizeSlice = valueRemoved.length - DECIMAL_SIZE;
    const newValue = [valueRemoved.slice(0, sizeSlice), '.', valueRemoved.slice(sizeSlice)].join(
      '',
    );

    onChange({
      ...event,
      target: {
        ...event.target,
        value: newValue,
      },
    });
  };

  return (
    <div className={clsx('w-full rounded-lg outline-none flex items-center gap-4', {

    }, className)} >
      <span>R$</span>
      <input value={currentValue} onChange={handleOnChange} max={max} {...props} className='bg-transparent outline-none' />
    </div>
  );
};
