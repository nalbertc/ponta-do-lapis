import * as ScrollArea from "@radix-ui/react-scroll-area";
import clsx from "clsx";
import { addDays, addMonths, addWeeks, addYears, differenceInDays, endOfDay, endOfMonth, endOfWeek, endOfYear, startOfDay, startOfMonth, startOfWeek, startOfYear, subDays, subMonths, subWeeks, subYears } from "date-fns";
import dayjs from "dayjs";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
// import GaugeChart from 'react-gauge-chart';
import { BsCalendar } from "react-icons/bs";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { MdMoreVert } from "react-icons/md";
import { AccountsIcons } from "../assets/icons/accounts/accounts";
import { BarLineChart } from "../components/ChartBar";
import { ChartDroughnut } from "../components/ChartDougghnutCategory";
import { Heading } from "../components/Heading";
import { HoverCard } from "../components/HoverCard";
import { MainDash } from "../components/MainDash";
import { Option } from "../components/Option";
import PeriodLabel from "../components/PeriodLabel";
import { PopoverCard } from "../components/Popover";
import { RecentsTransactions } from "../components/RecentsTransactions";
import { Select } from "../components/Select";
import { Sidebar } from "../components/Sidebar";
import { SidebarRight } from "../components/SidebarRight";
import { Text } from "../components/Text";
import { useAuth } from "../contexts/AuthContext";
import { useDados } from "../contexts/DadosContext";
import { useGlobal } from "../contexts/GlobalContext";
import { api } from "../services/api";
import "../styles/admin.css";
import "../styles/dashboard.css";
import { IDashboard } from "../utils/types";
import { parseLocalDate, toApiPeriod } from "../utils/datePeriod";
import { AccountIcon } from "./Contas";
import { toLocalDateTimeString } from "./Transacoes";

export function dateFarmater(date: Date) {
  const formater = dayjs(date).locale("pt-br").format("DD/MM/YYYY HH:mm");
  return formater;
}
export type PeriodType = "dia" | "semana" | "mes" | "ano" | "personalizado";

