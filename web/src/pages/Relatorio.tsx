import clsx from "clsx";
import { endOfMonth, startOfMonth } from "date-fns";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
// import GaugeChart from 'react-gauge-chart';
import GaugeChart from 'react-gauge-component';
import { BarLineChart } from "../components/ChartBar";
import { Heading } from "../components/Heading";
import { MainDash } from "../components/MainDash";
import { Sidebar } from "../components/Sidebar";
import { SidebarRight } from "../components/SidebarRight";
import { Text } from "../components/Text";
import { useGlobal } from "../contexts/GlobalContext";
import { api } from "../services/api";
import "../styles/admin.css";
import "../styles/dashboard.css";
import { ResumoObrigacoes, TransacaoFiltradas } from "../utils/types";
import { toApiPeriod } from "../utils/datePeriod";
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
export type PeriodType = "dia" | "semana" | "mes" | "ano" | "personalizado";

export function Relatorio() {
  const [relatorio, setDashboard] = useState<IRelatorio>({} as IRelatorio)
  const [dataInicio, _setDataInicio] = useState(toLocalDateTimeString(startOfMonth(new Date("2025-12-20"))));
  const [dataFim, _setDataFim] = useState(toLocalDateTimeString(endOfMonth(new Date("2025-12-20"))));
  const { notifications, setNumberNotif } = useGlobal()

  const [refresh] = useState(false);

  useEffect(() => {
    (async () => {
      const periodo = toApiPeriod(dataInicio, dataFim);
      const { data } = await api.get("/relatorios", { params: periodo })

      setDashboard(data)
    })();
  }, [dataInicio, dataFim, refresh]);

  // -------------------------------------------





  async function handlenewRelatorio() {
    try {

      await api.post("/relatorios/novo")

    } catch (error) {
      alert(error)
    }
  }

  console.log(relatorio)

  return (
    <div className="h-screen flex items-center justify-center relative ">
      <div className={clsx("AppGlass", {
      })}>
        <Sidebar selected={1} />
        <MainDash title="Relatório">
          <div className="w-full h-full flex flex-col gap-4 py-2 px-4" >
            <div className="w-full gap-4 flex flex-col">

              <div className="w-full flex flex-col">
                <Text>Período atual</Text>
                <div className="flex md:flex-row flex-col gap-4">
                  <Text>
                    Receitas:  {new Intl.NumberFormat(
                      "pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(
                      relatorio?.balancoPeriodo?.valorReceitas
                    )}
                  </Text>
                  <Text>
                    Despesas: {new Intl.NumberFormat(
                      "pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(
                      relatorio?.balancoPeriodo?.valorDespesas
                    )}
                  </Text>
                  <Text>
                    Saldo: {new Intl.NumberFormat(
                      "pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(
                      relatorio?.balancoPeriodo?.balanco
                    )}

                  </Text>
                </div>
              </div>

              {
                relatorio?.transacoesPeriodosAnteriores?.map((item, i) => (
                  <div className="w-full flex flex-col">
                    <Text>Período {-1 - i}</Text>
                    <div className="flex md:flex-row flex-col gap-4">

                      <Text>
                        Receitas:  {new Intl.NumberFormat(
                          "pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(
                          item.valorReceitas
                        )}
                      </Text>
                      <Text>
                        Despesas: {new Intl.NumberFormat(
                          "pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(
                          item.valorDespesas
                        )}
                      </Text>
                      <Text>
                        Saldo: {new Intl.NumberFormat(
                          "pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }).format(
                          item.balanco
                        )}

                      </Text>

                    </div>
                  </div>
                ))
              }
            </div>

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


            {/* ---------------insights ------------------ */}
            <div className="bg-cardLigth flex flex-col px-4 py-2 rounded-lg dark:bg-cardDark ">
              <div className="h-10 flex items-center justify-between " >
                <Heading size="sm">Diagnóstico saúde financeira</Heading>
              </div>

              <div className="">
                <GaugeChart value={relatorio.isf}
                  labels={{
                    tickLabels: {
                      ticks: [{
                        value: 30,
                      }, {
                        value: 60
                      }, {
                        value: 80
                      }],
                      defaultTickValueConfig: {
                        formatTextValue: (valor) => valor
                      },

                    },
                    valueLabel: {
                      matchColorWithArc: true,
                      formatTextValue: (value) => value,
                    },
                  }}
                  arc={{
                    subArcs: [{
                      color: "#E85C70",
                      length: 0.3,


                    }, {
                      color: "#F6BA60",
                      length: 0.3,


                    }, {
                      color: "#22C55E",
                      length: 0.2,

                    }, {
                      color: "#9042FB",
                      length: 0.2,

                    }
                    ],
                    cornerRadius: 4,
                    padding: 0.02,
                  }}
                  type="semicircle"
                />

                <Text>Índice de saúde financeira: <>{relatorio.isf <= 30 ? "Crítica" : relatorio.isf <= 60 ? "Atenção" : relatorio.isf <= 80 ? "Boa" : "Exelente"}</></Text>
              </div>


            </div>








          </div>
        </MainDash>

        {notifications && <SidebarRight />}
      </div >
    </div >
  )
}

