/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  BarChart,
  CartesianGrid,
  Bar as Charts,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import "../styles/admin.css";
import "../styles/dashboard.css";

import { useState } from "react";
import { FaX } from "react-icons/fa6";
import { Button } from "../components/Button";
import { Heading } from "../components/Heading";
import { Input } from "../components/Input";
import { MainDash } from "../components/MainDash";
import { Page } from "../components/Page";
import { Sidebar } from "../components/Sidebar";
import { Text } from "../components/Text";
import { api } from "../services/api";
import { Analise, Criterio, TransacaoAjustada } from "../utils/types";

import { BarElement, CategoryScale, Chart, LinearScale, LineElement, PointElement } from 'chart.js';
import { addDays, addMonths, addWeeks, addYears, differenceInDays, endOfDay, endOfMonth, endOfWeek, endOfYear, startOfDay, startOfMonth, startOfWeek, startOfYear, subDays, subMonths, subWeeks, subYears } from "date-fns";
import PeriodLabel from "../components/PeriodLabel";
import '../configs/chartConfig';
import { useDados } from "../contexts/DadosContext";
import { dateExib } from "../utils/pageTransaction";
import { PeriodType } from "./Dashboard";
Chart.register(BarElement, CategoryScale, LinearScale, LineElement, PointElement);

const criterios = [{
  id: "categoria", valor: "Categoria",
}, {
  id: "transacao", valor: "Transação",
}, {
  id: "status", valor: "Status da transação",
}, {
  id: "valor", valor: "Valor",
}]

