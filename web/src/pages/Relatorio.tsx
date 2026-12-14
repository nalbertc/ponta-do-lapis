import clsx from "clsx";
import { addDays, addMonths, addWeeks, differenceInDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from "date-fns";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
// import GaugeChart from 'react-gauge-chart';
import { BsCalendar } from "react-icons/bs";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { Button } from "../components/Button";
import { BarLineChart } from "../components/ChartBar";
import { Heading } from "../components/Heading";
import { MainDash } from "../components/MainDash";
import PeriodLabel from "../components/PeriodLabel";
import { PopoverCard } from "../components/Popover";
import { Sidebar } from "../components/Sidebar";
import { SidebarRight } from "../components/SidebarRight";
import { Text } from "../components/Text";
import { useGlobal } from "../contexts/GlobalContext";
import { api } from "../services/api";
import "../styles/admin.css";
import "../styles/dashboard.css";
import { parseLocalDate, toApiPeriod } from "../utils/datePeriod";
import { ResumoObrigacoes, TransacaoFiltradas } from "../utils/types";
import { toLocalDateTimeString } from "./Transacoes";

interface IBalancoPeriodo {
  valorReceitas: number;
  valorReceitasFuturas: number;
  valorDespesas: number;
  valorDespesasFuturas: number;
  balanco: number;
  projecao: number;
};

export interface IRelatorio {
  isf: number;
  avanco: {
    meses: {
      labels: string[];
      receitas: number[];
      despesas: number[];
      saldoAcumulado: number[];
    };
  };
  balancoPeriodo: IBalancoPeriodo;
  obrigacoes: ResumoObrigacoes;


  patrimonio: number;
  categorias: {
    id: string;
    nome: string;
    valor: number;
    cor: string;
    tipo: "despesa" | "receitas";
  }[];

  transacoes: TransacaoFiltradas[];
  transacoesPeriodosAnteriores: IBalancoPeriodo[]

}

export function dateFarmater(date: Date) {
  const formater = dayjs(date).locale("pt-br").format("DD/MM/YYYY HH:mm");
  return formater;
}
export type PeriodType = "semanal" | "mensal" | "semestral" | "personalizado";

function startOfSemester(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() < 6 ? 0 : 6, 1);
}

function endOfSemester(date: Date) {
  const inicio = startOfSemester(date);
  return new Date(inicio.getFullYear(), inicio.getMonth() + 6, 0, 23, 59, 59, 999);
}


interface ResultadoRelatorioAnalitico {
  status: "concluido";
  versaoContrato: "2.0";
  resumo: {
    periodo: { inicio: string; fimExclusivo: string };
    realizado: {
      receitas: string;
      despesas: string;
      saldo: string;
      quantidadeReceitas: number;
      quantidadeDespesas: number;
    };
    despesasPendentes: {
      valorPendente: string;
      quantidadePendente: number;
      valorAtrasado: string;
      quantidadeAtrasada: number;
    };
    futuro: {
      receitas: string;
      despesas: string;
      saldo: string;
      quantidadeReceitas: number;
      quantidadeDespesas: number;
    };
    projecoes: {
      receitas: string;
      despesas: string;
      saldo: string;
      quantidadeReceitas: number;
      quantidadeDespesas: number;
    };
    receitasNaoRealizadas: { valor: string; quantidade: number };
    quantidadeTransacoesForaPeriodo: number;
  };
  indicadores: {
    taxaPoupancaPercentual: string | null;
    comprometimentoRendaPercentual: string | null;
    concentracaoTop3CategoriasPercentual: string | null;
    mediaMensalDespesas: string | null;
    volatilidadeMensalDespesasPercentual: string | null;
    quantidadeMesesCompletos: number;
  };
  categorias: {
    totalDespesasRealizadas: string;
    quantidadeCategorias: number;
    categorias: {
      categoriaId: string | null;
      categoria: string;
      valor: string;
      quantidade: number;
      percentual: string;
    }[];
  };
  comparacaoPeriodos: {
    disponivel: boolean;
    motivo: string | null;
    atual?: { receitas: string; despesas: string; saldo: string };
    anterior?: { receitas: string; despesas: string; saldo: string };
    variacaoAbsoluta?: { receitas: string; despesas: string; saldo: string };
    variacaoPercentual?: {
      receitas: string | null;
      despesas: string | null;
      saldo: string | null;
    };
  };
  comparacaoTrimestres:
    | {
        disponivel: true;
        motivo: null;
        parcial: boolean;
        periodos: {
          trimestre1: { inicio: string; fimExclusivo: string };
          trimestre2: { inicio: string; fimExclusivo: string };
        };
        trimestre1: { receitas: string; despesas: string; saldo: string };
        trimestre2: { receitas: string; despesas: string; saldo: string };
        variacaoAbsoluta: { receitas: string; despesas: string; saldo: string };
        variacaoPercentual: {
          receitas: string | null;
          despesas: string | null;
          saldo: string | null;
        };
      }
    | {
        disponivel: false;
        motivo: string;
        periodos: {
          trimestre1: { inicio: string; fimExclusivo: string };
          trimestre2: { inicio: string; fimExclusivo: string };
        } | null;
      };
  evolucao: {
    periodo: { inicio: string; fimExclusivo: string; timeZone: string };
    agrupamentos: {
      inicio: string;
      fimExclusivo: string;
      rotulo: string;
      receitas: string;
      despesas: string;
      saldo: string;
      quantidadeReceitas: number;
      quantidadeDespesas: number;
      parcial: boolean;
    }[];
  };
  evolucaoCategorias: {
    periodo: { inicio: string; fimExclusivo: string; timeZone: string };
    granularidade: "diaria" | "semanal" | "mensal";
    categorias: {
      categoriaId: string | null;
      categoria: string;
      total: string;
      quantidade: number;
      agrupamentos: {
        inicio: string;
        fimExclusivo: string;
        rotulo: string;
        valor: string;
        quantidade: number;
        parcial: boolean;
      }[];
    }[];
  };
}