export function Dashboard() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState<IDashboard>({} as IDashboard)
  const [transacaoTipo, setTransacaoTipo] = useState<"despesa" | "receita">("despesa")
  const [selectAvanco, setSelectAvanco] = useState<"meses" | "dias">("meses")
  const [dataInicio, _setDataInicio] = useState(toLocalDateTimeString(startOfMonth(new Date())));
  const [dataFim, _setDataFim] = useState(toLocalDateTimeString(endOfMonth(new Date())));
  const { notifications, setNumberNotif } = useGlobal()

  const [refresh] = useState(false);

  useEffect(() => {
    let consultaAtiva = true;

    (async () => {
      try {
        const periodo = toApiPeriod(dataInicio, dataFim);
        const { data } = await api.get("/dashboard", { params: periodo });

        if (consultaAtiva) {
          setDashboard(data);
        }
      } catch (erro) {
        if (consultaAtiva) {
          console.error("Erro ao carregar o dashboard:", erro);
        }
      }
    })();

    return () => {
      consultaAtiva = false;
    };
  }, [dataInicio, dataFim, refresh]);

  const quantidadeInsights = dashboard?.insights?.length ?? 0;

  useEffect(() => {
    setNumberNotif(quantidadeInsights);
  }, [quantidadeInsights, setNumberNotif]);

  // -------------------------------------------
  const [periodType, setPeriodType] = useState<PeriodType>("mes");
  const [currentDate, setCurrentDate] = useState(new Date());
  const { contas } = useDados()

  const handlePrevious = () => {
    const start = parseLocalDate(dataInicio);
    const end = parseLocalDate(dataFim);

    switch (periodType) {
      case "dia":
        _setDataInicio(toLocalDateTimeString(startOfDay(subPeriod(start))));
        _setDataFim(toLocalDateTimeString(endOfDay(subPeriod(end))));
        setCurrentDate(subPeriod(currentDate));
        break;

      case "semana":
        _setDataInicio(toLocalDateTimeString(startOfWeek(subPeriod(start), { weekStartsOn: 1 })));
        _setDataFim(toLocalDateTimeString(endOfWeek(subPeriod(end), { weekStartsOn: 1 })));
        setCurrentDate(subPeriod(currentDate));
        break;

      case "mes":
        _setDataInicio(toLocalDateTimeString(startOfMonth(subPeriod(start))));
        _setDataFim(toLocalDateTimeString(endOfMonth(subPeriod(end))));
        setCurrentDate(subPeriod(currentDate));
        break;

      case "ano":
        _setDataInicio(toLocalDateTimeString(startOfYear(subPeriod(start))));
        _setDataFim(toLocalDateTimeString(endOfYear(subPeriod(end))));
        setCurrentDate(subPeriod(currentDate));
        break;

      case "personalizado":
        const diffPrev = differenceInDays(end, start) + 1;
        _setDataInicio(toLocalDateTimeString(subDays(start, diffPrev)));
        _setDataFim(toLocalDateTimeString(subDays(end, diffPrev)));
        break;
    }
  };

  const handleNext = () => {
    const start = parseLocalDate(dataInicio);
    const end = parseLocalDate(dataFim);

    switch (periodType) {
      case "dia":
        _setDataInicio(toLocalDateTimeString(startOfDay(addPeriod(start))));
        _setDataFim(toLocalDateTimeString(endOfDay(addPeriod(end))));
        setCurrentDate(addPeriod(currentDate));
        break;

      case "semana":
        _setDataInicio(toLocalDateTimeString(startOfWeek(addPeriod(start), { weekStartsOn: 1 })));
        _setDataFim(toLocalDateTimeString(endOfWeek(addPeriod(end), { weekStartsOn: 1 })));
        setCurrentDate(addPeriod(currentDate));
        break;

      case "mes":
        _setDataInicio(toLocalDateTimeString(startOfMonth(addPeriod(start))));
        _setDataFim(toLocalDateTimeString(endOfMonth(addPeriod(end))));
        setCurrentDate(addPeriod(currentDate));
        break;

      case "ano":
        _setDataInicio(toLocalDateTimeString(startOfYear(addPeriod(start))));
        _setDataFim(toLocalDateTimeString(endOfYear(addPeriod(end))));
        setCurrentDate(addPeriod(currentDate));
        break;

      case "personalizado":
        const diffNext = differenceInDays(end, start) + 1;
        _setDataInicio(toLocalDateTimeString(addDays(start, diffNext)));
        _setDataFim(toLocalDateTimeString(addDays(end, diffNext)));
        break;
    }
  };

  const subPeriod = (date: Date) => {
    switch (periodType) {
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
    switch (periodType) {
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
    <div className="h-screen flex items-center justify-center relative ">
      <div className={clsx("AppGlass", {
      })}>
        <Sidebar selected={0} />
        <MainDash title={`Olá, ${user?.name}`}>
          <div className=" w-full h-full flex flex-col gap-4 py-2 px-4" >
            <div className="flex w-full justify-between gap-2 md:flex-row flex-col">
              <PopoverCard trigger={
                <div className="select-block relative w-full h-11 bg-cardLigth dark:bg-headerDark rounded-xl pl-4 pr-10 dark:text-white text-black items-center flex cursor-pointer gap-3">
                  <BsCalendar size={16} />
                  <div>Período</div>
                </div>
              }>
                <div className="flex flex-col gap-4 w-full">
                  <div className="h-10 rounded-lg border dark:bg-cardDark bg-cardLigth flex font-medium">
                    <button className="w-full flex items-center justify-center border-r px-2" onClick={() => {
                      setPeriodType("ano")
                      setCurrentDate(new Date())
                      _setDataInicio(toLocalDateTimeString(startOfYear(new Date())))
                      _setDataFim(toLocalDateTimeString(endOfYear(new Date())))
                    }}>12m</button>
                    <button className="w-full flex items-center justify-center border-r px-2" onClick={() => {
                      setPeriodType("mes")
                      setCurrentDate(new Date())
                      _setDataInicio(toLocalDateTimeString(startOfMonth(new Date())))
                      _setDataFim(toLocalDateTimeString(endOfMonth(new Date())))
                    }}>30d</button>
                    <button className="w-full flex items-center justify-center border-r px-2" onClick={() => {
                      setPeriodType("semana")
                      setCurrentDate(new Date())
                      _setDataInicio(toLocalDateTimeString(startOfWeek(new Date(), { weekStartsOn: 1 })))
                      _setDataFim(toLocalDateTimeString(endOfWeek(new Date(), { weekStartsOn: 1 })))
                    }}>7d</button>
                    <button className="w-full flex items-center justify-center px-2" onClick={() => {
                      setPeriodType("dia")
                      setCurrentDate(new Date())
                      _setDataInicio(toLocalDateTimeString(startOfDay(new Date())))
                      _setDataFim(toLocalDateTimeString(endOfDay(new Date())))
                    }}>24h</button>

                    <button className="w-full flex items-center justify-center border-l px-2" onClick={() => {
                      setPeriodType("personalizado")
                    }}>Pesonalizado</button>
                  </div>

                </div>
              </PopoverCard>

              <div className="select-block relative h-11 bg-cardLigth dark:bg-headerDark rounded-xl px-2 dark:text-white text-black items-center flex cursor-pointer gap-2 justify-between">
                <FaChevronLeft onClick={handlePrevious} size={18} />

                <PeriodLabel periodType={periodType} currentDate={currentDate} dataFim={dataFim} dataInicio={dataInicio} onChangeDataFim={_setDataFim} onChangeDataInicio={_setDataInicio} />

                <FaChevronRight onClick={handleNext} size={18} />

              </div>

              <div className="md:block gap-3 hidden">

              </div>
            </div>


            {/* ------------------ overview---------------------- */}
            <div className="bg-cardLigth dark:bg-cardDark flex flex-col w-full  px-4 rounded-lg ">
              <div className="h-12 flex items-center justify-between">
                <Heading size="md">Visão geral</Heading>
                <MdMoreVert color="#fff" size={20} />
              </div>
              <div className="flex gap-4 w-full flex-col md:flex-row justify-between border-t border-slate-400 py-3">
                <HoverCard trigger={
                  <div className="flex flex-col gap-2 cursor-pointer">
                    <div className="flex items-center gap-4">
                      <span className="text-slate-300 text-slate font-semibold">Despesas</span>
                    </div>
                    <div>
                      <span className="text-despesa font-bold text-xl">
                        {new Intl.NumberFormat(
                          "pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(
                          dashboard?.balancoPeriodo?.valorDespesas
                        )}
                      </span>
                    </div>

                  </div>} >
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 pb-1">Projeção para o período</span>

                    <div>
                      Despesas futuras: {" "}
                      {new Intl.NumberFormat(
                        "pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(
                        dashboard?.balancoPeriodo?.valorDespesasFuturas
                      )}
                    </div>
                  </div>
                </HoverCard>

                {/* ------------------ */}
                <HoverCard trigger={
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-4">
                      <span className="text-slate-300 text-slate font-semibold">Receitas</span>

                    </div>
                    <div>
                      <span className="text-receita font-bold text-xl">
                        {new Intl.NumberFormat(
                          "pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(
                          dashboard?.balancoPeriodo?.valorReceitas
                        )}
                      </span>
                    </div>
                  </div>} >
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 pb-1">Projeção para o período</span>

                    <div>
                      Receitas futuras: {" "}
                      {new Intl.NumberFormat(
                        "pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(
                        dashboard?.balancoPeriodo?.valorReceitasFuturas
                      )}
                    </div>
                  </div>
                </HoverCard>

                {/*  */}
                <HoverCard trigger={
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-4">
                      <span className="text-slate-300 text-slate font-semibold">Balanço</span>
                      {/* <AiOutlineRise /> */}
                    </div>
                    <div>
                      <span className={clsx("font-bold text-xl", {
                        "text-receita": dashboard?.balancoPeriodo?.balanco > 0,
                        "text-despesa": dashboard?.balancoPeriodo?.balanco < 0
                      })}>
                        {new Intl.NumberFormat(
                          "pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(
                          dashboard?.balancoPeriodo?.balanco
                        )}
                      </span>
                    </div>
                  </div>} >
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 pb-1">Projeção para o período</span>

                    <div>
                      Balanço: {" "}
                      {new Intl.NumberFormat(
                        "pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(
                        dashboard?.balancoPeriodo?.projecao
                      )}
                    </div>
                  </div>
                </HoverCard>

                {/*  */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-4">
                    <span className="text-slate-300 text-slate font-semibold">Saldo em contas</span>
                    {/* <AiOutlineRise /> */}
                  </div>
                  <div>
                    <span className={clsx("font-bold text-xl", {
                      "text-receita": dashboard?.patrimonio > 0,
                      "text-despesa": dashboard?.patrimonio < 0
                    })}>
                      {new Intl.NumberFormat(
                        "pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(
                        dashboard?.patrimonio
                      )}
                    </span>
                  </div>

                </div>

              </div>
            </div>

            <div className="bg-cardLigth dark:bg-cardDark rounded-lg px-4 py-3">
              <div className="mb-3">
                <Heading size="sm">Obrigações no período selecionado</Heading>
                <Text size="sm">Considera despesas registradas no período, sem incluir projeções.</Text>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {([
                  ["Futuras", dashboard?.obrigacoesPeriodo?.futuras],
                  ["Pendentes", dashboard?.obrigacoesPeriodo?.pendentes],
                  ["Atrasadas", dashboard?.obrigacoesPeriodo?.atrasadas],
                ] as const).map(([titulo, grupo]) => (
                  <div key={titulo} className="rounded-lg border border-slate-400/30 p-3">
                    <Text>{titulo}</Text>
                    <div className="font-bold text-lg">
                      {new Intl.NumberFormat("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(grupo?.valor ?? 0)}
                    </div>
                    <Text size="sm">{grupo?.quantidade ?? 0} obrigação(ões)</Text>
                  </div>
                ))}
              </div>
            </div>

            {/* --------------------- cards ------------------------------- */}
            <div className="w-full gap-4 flex md:flex-row flex-col">



              <div className="dark:bg-cardDark bg-cardLigth rounded-lg px-4 py-2 w-full">
                <div className="h-10 flex items-center justify-between">
                  <Heading size="sm">Evolução {selectAvanco === "dias" ? "no mês" : "no ano"}</Heading>
                  <div>
                    <Select onChange={(event) => {
                      setSelectAvanco(event.target.value as "meses" | "dias")
                    }}>
                      <Option value="meses">Meses do ano</Option>
                      <Option value="dias">Dias do mês</Option>
                    </Select>
                  </div>
                </div>
                <BarLineChart values={selectAvanco === "meses" ? dashboard?.avanco?.meses : dashboard?.avanco?.dias} />
              </div>
            </div>

            {/* ----------------------contas e insids----------------- */}
            <div className="flex gap-4 md:flex-row flex-col">
              <div className="bg-cardLigth flex flex-col w-full px-4 py-2 rounded-lg dark:bg-cardDark ">
                <div className="h-10 flex items-center justify-between " >
                  <Heading size="sm">Suas contas</Heading>

                </div>

                <ScrollArea.Root className="overflow-hidden relative py-1">
                  <ScrollArea.Viewport className="h-[200px]  mr-2">
                    <div className="flex flex-col gap-2">
                      {contas.map((conta, i) => (

                        <motion.div
                          key={i}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.2 }}
                          className={`dark:text-white text-black flex gap-2 border rounded-xl px-2 py-2 h-16 items-center`} style={{ borderColor: conta.cor }}
                        >
                          <div className={`p-1 rounded-xl `} style={{
                            backgroundColor: getBackgroundColor(conta.cor),

                          }}>
                            <AccountIcon size={32} bankName={conta.icone as keyof typeof AccountsIcons} color={conta.cor} />
                          </div>
                          <div className="flex justify-between w-full items-center">

                            <div className="flex flex-col">
                              <Text className="font-semibold">
                                {conta.nome}
                              </Text>
                              <Text size="sm">
                                {conta.descricao}
                              </Text>
                            </div>
                            <div className={clsx("font-medium", {
                              "text-receita": conta.valor > 0,
                              "text-despesa": conta.valor < 0
                            })} >

                              {new Intl.NumberFormat(
                                "pt-BR", {
                                style: "currency",
                                currency: "BRL",
                              }).format(conta.valor)}
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </ScrollArea.Viewport>
                  <ScrollArea.Scrollbar
                    className="my-1 select-none absolute right-0 bottom-0 bg-primary/25 rounded-full w-1 transition-colors duration-[160ms] ease-out"
                    orientation="vertical">
                    <ScrollArea.Thumb className="rounded-full w-full bg-primary cursor-pointer" />
                  </ScrollArea.Scrollbar>
                </ScrollArea.Root>

              </div>


              <div className="dark:bg-cardDark bg-cardLigth rounded-lg px-4 py-2">
                <div className="h-10 flex items-center justify-between">
                  <Heading size="sm">Categorias de {transacaoTipo === "despesa" ? "despesas" : "receitas"}</Heading>
                  <div>
                    <Select onChange={(event) => {
                      setTransacaoTipo(event.target.value as "despesa" | "receita")
                    }}>
                      <Option value="despesa">Despesas</Option>
                      <Option value="receita">Receitas</Option>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center h-full">
                  <ChartDroughnut categorias={dashboard?.categorias} tipo={transacaoTipo} />
                </div>
              </div>


            </div>

            {/* ----------------------- atividades recentes ------------------- */}
            <div className="flex gap-4 md:flex-row flex-col-reverse">
              <div className="bg-cardLigth flex flex-col w-full px-4 py-2 rounded-lg dark:bg-cardDark ">
                <div className="h-10 flex items-center justify-between " >
                  <Heading size="sm">Atividades recentes</Heading>

                </div>
                <ScrollArea.Root className="overflow-hidden relative py-1">
                  <ScrollArea.Viewport className="h-[300px]  mr-2">

                    <RecentsTransactions transacoes={dashboard?.atividadesRecentes} />

                  </ScrollArea.Viewport>
                  <ScrollArea.Scrollbar
                    className="my-1 select-none absolute right-0 bottom-0 bg-primary/25 rounded-full w-1 transition-colors duration-[160ms] ease-out"
                    orientation="vertical">
                    <ScrollArea.Thumb className="rounded-full w-full bg-primary cursor-pointer" />
                  </ScrollArea.Scrollbar>
                </ScrollArea.Root>
              </div>

            </div>

          </div>
        </MainDash>

        {
          notifications && <SidebarRight />
        }

      </div >
    </div >
  )
}

export const getBackgroundColor = (color: string) => {
  if (color.startsWith('#')) {
    // Converte HEX para RGB
    const hex = color.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${0.25})`;
  }
  // Se já for rgba ou outra format, ajusta a opacidade
  return color.replace(/[\d\.]+\)$/, `${0.25})`);
};
