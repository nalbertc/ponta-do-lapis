import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { BsCalendar } from "react-icons/bs";
import Swal from "sweetalert2";
import "../styles/admin.css";
import "../styles/dashboard.css";

import { addDays, addMonths, addWeeks, addYears, differenceInDays, endOfDay, endOfMonth, endOfWeek, endOfYear, startOfDay, startOfMonth, startOfWeek, startOfYear, subDays, subMonths, subWeeks, subYears } from "date-fns";
import dayjs from "dayjs";
import 'dayjs/locale/pt-br';
import { motion } from "framer-motion";
import { FaChevronLeft, FaChevronRight, FaRegCircleCheck, FaRegCircleXmark } from "react-icons/fa6";
import { localIcons } from "../assets/icons/importIcons";
import { Button } from "../components/Button";
import { MainDash } from "../components/MainDash";
import { Option } from "../components/Option";
import { Page } from "../components/Page";
import { Paginacao } from "../components/Pagination";
import PeriodLabel from "../components/PeriodLabel";
import { PopoverActions, PopoverCard } from "../components/Popover";
import { Select } from "../components/Select";
import { Sidebar } from "../components/Sidebar";
import { Text } from "../components/Text";
import { useDados } from "../contexts/DadosContext";
import { useGlobal } from "../contexts/GlobalContext";
import { api } from "../services/api";
import { date, filtroTransacoes, getUltimos30Dias } from "../utils/pageTransaction";
import { Transacao, TransacaoFiltradas } from "../utils/types";
import { parseLocalDate, toApiPeriod } from "../utils/datePeriod";
import { PeriodType } from "./Dashboard";

export interface TransacoesResponse {
  transacoes: Transacao[],
  total: number
}