function formatarMoeda(valor: string | number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(valor));
}

export function Relatorio() {
  const [relatorio, setDashboard] = useState<IRelatorio>({} as IRelatorio)
  const [dataInicio, _setDataInicio] = useState(toLocalDateTimeString(startOfMonth(new Date())));
  const [dataFim, _setDataFim] = useState(toLocalDateTimeString(endOfMonth(new Date())));
  const { notifications } = useGlobal()

  const [refresh] = useState(false);
  const [analise, setAnalise] = useState<ResultadoRelatorioAnalitico | null>(null);
  const [gerandoAnalise, setGerandoAnalise] = useState(false);
  const [erroAnalise, setErroAnalise] = useState<string | null>(null);
  const [periodType, setPeriodType] = useState<PeriodType>("mensal");
  const [currentDate, setCurrentDate] = useState(new Date());

  const subPeriod = (date: Date) => {
    switch (periodType) {
      case "semanal": return subWeeks(date, 1);
      case "mensal": return subMonths(date, 1);
      case "semestral": return subMonths(date, 6);
      default: return date;
    }
  };

  const addPeriod = (date: Date) => {
    switch (periodType) {
      case "semanal": return addWeeks(date, 1);
      case "mensal": return addMonths(date, 1);
      case "semestral": return addMonths(date, 6);
      default: return date;
    }
  };

  const handlePrevious = () => {
    const start = parseLocalDate(dataInicio);
    const end = parseLocalDate(dataFim);
    if (periodType === "personalizado") {
      const days = differenceInDays(end, start) + 1;
      _setDataInicio(toLocalDateTimeString(subDays(start, days)));
      _setDataFim(toLocalDateTimeString(subDays(end, days)));
      return;
    }
    const inicioAnterior = subPeriod(start);
    const fimAnterior = subPeriod(end);
    _setDataInicio(toLocalDateTimeString(
      periodType === "semanal" ? startOfWeek(inicioAnterior, { weekStartsOn: 1 })
        : periodType === "mensal" ? startOfMonth(inicioAnterior)
          : startOfSemester(inicioAnterior)
    ));
    _setDataFim(toLocalDateTimeString(
      periodType === "semanal" ? endOfWeek(fimAnterior, { weekStartsOn: 1 })
        : periodType === "mensal" ? endOfMonth(fimAnterior)
          : endOfSemester(fimAnterior)
    ));
    setCurrentDate(subPeriod(currentDate));
  };

  const handleNext = () => {
    const start = parseLocalDate(dataInicio);
    const end = parseLocalDate(dataFim);
    if (periodType === "personalizado") {
      const days = differenceInDays(end, start) + 1;
      _setDataInicio(toLocalDateTimeString(addDays(start, days)));
      _setDataFim(toLocalDateTimeString(addDays(end, days)));
      return;
    }
    const inicioSeguinte = addPeriod(start);
    const fimSeguinte = addPeriod(end);
    _setDataInicio(toLocalDateTimeString(
      periodType === "semanal" ? startOfWeek(inicioSeguinte, { weekStartsOn: 1 })
        : periodType === "mensal" ? startOfMonth(inicioSeguinte)
          : startOfSemester(inicioSeguinte)
    ));
    _setDataFim(toLocalDateTimeString(
      periodType === "semanal" ? endOfWeek(fimSeguinte, { weekStartsOn: 1 })
        : periodType === "mensal" ? endOfMonth(fimSeguinte)
          : endOfSemester(fimSeguinte)
    ));
    setCurrentDate(addPeriod(currentDate));
  };


  const gerarAnalise = async () => {
    setGerandoAnalise(true);
    setErroAnalise(null);
    setAnalise(null);

    try {
      const periodo = toApiPeriod(dataInicio, dataFim);
      const { data } = await api.post<ResultadoRelatorioAnalitico>(
        "/relatorios/analitico",
        null,
        { params: { ...periodo, modalidade: periodType } },
      );
      setAnalise(data);
    } catch (error) {
      const resposta = error as {
        response?: { data?: { message?: string } };
      };
      setErroAnalise(
        resposta.response?.data?.message ??
        "Não foi possível gerar a análise. Tente novamente.",
      );
    } finally {
      setGerandoAnalise(false);
    }
  };

  useEffect(() => {
    setAnalise(null);
    setErroAnalise(null);
    (async () => {
      const periodo = toApiPeriod(dataInicio, dataFim);
      const { data } = await api.get("/relatorios", { params: periodo })

      setDashboard(data)
    })();
  }, [dataInicio, dataFim, refresh]);

  // -------------------------------------------





  console.log(relatorio)

  return (
    <div className="h-screen flex items-center justify-center relative ">
      <div className={clsx("AppGlass", {
      })}>
        <Sidebar selected={1} />
        <MainDash title="Relatório">
          <div className="w-full h-full flex flex-col gap-4 py-2 px-4" >
            <div className="w-full gap-4 flex flex-col">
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
                        const hoje = new Date();
                        setPeriodType("semestral");
                        setCurrentDate(hoje);
                        _setDataInicio(toLocalDateTimeString(startOfSemester(hoje)));
                        _setDataFim(toLocalDateTimeString(endOfSemester(hoje)));
                      }}>Semestral</button>
                      <button className="w-full flex items-center justify-center border-r px-2" onClick={() => {
                        const hoje = new Date();
                        setPeriodType("mensal");
                        setCurrentDate(hoje);
                        _setDataInicio(toLocalDateTimeString(startOfMonth(hoje)));
                        _setDataFim(toLocalDateTimeString(endOfMonth(hoje)));
                      }}>Mensal</button>
                      <button className="w-full flex items-center justify-center border-r px-2" onClick={() => {
                        const hoje = new Date();
                        setPeriodType("semanal");
                        setCurrentDate(hoje);
                        _setDataInicio(toLocalDateTimeString(startOfWeek(hoje, { weekStartsOn: 1 })));
                        _setDataFim(toLocalDateTimeString(endOfWeek(hoje, { weekStartsOn: 1 })));
                      }}>Semanal</button>
                      <button className="w-full flex items-center justify-center border-l px-2" onClick={() => setPeriodType("personalizado")}>Personalizado</button>
                    </div>
                  </div>
                </PopoverCard>
                <div className="select-block relative h-11 bg-cardLigth dark:bg-headerDark rounded-xl px-2 dark:text-white text-black items-center flex cursor-pointer gap-2 justify-between">
                  <FaChevronLeft onClick={handlePrevious} size={18} />
                  <PeriodLabel periodType={periodType} currentDate={currentDate} dataFim={dataFim} dataInicio={dataInicio} onChangeDataFim={_setDataFim} onChangeDataInicio={_setDataInicio} />
                  <FaChevronRight onClick={handleNext} size={18} />
                </div>
              </div>



            </div>


            <section className="rounded-lg border border-primary/30 bg-cardLigth dark:bg-cardDark p-4 flex flex-col gap-3">
              <div>
                <Heading size="sm">Análise financeira detalhada</Heading>
                <Text size="sm">
                  Processamento analítico sob demanda para o período selecionado.
                </Text>
              </div>
              <Button
                typeButton="primary"
                onClick={gerarAnalise}
                disabled={gerandoAnalise}
              >
                {gerandoAnalise ? "Gerando análise..." : "Gerar análise detalhada"}
              </Button>
              {erroAnalise && (
                <Text size="sm" className="text-despesa">{erroAnalise}</Text>
              )}
              {gerandoAnalise && (
                <Text size="sm">A análise está sendo processada. Isso pode levar alguns segundos.</Text>
              )}
            </section>

            {analise && (
              <section className="rounded-lg bg-cardLigth dark:bg-cardDark p-4 flex flex-col gap-4">
                <div>
                  <Heading size="sm">Resultado da análise</Heading>
                  <Text size="sm">
                    Valores realizados consideram somente movimentações classificadas como realizadas.
                  </Text>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {([
                    ["Receitas realizadas", analise.resumo.realizado.receitas],
                    ["Despesas realizadas", analise.resumo.realizado.despesas],
                    ["Saldo realizado", analise.resumo.realizado.saldo],
                  ] as const).map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-slate-400/30 p-3">
                      <Text size="sm">{label}</Text>
                      <div className="font-bold text-lg">{formatarMoeda(value)}</div>
                    </div>
                  ))}
                </div>

                <div>
                  <Heading size="sm">Movimentações futuras no período</Heading>
                  <Text size="sm">
                    Valores de ocorrências futuras dentro do período selecionado. No acompanhamento, podem incluir datas posteriores à referência da análise.
                  </Text>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-2">
                    {([
                      ["Receitas futuras", analise.resumo.futuro.receitas],
                      ["Despesas futuras", analise.resumo.futuro.despesas],
                      ["Saldo futuro", analise.resumo.futuro.saldo],
                    ] as const).map(([label, value]) => (
                      <div key={label} className="rounded-lg border border-slate-400/30 p-3">
                        <Text size="sm">{label}</Text>
                        <div className="font-bold text-lg">{formatarMoeda(value)}</div>
                      </div>
                    ))}
                  </div>
                  <Text size="sm">
                    {analise.resumo.futuro.quantidadeReceitas} receita(s) e {analise.resumo.futuro.quantidadeDespesas} despesa(s) futura(s).
                  </Text>
                </div>

                <div>
                  <Heading size="sm">Projeções no período</Heading>
                  <Text size="sm">
                    Ocorrências projetadas de agendamentos recorrentes dentro do período selecionado.
                  </Text>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-2">
                    {([
                      ["Receitas projetadas", analise.resumo.projecoes.receitas],
                      ["Despesas projetadas", analise.resumo.projecoes.despesas],
                      ["Saldo projetado", analise.resumo.projecoes.saldo],
                    ] as const).map(([label, value]) => (
                      <div key={label} className="rounded-lg border border-slate-400/30 p-3">
                        <Text size="sm">{label}</Text>
                        <div className="font-bold text-lg">{formatarMoeda(value)}</div>
                      </div>
                    ))}
                  </div>
                  <Text size="sm">
                    {analise.resumo.projecoes.quantidadeReceitas} receita(s) e {analise.resumo.projecoes.quantidadeDespesas} despesa(s) projetada(s).
                  </Text>
                </div>

                <div>
                  <Heading size="sm">Receitas não realizadas</Heading>
                  <Text size="sm">
                    Receitas previstas no período que ainda não foram realizadas.
                  </Text>
                  <div className="rounded-lg border border-slate-400/30 p-3 mt-2">
                    <div className="font-bold text-lg">
                      {formatarMoeda(analise.resumo.receitasNaoRealizadas.valor)}
                    </div>
                    <Text size="sm">
                      {analise.resumo.receitasNaoRealizadas.quantidade} ocorrência(s)
                    </Text>
                  </div>
                </div>

                <div>
                  <Heading size="sm">Indicadores financeiros</Heading>
                  <Text size="sm">
                    Indicadores calculados sobre receitas e despesas realizadas no período.
                  </Text>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-2">
                    {([
                      ["Taxa de poupança", analise.indicadores.taxaPoupancaPercentual],
                      ["Comprometimento da renda", analise.indicadores.comprometimentoRendaPercentual],
                      ["Concentração das 3 maiores categorias", analise.indicadores.concentracaoTop3CategoriasPercentual],
                    ] as const).map(([titulo, valor]) => (
                      <div key={titulo} className="rounded-lg border border-slate-400/30 p-3">
                        <Text size="sm">{titulo}</Text>
                        <div className="font-bold text-lg">
                          {valor === null
                            ? "Indisponível (sem base de cálculo)"
                            : `${Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`}
                        </div>
                      </div>
                    ))}
                    <div className="rounded-lg border border-slate-400/30 p-3">
                      <Text size="sm">Média mensal de despesas</Text>
                      <div className="font-bold text-lg">
                        {analise.indicadores.mediaMensalDespesas === null
                          ? "Indisponível (nenhum mês completo)"
                          : formatarMoeda(analise.indicadores.mediaMensalDespesas)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-400/30 p-3">
                      <Text size="sm">Volatilidade mensal das despesas</Text>
                      <div className="font-bold text-lg">
                        {analise.indicadores.volatilidadeMensalDespesasPercentual === null
                          ? analise.indicadores.quantidadeMesesCompletos < 3
                            ? "Indisponível (exige 3 meses completos)"
                            : "Indisponível (média mensal zero)"
                          : `${Number(analise.indicadores.volatilidadeMensalDespesasPercentual).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`}
                      </div>
                    </div>
                  </div>
                  <Text size="sm">
                    Média e volatilidade consideram {analise.indicadores.quantidadeMesesCompletos} mês(es) calendário completo(s). Meses parciais nas extremidades são desconsiderados; a volatilidade usa o desvio-padrão populacional e exige ao menos três meses completos.
                  </Text>
                </div>

                <div>
                  <Heading size="sm">Despesas não pagas no período</Heading>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                    <div className="rounded-lg border border-slate-400/30 p-3">
                      <Text size="sm">Pendentes</Text>
                      <div className="font-semibold">{formatarMoeda(analise.resumo.despesasPendentes.valorPendente)}</div>
                      <Text size="sm">{analise.resumo.despesasPendentes.quantidadePendente} ocorrência(s)</Text>
                    </div>
                    <div className="rounded-lg border border-slate-400/30 p-3">
                      <Text size="sm">Atrasadas</Text>
                      <div className="font-semibold">{formatarMoeda(analise.resumo.despesasPendentes.valorAtrasado)}</div>
                      <Text size="sm">{analise.resumo.despesasPendentes.quantidadeAtrasada} ocorrência(s)</Text>
                    </div>
                  </div>
                </div>

                <div>
                  <Heading size="sm">Despesas por categoria</Heading>
                  {analise.categorias.categorias.length ? (
                    <div className="mt-2 flex flex-col gap-2">
                      {analise.categorias.categorias.map((categoria) => (
                        <div key={categoria.categoriaId ?? categoria.categoria} className="flex flex-col gap-1">
                          <div className="flex justify-between gap-3 text-sm">
                            <span>{categoria.categoria}</span>
                            <span className="font-semibold whitespace-nowrap">
                              {formatarMoeda(categoria.valor)} · {Number(categoria.percentual).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-400/20 overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full"
                              style={{ width: `${Math.max(0, Math.min(100, Number(categoria.percentual)))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Text size="sm">Não há despesas realizadas por categoria neste período.</Text>
                  )}
                </div>

                <div>
                  <Heading size="sm">Comparação com o período anterior</Heading>
                  {analise.comparacaoPeriodos.disponivel && analise.comparacaoPeriodos.atual && analise.comparacaoPeriodos.anterior ? (
                    <div className="overflow-x-auto mt-2">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr>
                            <th className="py-2">Indicador</th>
                            <th className="py-2">Atual</th>
                            <th className="py-2">Anterior</th>
                            <th className="py-2">Variação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(["receitas", "despesas", "saldo"] as const).map((campo) => (
                            <tr key={campo} className="border-t border-slate-400/20">
                              <td className="py-2 capitalize">{campo}</td>
                              <td className="py-2">{formatarMoeda(analise.comparacaoPeriodos.atual![campo])}</td>
                              <td className="py-2">{formatarMoeda(analise.comparacaoPeriodos.anterior![campo])}</td>
                              <td className="py-2">
                                {analise.comparacaoPeriodos.variacaoPercentual?.[campo] == null
                                  ? "Indisponível (base zero)"
                                  : `${Number(analise.comparacaoPeriodos.variacaoPercentual?.[campo]).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <Text size="sm">Comparação indisponível: a janela de análise não cobre integralmente o período anterior.</Text>
                  )}
                </div>

                {periodType === "semestral" && (
                  <div>
                    <Heading size="sm">Comparação entre trimestres</Heading>
                    {analise.comparacaoTrimestres.disponivel ? (
                      <>
                        <Text size="sm">
                          {analise.comparacaoTrimestres.parcial
                            ? "Comparação do trecho transcorrido do segundo trimestre com o mesmo intervalo do primeiro trimestre."
                            : "Comparação entre os dois trimestres completos do semestre."}
                        </Text>
                        <Text size="sm">
                          Intervalos: 1º trimestre ({dayjs(analise.comparacaoTrimestres.periodos.trimestre1.inicio).format("DD/MM/YYYY")} a {dayjs(analise.comparacaoTrimestres.periodos.trimestre1.fimExclusivo).subtract(1, "millisecond").format("DD/MM/YYYY")}) · 2º trimestre ({dayjs(analise.comparacaoTrimestres.periodos.trimestre2.inicio).format("DD/MM/YYYY")} a {dayjs(analise.comparacaoTrimestres.periodos.trimestre2.fimExclusivo).subtract(1, "millisecond").format("DD/MM/YYYY")})
                        </Text>
                        <div className="overflow-x-auto mt-2">
                          <table className="w-full text-sm text-left">
                            <thead>
                              <tr>
                                <th className="py-2">Indicador</th>
                                <th className="py-2">1º trimestre</th>
                                <th className="py-2">2º trimestre{analise.comparacaoTrimestres.parcial ? " (parcial)" : ""}</th>
                                <th className="py-2">Variação</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(["receitas", "despesas", "saldo"] as const).map((campo) => (
                                <tr key={campo} className="border-t border-slate-400/20">
                                  <td className="py-2 capitalize">{campo}</td>
                                  <td className="py-2">{formatarMoeda(analise.comparacaoTrimestres.trimestre1[campo])}</td>
                                  <td className="py-2">{formatarMoeda(analise.comparacaoTrimestres.trimestre2[campo])}</td>
                                  <td className="py-2">
                                    {analise.comparacaoTrimestres.variacaoPercentual[campo] == null
                                      ? "Indisponível (base zero)"
                                      : `${Number(analise.comparacaoTrimestres.variacaoPercentual[campo]).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`}
                                    <span className="block text-xs text-slate-500">
                                      {formatarMoeda(analise.comparacaoTrimestres.variacaoAbsoluta[campo])}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    ) : (
                      <Text size="sm">
                        {analise.comparacaoTrimestres.motivo === "primeiro_trimestre_em_andamento"
                          ? "Comparação indisponível durante o primeiro trimestre: ainda não existe um trimestre anterior dentro do semestre."
                          : analise.comparacaoTrimestres.motivo === "janela_analise_insuficiente"
                            ? "Comparação indisponível: o histórico carregado não cobre integralmente os intervalos necessários."
                            : "Comparação entre trimestres indisponível para este período."}
                      </Text>
                    )}
                  </div>
                )}

                <div>
                  <Heading size="sm">Evolução das despesas por categoria</Heading>
                  <Text size="sm">
                    As cinco categorias com maior despesa realizada são exibidas individualmente; as demais, quando existirem, são agrupadas em Outras.
                  </Text>
                  {analise.evolucaoCategorias.categorias.length ? (
                    <div className="overflow-x-auto mt-2">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr>
                            <th className="py-2">Categoria</th>
                            {analise.evolucaoCategorias.categorias[0].agrupamentos.map((grupo) => (
                              <th key={grupo.inicio} className="py-2 px-2 whitespace-nowrap">
                                {grupo.rotulo}{grupo.parcial ? " *" : ""}
                              </th>
                            ))}
                            <th className="py-2">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analise.evolucaoCategorias.categorias.map((categoria) => (
                            <tr key={categoria.categoriaId ?? categoria.categoria} className="border-t border-slate-400/20">
                              <td className="py-2 pr-3">{categoria.categoria}</td>
                              {categoria.agrupamentos.map((grupo) => (
                                <td key={grupo.inicio} className="py-2 px-2 whitespace-nowrap">
                                  {formatarMoeda(grupo.valor)}
                                </td>
                              ))}
                              <td className="py-2 font-semibold whitespace-nowrap">{formatarMoeda(categoria.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <Text size="sm">Não há despesas realizadas por categoria no período analisado.</Text>
                  )}
                  <Text size="sm">* Agrupamento parcialmente coberto pelo período analisado. Valores sem movimentação são apresentados como zero.</Text>
                </div>

                <div>
                  <Heading size="sm">Evolução do período</Heading>
                  <div className="overflow-x-auto mt-2">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr>
                          <th className="py-2">Intervalo</th>
                          <th className="py-2">Receitas</th>
                          <th className="py-2">Despesas</th>
                          <th className="py-2">Saldo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analise.evolucao.agrupamentos.map((grupo) => (
                          <tr key={grupo.inicio} className="border-t border-slate-400/20">
                            <td className="py-2">{grupo.rotulo}{grupo.parcial ? " *" : ""}</td>
                            <td className="py-2">{formatarMoeda(grupo.receitas)}</td>
                            <td className="py-2">{formatarMoeda(grupo.despesas)}</td>
                            <td className="py-2">{formatarMoeda(grupo.saldo)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Text size="sm">* Agrupamento parcialmente coberto pelo período analisado.</Text>
                </div>
              </section>
            )}

            <div className="bg-cardLigth dark:bg-cardDark rounded-lg px-4 py-3">
              <Heading size="sm">Obrigações em aberto — visão geral</Heading>
              <Text size="sm">Esta seção considera todas as despesas não pagas, independentemente do período da análise.</Text>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 py-3">
                {([
                  ["Futuras", relatorio?.obrigacoes?.futuras],
                  ["Pendentes", relatorio?.obrigacoes?.pendentes],
                  ["Atrasadas", relatorio?.obrigacoes?.atrasadas],
                  ["Total em aberto", relatorio?.obrigacoes?.totalAberto],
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
              <div className="max-h-72 overflow-y-auto flex flex-col divide-y divide-slate-400/20">
                {relatorio?.obrigacoes?.itens?.length ? relatorio.obrigacoes.itens.map((item) => (
                  <div key={item.origem + item.id} className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <div>
                      <Text className="font-medium">{item.descricao || "Despesa"}</Text>
                      <Text size="sm">Vencimento: {dayjs(item.vencimento).format("DD/MM/YYYY")}</Text>
                    </div>
                    <div className="flex gap-3 items-center">
                      <Text>{new Intl.NumberFormat("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      }).format(item.valor)}</Text>
                      <span className={clsx("text-sm font-semibold", {
                        "text-receita": item.status === "futura",
                        "text-yellow-500": item.status === "pendente",
                        "text-despesa": item.status === "atrasada",
                      })}>
                        {item.status === "futura" ? "Futura" : item.status === "pendente" ? "Pendente" : "Atrasada"}
                      </span>
                    </div>
                  </div>
                )) : <Text size="sm">Nenhuma obrigação em aberto.</Text>}
              </div>
            </div>

            {/* avanço 12 messe  */}
            <div className="w-full gap-4 flex md:flex-row flex-col">
              <div className="dark:bg-cardDark bg-cardLigth rounded-lg px-4 py-2 w-full">
                <div className="h-10 flex items-center justify-between">
                  <Heading size="sm">Evolução ultimos 12 meses</Heading>

                </div>
                <BarLineChart values={relatorio?.avanco?.meses} />
              </div>
            </div>










          </div>
        </MainDash>

        {notifications && <SidebarRight />}
      </div >
    </div >
  )
}