export function SimuladorDecisoesFinanceiras() {
  const { categorias } = useDados()

  const [analise, setAnalise] = useState<Analise>({} as Analise);

  const [ajusteReceita, setAjusteReceita] = useState(0);
  const [ajusteDespesa, setAjusteDespesa] = useState(0);
  const [categoriasSelecionadas, setcategoriasSelecionadas] = useState<string[]>([]);
  const [criteriosSelecionadas, setcriteriosSelecionadas] = useState<string[]>([]);

  const [statusPagamento, setStatusPagamento] = useState<boolean | undefined>(undefined);

  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');

  // ==-----------------------------------

  const [valores, setValores] = useState<{
    valor: number | [number, number]
    condicao:
    | "igual"
    | "diferente"
    | "maiorQue"
    | "menorQue"
    | "entre"
  }[]>([]);

  const adicionarInputValor = () => {
    setValores([...valores, { valor: 0, condicao: "igual" }]); // Valor padrão inicial é um número
  };

  const atualizarValor = (
    index: number,
    campo: "valor" | "condicao",
    novoValor: number | [number, number] | string
  ) => {
    const novosValores = [...valores];

    if (campo === "condicao" && novoValor === "entre") {
      novosValores[index].valor = [0, 0]; // Define um array padrão para "entre"
    } else if (campo === "condicao" && novoValor !== "entre") {
      novosValores[index].valor = 0; // Volta para um valor único
    }

    novosValores[index] = {
      ...novosValores[index],
      [campo]: novoValor,
    };

    setValores(novosValores);
  };

  const atualizarIntervalo = (
    index: number,
    posicao: 0 | 1, // 0 para o primeiro valor, 1 para o segundo
    novoValor: number
  ) => {
    const novosValores = [...valores];
    if (Array.isArray(novosValores[index].valor)) {
      novosValores[index].valor[posicao] = novoValor;
      setValores(novosValores);
    } else {
      novosValores[index].valor = novoValor;
      setValores(novosValores);
    }
  };


  const removerInputValor = (index: number) => {
    const novosValores = valores.filter((_, i) => i !== index);
    setValores(novosValores);
  };

  // ==-----------------------------------
  const [descricoes, setDescricoes] = useState<string[]>([]);

  const adicionarInput = () => {
    setDescricoes([...descricoes, ""]); // Adiciona um input vazio
  };

  const atualizarDescricao = (index: number, valor: string) => {
    const novasDescricoes = [...descricoes];
    novasDescricoes[index] = valor; // Atualiza o valor no índice específico
    setDescricoes(novasDescricoes);
  };

  const removerInput = (index: number) => {
    const novasDescricoes = descricoes.filter((_, i) => i !== index);
    setDescricoes(novasDescricoes);
  };

  function hadleToggleCriterios(criterio: string) {
    if (criteriosSelecionadas.includes(criterio)) {
      const criteriosComRemocao = criteriosSelecionadas.filter(categ => categ !== criterio)

      setcriteriosSelecionadas(criteriosComRemocao)
    } else {
      const categorias = [...criteriosSelecionadas, criterio]

      setcriteriosSelecionadas(categorias)
    }
  }

  function hadleToggleCategorias(categoria: string) {
    if (categoriasSelecionadas.includes(categoria)) {
      const categoriasComRemocao = categoriasSelecionadas.filter(categ => categ !== categoria)

      setcategoriasSelecionadas(categoriasComRemocao)
    } else {
      const categorias = [...categoriasSelecionadas, categoria]

      setcategoriasSelecionadas(categorias)
    }
  }

  async function handleAnaliseCenarios(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      if (
        ajusteDespesa === 0 &&
        ajusteReceita === 0
      ) {
        alert("Vc precisa adicionar uma porcentegem de ajuste.");
        return; // Interrompe a execução se nenhuma condição for atendida
      }

      if (!inicio || !fim) {
        alert("As datas de início e fim são obrigatórias.");
        return; // Interrompe se as datas não forem fornecidas
      }

      if (criteriosSelecionadas.includes("status") && statusPagamento === undefined) {
        alert("Selecione um status de pagamento")
        return
      }

      const criarCriterios = (valores: string[], campo: keyof TransacaoAjustada): Criterio[] => {
        return valores.map((valor) => ({
          valor,
          campo,
          condicao: "igual",
        }));
      };

      console.log(criteriosSelecionadas)

      const criterios: Criterio[] = [
        ...(criteriosSelecionadas.includes("categoria")
          ? criarCriterios(categoriasSelecionadas, "categoria")
          : []),
        ...(criteriosSelecionadas.includes("transacao")
          ? criarCriterios(descricoes, "descricao")
          : []),
        ...(criteriosSelecionadas.includes("valor")
          ? valores.map((valor) => ({
            valor: valor.valor,
            condicao: valor.condicao,
            campo: "valor" as keyof TransacaoAjustada,
          }))
          : []),
      ];

      console.log(criteriosSelecionadas.includes("status"))

      const { data } = await api.post(`/dashboard/projecoes`, {
        criterios,
        status: criteriosSelecionadas.includes("status") ? Boolean(statusPagamento) : undefined,
        ajusteDespesa,
        ajusteReceita,
        inicio,
        fim
      },)

      setAnalise(data)
      console.log(data)
    } catch (error) {
      console.log(error)
    }
  }

  const datavd = [
    {
      name: "Receitas",
      receitaApurada: analise.resultados?.receita,
      receitaFutura: analise.resultados?.receitaPrevista
    },
    {
      name: "Receitas Ajustadas",
      receitaApurada: analise.resultados?.receitasApuradasAjustadas,
      receitaFutura: analise.resultados?.receitasPrevistaAjustadas
    },
    {
      name: "Despesas",
      receitaApurada: analise.resultados?.despesa,
      receitaFutura: analise.resultados?.despesaPrevista

    },
    {
      name: "Despesas Ajustadas",
      receitaApurada: analise.resultados?.despesasaAPuradasAjustadas,
      receitaFutura: analise.resultados?.despesasPrevistaAjustadas
    },
    {
      name: "Saldo",
      receitaApurada: analise.resultados?.saldo,
      receitaFutura: analise.resultados?.saldoPrevisto

    },
    {
      name: "Saldo Ajustado",
      receitaApurada: analise.resultados?.saldoApuradoAjustado,
      receitaFutura: analise.resultados?.saldoprevistoAjustado
    }
  ];

  const [periodType, setPeriodType] = useState<PeriodType>("mes");
  const [currentDate, setCurrentDate] = useState(new Date());

  const handlePrevious = () => {
    if (periodType === "personalizado" && inicio && fim) {
      const diff = differenceInDays(fim, inicio) + 1;
      setInicio(subDays(inicio, diff).toISOString());
      setFim(subDays(fim, diff).toISOString());
    } else {
      setInicio(subPeriod(new Date(inicio)).toISOString())
      setFim(subPeriod(new Date(fim)).toISOString())
      setCurrentDate(subPeriod(currentDate));
    }
  };

  const handleNext = () => {
    if (periodType === "personalizado" && inicio && fim) {
      const diff = differenceInDays(fim, inicio) + 1;
      setInicio(addDays(inicio, diff).toISOString());
      setFim(addDays(fim, diff).toISOString());
    } else {
      setInicio(addPeriod(new Date(inicio)).toISOString())
      setFim(addPeriod(new Date(fim)).toISOString())
      setCurrentDate(addPeriod(currentDate));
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

  return (
    <Page>
      <Sidebar selected={5} />
      <div className="max-w-full w-full overflow-hidden h-full relative">
        <MainDash>
          <div className=" w-full h-full flex flex-col gap-4 py-2 px-4">
            <div className="">
              <Heading size="lg">Simulador de Decisões Financeiras</Heading>
            </div>

            <div className="flex flex-col gap-2">
              <form className="bg-cardLigth dark:bg-cardDark rounded-md p-4 dark:text-white text-black" onSubmit={handleAnaliseCenarios}>

                <div className="flex gap-2">

                  <div className='flex flex-col gap-1 w-full'>
                    <Text className='font-bold '>Ajuste nas receitas</Text>

                    <div className="group flex items-center rounded-md px-2 bg-slate-100 dark:bg-backgroundDark  w-full  text-black dark:text-white outline-none border dark:border-[#353751] h-10">
                      <input type="number" className=" h-8 text-end px-2 w-full bg-transparent focus:outline-none"
                        value={ajusteReceita} onChange={e => setAjusteReceita(Number(e.target.value))} required={ajusteReceita !== 0} />
                      <span>%</span>
                    </div>
                  </div>

                  <div className='flex flex-col gap-1 w-full'>
                    <Text className='font-bold '>Ajuste nas despesas</Text>

                    <div className="group flex items-center rounded-md px-2 bg-slate-100 dark:bg-backgroundDark  w-full  text-black dark:text-white outline-none border dark:border-[#353751] h-10">
                      <input type="number" className=" h-8 text-end px-2 w-full bg-transparent focus:outline-none" value={ajusteDespesa}
                        onChange={e => setAjusteDespesa(Number(e.target.value))} />
                      <span>%</span>
                    </div>
                  </div>

                </div>
                <br />
                <div className="flex gap-2">

                  <div className="flex flex-col gap-4 w-full">
                    <div className="flex gap-4">
                      <div className="h-10 rounded-lg border dark:bg-cardDark bg-cardLigth flex font-medium">
                        <button className="w-12 flex items-center justify-center border-r" onClick={() => {
                          setPeriodType("ano")
                          setInicio(startOfYear(new Date()).toISOString())
                          setFim(endOfYear(new Date()).toISOString())
                        }}>12m</button>
                        <button className="w-12 flex items-center justify-center border-r" onClick={() => {
                          setPeriodType("mes")
                          setInicio(startOfMonth(new Date()).toISOString())
                          setFim(endOfMonth(new Date()).toISOString())
                        }}>30d</button>
                        <button className="w-12 flex items-center justify-center border-r" onClick={() => {
                          setPeriodType("semana")
                          setInicio(startOfWeek(new Date()).toISOString())
                          setFim(endOfWeek(new Date()).toISOString())
                        }}>7d</button>
                        <button className="w-12 flex items-center justify-center " onClick={() => {
                          setPeriodType("dia")
                          setInicio(startOfDay(new Date()).toISOString())
                          setFim(endOfDay(new Date()).toISOString())
                        }}>24h</button>

                        <button className="w-12 flex items-center justify-center " onClick={() => {
                          setPeriodType("personalizado")

                          {
                            periodType === "personalizado" ? <div>
                              <div className="flex flex-col gap-1 w-full" >
                                <Text>Data inicial</Text>
                                <input type="date" className="bg-backgroundLight dark:bg-headerDark h-8 px-4 rounded-md w-full" value={dateExib(inicio)} onChange={e => setInicio(e.target.value)} />
                              </div>

                              <div className="flex flex-col gap-1 w-full">
                                <Text>Data final</Text>
                                <input type="date" className="bg-backgroundLight dark:bg-headerDark h-8 px-4 rounded-md w-full" value={dateExib(fim)} onChange={e => setFim(e.target.value)} />
                              </div>
                            </div> : <></>
                          }

                        }}>Pesonalizado</button>
                      </div>



                    </div>
                  </div>
                  <div className=" 6">
                    <div className="flex items-center gap-2">
                      <button onClick={handlePrevious} className="px-2 py-1 rounded">
                        ◀
                      </button>

                      <PeriodLabel periodType={periodType} currentDate={currentDate} dataFim={fim} dataInicio={inicio} onChangeDataFim={setFim} onChangeDataInicio={setInicio} />

                      <button onClick={handleNext} className="px-2 py-1 rounded">
                        ▶
                      </button>
                    </div>
                  </div>

                </div>
                <br />

                {criterios.map(criterio => (
                  <div key={criterio.id}>
                    <label className="flex gap-1 flex-col">
                      <div className="flex gap-2">
                        <input type="checkbox"
                          onChange={() => hadleToggleCriterios(criterio.id)}
                          checked={criteriosSelecionadas.includes(criterio.id)}
                          disabled={ajusteDespesa === 0 && ajusteReceita === 0}
                        />
                        <Heading size="sm">{criterio.valor}</Heading>
                      </div>

                      {criterio.id === "categoria" && criteriosSelecionadas.includes(criterio.id) ?
                        <div className="pl-4">
                          {categorias
                            .filter(categ => {
                              // Filtra apenas as categorias do tipo correspondente e se o ajuste for diferente de zero
                              if (ajusteDespesa !== 0 && categ.tipo === 'despesa') {
                                return true;
                              }
                              if (ajusteReceita !== 0 && categ.tipo === 'receita') {
                                return true;
                              }
                              return false;
                            })
                            .map(categoria => (
                              <div key={categoria.id}>
                                <label className="flex items-center gap-1">
                                  <input type="checkbox"
                                    onChange={() => hadleToggleCategorias(categoria.nome)}
                                    checked={categoriasSelecionadas.includes(categoria.nome)}

                                  />
                                  <span>{categoria.nome}</span>
                                </label>
                              </div>
                            ))}

                        </div> : <></>
                      }

                      {criterio.id === "transacao" && criteriosSelecionadas.includes(criterio.id) ?
                        <div className="pl-4">

                          {descricoes.map((descricao, index) => (
                            <div key={index} className="flex items-center gap-2">
                              <Input
                                type="text"
                                value={descricao}
                                onChange={(e) => atualizarDescricao(index, e.target.value)}
                                placeholder={`Descrição ${index + 1}`}
                              />
                              <button type="button" className="cursor-pointer" onClick={() => removerInput(index)}>
                                <FaX />
                              </button>
                            </div>
                          ))}
                          <Button type="button" typeButton="primaryDark" onClick={adicionarInput}>Adicionar Input</Button>
                        </div>
                        : <></>}

                      {criterio.id === "status" && criteriosSelecionadas.includes(criterio.id) ?
                        <fieldset className="pl-4">
                          <div >
                            <label className="flex items-center gap-1">
                              <input type="radio"
                                name="statusPagamento"
                                value="true"
                                checked={statusPagamento === true}
                                onChange={() => setStatusPagamento(true)}
                                className="form-radio text-blue-600"
                              />

                              <span>Pagas</span>
                            </label>
                          </div>

                          <div >
                            <label className="flex items-center gap-1">
                              <input type="radio"
                                name="statusPagamento"
                                value="false"
                                checked={statusPagamento === false}
                                onChange={() => setStatusPagamento(false)}
                                className="form-radio text-blue-600"
                              />

                              <span>Não pagas</span>
                            </label>
                          </div>

                        </fieldset>
                        : <></>}

                      {criterio.id === "valor" && criteriosSelecionadas.includes(criterio.id) ?
                        <div className="pl-4">

                          {valores.map((item, index) => (
                            <div key={index} className="flex items-center gap-2">
                              {/* <Input
                                type="number"
                                value={Array.isArray(item.valor) ? JSON.stringify(item.valor) : item.valor}
                                onChange={(e) => atualizarDescricao(index, e.target.value)}
                                placeholder={`Descrição ${index + 1}`}
                              /> */}
                              <select
                                value={item.condicao}
                                onChange={(e) => atualizarValor(index, "condicao", e.target.value)}
                                className="border p-1"
                              >
                                <option value="igual">Igual</option>
                                <option value="diferente">Diferente</option>
                                <option value="maiorQue">Maior que</option>
                                <option value="menorQue">Menor que</option>
                                <option value="entre">Entre</option>
                              </select>

                              {item.condicao === "entre" && Array.isArray(item.valor) ? (
                                <div className="flex gap-2">
                                  <input
                                    type="number"
                                    value={item.valor[0]}
                                    onChange={(e) => atualizarIntervalo(index, 0, Number(e.target.value))}
                                    placeholder="Valor inicial"
                                    className="border p-1"
                                  />
                                  <input
                                    type="number"
                                    value={item.valor[1]}
                                    onChange={(e) => atualizarIntervalo(index, 1, Number(e.target.value))}
                                    placeholder="Valor final"
                                    className="border p-1"
                                  />
                                </div>
                              ) : (
                                <input
                                  type="number"
                                  value={typeof item.valor === "number" ? item.valor : ""}
                                  onChange={(e) => atualizarValor(index, "valor", Number(e.target.value))}
                                  placeholder="Digite o valor"
                                  className="border p-1"
                                />
                              )}


                              <button type="button" className="cursor-pointer" onClick={() => removerInputValor(index)}>
                                <FaX />
                              </button>
                            </div>
                          ))}
                          <Button type="button" typeButton="primaryDark" onClick={adicionarInputValor}>Adicionar Input</Button>
                        </div>
                        : <></>}

                    </label>
                  </div>
                ))}

                <br />

                <div>

                  <Heading>Analise</Heading>

                </div>

                <div>

                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={datavd}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Charts
                        dataKey="receitaApurada"
                        stackId="a"
                        fill="#4ade80" // verde
                        name="Receita Apurada"
                      />
                      <Charts
                        dataKey="receitaFutura"
                        stackId="a"
                        fill="#22d3ee" // azul
                        name="Receita Futura"
                      />
                    </BarChart>
                  </ResponsiveContainer>

                </div>

                <div><Button type="submit" typeButton="primary">Alisar</Button></div>
              </form>
            </div>
          </div>
        </MainDash>
      </div>
    </Page >
  )
}