export function Transacoes() {
  const { refresh, setRefresh } = useGlobal()
  const { categorias, contas } = useDados()
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [itensPorPagina, setItensPorPagina] = useState(15);
  const [transacoesFiltradas, setTransacoesFiltradas] = useState<TransacaoFiltradas[]>([]);
  const [dataInicio, setDataInicio] = useState(toLocalDateTimeString(startOfDay(getUltimos30Dias())));
  const [dataFim, setDataFim] = useState(toLocalDateTimeString(endOfDay(new Date()))
  );
  const [escolhaRadio, setEscolhaRadio] = useState<PeriodType | "30dias">("30dias");
  const [escolhaTransacao, setEscolhaTransacao] = useState<"receita" | "despesa" | "0">("0");
  const [escolhaCategoria, setEscolhaCategoria] = useState("0");
  const [escolhaConta, setEscolhaConta] = useState("0");
  const [transactions, setTransactions] = useState<TransacaoFiltradas[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const { data }: { data: TransacaoFiltradas[] } = await api.get("/transacoes/formatadas", {
          params: toApiPeriod(dataInicio, dataFim)
        });

        data.sort((a, b) => new Date(b.dataLancamento).getTime() - new Date(a.dataLancamento).getTime())

        setTransacoesFiltradas(data);
        setTransactions(data);
      } catch (error) {
        console.error(error);
      }
    })();
  }, [refresh, dataInicio, dataFim]);

  const isSameDay = (date1: Date, date2: Date): boolean => {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  };

  function handleFilter() {
    switch (escolhaRadio) {
      case "30dias":
        setDataInicio(toLocalDateTimeString(startOfDay(getUltimos30Dias())));
        setDataFim(toLocalDateTimeString(endOfDay(new Date())));
        break;
      case "dia":
        setDataInicio(toLocalDateTimeString(startOfDay(new Date())));
        setDataFim(toLocalDateTimeString(endOfDay(new Date())));
        break;

      case "semana":
        setDataInicio(toLocalDateTimeString(startOfWeek(new Date())));
        setDataFim(toLocalDateTimeString(endOfWeek(new Date())));
        break;

      case "mes":
        setDataInicio(toLocalDateTimeString(startOfMonth(new Date())));
        setDataFim(toLocalDateTimeString(endOfMonth(new Date())));
        break;

      case "ano":
        setDataInicio(toLocalDateTimeString(startOfYear(new Date())));
        setDataFim(toLocalDateTimeString(endOfYear(new Date())));
        break;

      case "personalizado":
        break;

      default:
        break;
    }

    const trnsasoesFiltradas = filtroTransacoes({
      transacoes: transactions, dataFim: parseLocalDate(dataFim), dataInicio: parseLocalDate(dataInicio), tipoTransacao: escolhaTransacao === "0" ? undefined : escolhaTransacao,
      categoria: escolhaCategoria === "0" ? undefined : escolhaCategoria,
      conta: escolhaConta === "0" ? undefined : escolhaConta
    })
    setTransacoesFiltradas(trnsasoesFiltradas)
    setPaginaAtual(1)
  }

  async function handlePayment(id: string, pago: boolean) {
    try {
      await api.put(`/transacoes/transacao/${id}`, { pago });
      setRefresh(!refresh)
      // Adicione uma notificação de sucesso
      Swal.fire({
        title: "Sucesso!",
        text: "A operação foi concluída.",
        icon: "success"
      });
    } catch (error) {
      console.error("Erro ao atualizar pagamento:", error);
      Swal.fire({
        title: "Erro!",
        text: "Não foi possível concluir a operação.",
        icon: "error"
      });
    }
  }

  async function handleExcluirTransacao(id: string) {
    Swal.fire({
      title: "Tem certeza?",
      text: "Você não poderá desfazer esta ação!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sim",
      cancelButtonText: "Não"
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await api.delete(`/transacoes/transacao/${id}`);
          setRefresh(!refresh)
          // Adicione uma notificação de sucesso
          Swal.fire({
            title: "Sucesso!",
            text: "A operação foi concluída.",
            icon: "success"
          });
        } catch (error) {
          console.error("Erro ao atualizar pagamento:", error);
          Swal.fire({
            title: "Erro!",
            text: "Não foi possível concluir a operação.",
            icon: "error"
          });
        }

        console.log("Usuário disse SIM");
      } else {
        console.log("Usuário disse NÃO");
      }
    });

  }

  const indicePrimeiroItem = (paginaAtual - 1) * itensPorPagina;
  const indiceUltimoItem = paginaAtual * itensPorPagina;

  const itensPaginaAtual = useMemo(() => {
    return transacoesFiltradas.slice(indicePrimeiroItem, indiceUltimoItem);
  }, [transacoesFiltradas, indicePrimeiroItem, indiceUltimoItem]);

  const transacoesAgrupadas = agruparPorData(itensPaginaAtual);

  // periodo

  const [_dataInicio, _setDataInicio] = useState(dataInicio);
  const [_dataFim, _setDataFim] = useState(dataFim);
  const [currentDate, setCurrentDate] = useState(new Date());

  const handlePrevious = () => {
    const start = parseLocalDate(dataInicio);
    const end = parseLocalDate(dataFim);

    switch (escolhaRadio) {
      case "dia":
        setDataInicio(toLocalDateTimeString(startOfDay(subPeriod(start))));
        setDataFim(toLocalDateTimeString(endOfDay(subPeriod(end))));
        setCurrentDate(subPeriod(currentDate));
        break;

      case "semana":
        setDataInicio(toLocalDateTimeString(startOfWeek(subPeriod(start))));
        setDataFim(toLocalDateTimeString(endOfWeek(subPeriod(end))));
        setCurrentDate(subPeriod(currentDate));
        break;

      case "mes":
        setDataInicio(toLocalDateTimeString(startOfMonth(subPeriod(start))));
        setDataFim(toLocalDateTimeString(endOfMonth(subPeriod(end))));
        setCurrentDate(subPeriod(currentDate));
        break;

      case "ano":
        setDataInicio(toLocalDateTimeString(startOfYear(subPeriod(start))));
        setDataFim(toLocalDateTimeString(endOfYear(subPeriod(end))));
        setCurrentDate(subPeriod(currentDate));
        break;

      case "personalizado":
        const diffPrev = differenceInDays(end, start) + 1;
        setDataInicio(toLocalDateTimeString(subDays(start, diffPrev)));
        setDataFim(toLocalDateTimeString(subDays(end, diffPrev)));
        break;
    }
  };

  const handleNext = () => {
    const start = parseLocalDate(dataInicio);
    const end = parseLocalDate(dataFim);

    switch (escolhaRadio) {
      case "dia":
        setDataInicio(toLocalDateTimeString(startOfDay(addPeriod(start))));
        setDataFim(toLocalDateTimeString(endOfDay(addPeriod(end))));
        setCurrentDate(addPeriod(currentDate));
        break;

      case "semana":
        setDataInicio(toLocalDateTimeString(startOfWeek(addPeriod(start))));
        setDataFim(toLocalDateTimeString(endOfWeek(addPeriod(end))));
        setCurrentDate(addPeriod(currentDate));
        break;

      case "mes":
        setDataInicio(toLocalDateTimeString(startOfMonth(addPeriod(start))));
        setDataFim(toLocalDateTimeString(endOfMonth(addPeriod(end))));
        setCurrentDate(addPeriod(currentDate));
        break;

      case "ano":
        setDataInicio(toLocalDateTimeString(startOfYear(addPeriod(start))));
        setDataFim(toLocalDateTimeString(endOfYear(addPeriod(end))));
        setCurrentDate(addPeriod(currentDate));
        break;

      case "personalizado":
        const diffNext = differenceInDays(end, start) + 1;
        setDataInicio(toLocalDateTimeString(addDays(start, diffNext)));
        setDataFim(toLocalDateTimeString(addDays(end, diffNext)));
        break;
    }
  };

  const subPeriod = (date: Date) => {
    switch (escolhaRadio) {
      case "dia":
        return subDays(date, 1);
      case "semana":
        return subWeeks(date, 1);
      case "mes":
        return subMonths(date, 1);
      case "ano":
        return subYears(date, 1);
      default:
        return date;
    }
  };

  const addPeriod = (date: Date) => {
    switch (escolhaRadio) {
      case "dia":
        return addDays(date, 1);
      case "semana":
        return addWeeks(date, 1);
      case "mes":
        return addMonths(date, 1);
      case "ano":
        return addYears(date, 1);
      default:
        return date;
    }
  };


  return (
    <Page>
      <Sidebar selected={2} />
      <div className="max-w-full w-full overflow-hidden h-full relative">
        <MainDash title="Transações">
          <div className="w-full h-full flex flex-col gap-4 py-2 px-2">
            {/* <div>
              <ModalNewTransaction categorias={categorias} contas={contas} trigger={
                <div className="h-10 w-full rounded-xl active:scale-105 shadow px-4 flex items-center justify-center gap-4 bg-primary text-white">
                  <FaPlus size={24} />
                </div>
              } />
            </div> */}
            <div className="bg-cardLigth dark:bg-cardDark rounded-md">

              {/* filtros  */}
              <div className="flex px-2 py-4 justify-between gap-2 items-end flex-wrap">
                <div className="flex flex-col gap-1">
                  <Text size="sm">Período</Text>

                  <div>
                    <PopoverCard trigger={

                      <div className="select-block relative w-full min-w-28 h-10 bg-slate-100 dark:bg-headerDark rounded-xl px-2 dark:text-white text-black items-center flex cursor-pointer gap-3">
                        <BsCalendar size={15} />
                        <div>{date(dataInicio)} - {date(dataFim)}</div>
                      </div>

                    }>
                      <div className="flex flex-col gap-4 w-full">
                        <div className="font-semibold">Selecione o período</div>

                        <div className="flex justify-between gap-4 radio-group flex-col">
                          <label className="flex gap-2 items-center">
                            <input type="radio" placeholder="" className="form-radio"
                              value="30dias"
                              checked={escolhaRadio === "30dias"}
                              onChange={(e) => setEscolhaRadio(e.target.value as PeriodType)}
                            />
                            <Text size="sm" className="whitespace-nowrap">Últimos 30 dias</Text>
                          </label>

                          <label className="flex gap-2 items-center">
                            <input type="radio" placeholder="" className="form-radio"
                              value="dia"
                              checked={escolhaRadio === "dia"}
                              onChange={(e) => setEscolhaRadio(e.target.value as PeriodType)}
                            />
                            <Text size="sm" className="whitespace-nowrap">Dia</Text>
                          </label>

                          <label className="flex gap-2 items-center">
                            <input type="radio" placeholder=""
                              value="semana"
                              checked={escolhaRadio === "semana"}
                              onChange={(e) => setEscolhaRadio(e.target.value as PeriodType)} />
                            <Text size="sm" className="whitespace-nowrap">Semana</Text>
                          </label>

                          <label className="flex gap-2 items-center">
                            <input type="radio" className="form-radio "
                              value="mes"
                              checked={escolhaRadio === "mes"}
                              onChange={(e) => setEscolhaRadio(e.target.value as PeriodType)} />
                            <Text size="sm" className="whitespace-nowrap">Mês</Text>
                          </label>

                          <label className="flex gap-2 items-center">
                            <input type="radio" className="form-radio "
                              value="ano"
                              checked={escolhaRadio === "ano"}
                              onChange={(e) => setEscolhaRadio(e.target.value as PeriodType)} />
                            <Text size="sm" className="whitespace-nowrap">Ano</Text>
                          </label>

                          <label className="flex gap-2 items-center">
                            <input type="radio" placeholder=""
                              value="personalizado"
                              checked={escolhaRadio === "personalizado"}
                              onChange={(e) => setEscolhaRadio(e.target.value as PeriodType)} />
                            <Text size="sm" className="whitespace-nowrap">Personalizar pesquisa</Text>
                          </label>
                        </div>


                        <div> {escolhaRadio === "30dias" ? <></> : <>
                          <div className="select-block relative h-11 bg-cardLigth dark:bg-headerDark rounded-xl px-2 dark:text-white text-black items-center flex  gap-2 justify-between">
                            <FaChevronLeft onClick={handlePrevious} size={18} className="cursor-pointer" />

                            <PeriodLabel periodType={escolhaRadio} currentDate={currentDate} dataFim={dataFim} dataInicio={dataInicio} onChangeDataFim={setDataFim} onChangeDataInicio={setDataInicio} />

                            <FaChevronRight onClick={handleNext} size={18} className="cursor-pointer" />

                          </div>
                        </>}

                        </div>

                      </div>
                    </PopoverCard>
                  </div>
                </div>

                <div className="flex-1 flex flex-col gap-1">
                  <Text size="sm">Tipo de transação</Text>
                  <Select onChange={(event) => {
                    setEscolhaTransacao(event.target.value as "receita" | "despesa" | "0");
                  }}>
                    <Option value="0">Todas</Option>
                    <Option value="despesa">Despesas</Option>
                    <Option value="receita">Receitas</Option>
                  </Select>
                </div>
                <div className="flex-1 flex flex-col gap-1">
                  <Text size="sm">Conta</Text>
                  <Select onChange={(event) => {
                    setEscolhaConta(event.target.value);
                  }}>
                    <Option value="0">Todas</Option>
                    {contas.map(conta => (
                      <Option key={conta.id} value={conta.id}>{conta.nome}</Option>
                    ))}
                  </Select>
                </div>
                <div className="flex-1 flex flex-col gap-1">
                  <Text size="sm">Categoria</Text>
                  <Select onChange={(event) => {
                    setEscolhaCategoria(event.target.value);
                  }}>
                    <Option value="0">Todas</Option>
                    {categorias.map(categoria => (
                      <Option key={categoria.id} value={categoria.id}>{categoria.nome}</Option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Button typeButton="primary"
                    onClick={handleFilter}
                  >Filtrar</Button>
                </div>
              </div>

              <div className="flex-col gap-4 px-2 py-2 w-full justify-between md:flex-row" >
                <div className="flex items-center gap-2 w-1/12">
                  <select className="dark:bg-headerDark bg-headerLight text-black dark:text-white border rounded-md p-1" onChange={(event) => {
                    setItensPorPagina(Number(event.target.value));
                  }}>
                    <Option value="15">15</Option>
                    <Option value="30">30</Option>
                    <Option value="50">50</Option>
                  </select>
                  <Text size="sm" className="whitespace-nowrap">Itens por página</Text>
                </div>
                <Paginacao totalItens={transacoesFiltradas.length} itensPorPagina={itensPorPagina} paginaAtual={paginaAtual} setPaginaAtual={setPaginaAtual} />

                <div className="hidden w-1/12 md:flex items-center gap-2 " />
              </div>

              <div>
                <div className=" h-12 flex items-center justify-between w-full px-2 gap-3 dark:text-white text-black font-medium">
                  {/* <div className=" w-[15%]">Data</div> */}
                  <div className="flex-1">Descrição</div>
                  <div className=" w-[15%] ">Valor</div>
                  <div className=" w-[10%] ">Pago</div>
                  <div className="w-[10%] flex justify-end">Ações</div>
                </div>

                {Object.entries(transacoesAgrupadas).map(([data, transacoesDoDia], i) => (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.2 }}

                    key={data} className={clsx("border-t dark:border-slate-600 border-slate-300",
                      {
                        "scale-[1.005] bg-slate-100 dark:bg-drawerDark/50": isSameDay(new Date(data), new Date()),
                      }
                    )} >

                    <div className="h-8 flex items-center px-2 font-semibold font-ubuntu dark:text-white">
                      {dayjs(data).locale("pt-br").format("DD/MM/YYYY, ddd")}
                    </div>
                    <div className="flex flex-col">


                      {transacoesDoDia?.map((transacao, i) => (

                        <PopoverActions
                          trigger={
                            <div key={`${transacao.id}+${i}`} className={clsx(" h-14 w-full flex items-center justify-between px-2 gap-3 dark:text-white text-black hover:scale-[1.01] dark:hover:bg-drawerDark transition hover:bg-slate-200",

                            )}>
                              <div className="flex flex-col items-start gap-1">

                                <div className="">
                                  {transacao.descricao}
                                </div>
                                <div className="text-xs font-light text-gray-400">
                                  {contas.find(conta => conta.id === transacao.contaId)?.nome} | {transacao.tipo === "transferencia" ? contas.find(conta => conta.id === transacao.contaDestinoId)?.nome : transacao.categoria || "Sem categoria"}
                                </div>

                              </div>

                              <div className="flex flex-col items-end gap-1">
                                <div className={clsx("", {
                                  "text-despesa": transacao.tipo === "despesa",
                                  "text-receita": transacao.tipo === "receita",
                                  "text-transferencia": transacao.tipo === "transferencia",
                                })}>{new Intl.NumberFormat(
                                  "pt-BR", {
                                  style: "currency",
                                  currency: "BRL",
                                }).format(transacao.tipo === "despesa" ? 0 - transacao.valor : transacao.valor)}</div>

                                <div className={clsx("", {
                                  "text-receita": transacao.pago,
                                  "text-despesa": !transacao.pago
                                })}>
                                  {transacao.pago ?
                                    <FaRegCircleCheck size={16} />
                                    :
                                    <FaRegCircleXmark size={16} />}
                                </div>
                              </div>


                            </div>

                          }>
                          <div className="">
                            <div className="cursor-pointer h-8 flex items-center " onClick={() => handlePayment(transacao.id!, !transacao.pago)}>Confirmar pagamento</div>

                            {transacao.origem === "transacao" ? <>

                              <div className="cursor-pointer h-8 flex items-center border-t dark:border-gray-600" onClick={() => handleExcluirTransacao(transacao.id!)}>Excluir transacao</div>
                            </> : <></>}

                          </div>
                        </PopoverActions>

                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </MainDash>
      </div>
    </Page >
  )
}

const agruparPorData = (transacoes: TransacaoFiltradas[]) => {
  return transacoes.reduce((acc, transacao) => {
    const { dataLancamento } = transacao;

    const data = dayjs(dataLancamento).format("YYYY/MM/DD")

    if (!acc[String(data)]) {
      acc[String(data)] = [];
    }
    acc[String(data)].push(transacao);
    return acc;
  }, {} as Record<string, TransacaoFiltradas[]>);
};


interface LocalIconProps {
  name: keyof typeof localIcons;
  size?: number;
  color?: string;
}

export const LocalIcon: React.FC<LocalIconProps> = ({ name, size = 28, color = '#000' }) => {
  const Icon = localIcons[name];

  if (!Icon) {
    console.warn(`Ícone "${name}" não encontrado.`);
    return null;
  }

  return <Icon width={size} height={size} style={{ color }} />;
};

export function toLocalDateTimeString(date: Date) {
  const pad = (n: number, size = 2) => String(n).padStart(size, "0");

  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes()) +
    ":" +
    pad(date.getSeconds()) +
    "." +
    pad(date.getMilliseconds(), 3)
  );
}