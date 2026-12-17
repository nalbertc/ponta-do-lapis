import { Categoria, Conta } from "@prisma/client";
import { addMonths, endOfMonth, startOfMonth, subMonths } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import {
  getTransacoesPeriodo,
  ITransacaoFormatada,
} from "../utils/formatar_transacaoes";
import { getCurrentUser } from "../utils/getUser";
import { getTransacoesFuturasPeriodo } from "../utils/transacaoes_futuras";
import { resumirObrigacoes } from "../utils/obrigacoes";
import { classificarEstadoFinanceiro } from "../utils/estadoFinanceiro";
import type { EntradaFinanceira } from "../utils/estadoFinanceiro";

function getStartOfLastSixMonths(
  timeZone: string,
  referencia = new Date(),
): Date {
  const referenciaLocal = toZonedTime(referencia, timeZone);
  const inicioLocal = startOfMonth(subMonths(referenciaLocal, 11));
  return fromZonedTime(inicioLocal, timeZone);
}

export default {
  async index(req: Request, res: Response) {
    const createIntervaloReqQuery = z.object({
      dataInicio: z.string().datetime({ offset: true }).optional(),
      dataFim: z.string().datetime({ offset: true }).optional(),
      timeZone: z.string().refine((value) => {
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, "Fuso horário inválido").optional(),
    });

    try {
      const usuario = await getCurrentUser(req);
      const parametros = createIntervaloReqQuery.parse(req.query);
      const timeZone = parametros.timeZone ?? "UTC";
      const referencia = new Date();
      const referenciaLocal = toZonedTime(referencia, timeZone);
      const dataInicio = parametros.dataInicio
        ? new Date(parametros.dataInicio)
        : fromZonedTime(startOfMonth(referenciaLocal), timeZone);
      const dataFim = parametros.dataFim
        ? new Date(parametros.dataFim)
        : fromZonedTime(
            startOfMonth(addMonths(referenciaLocal, 1)),
            timeZone,
          );

      if (!usuario) {
        return res.status(404).json("Usuário não encontrado");
      }

      const transacoesFormatadas = await getTransacoesPeriodo(
        usuario.id,
        dataInicio,
        dataFim,
        undefined,
        timeZone,
      );

      const contas = await prisma.conta.findMany({
        where: {
          usuarioId: usuario.id,
        },
      });

      const insights = await prisma.insight.findMany({
        where: {
          usuarioId: usuario.id,
        },
        orderBy: {
          dataCriacao: "desc",
        },
      });

      const categorias = await prisma.categoria.findMany({
        where: {
          OR: [{ usuarioId: usuario.id }, { usuarioId: null }],
        },
      });

      const transacoesRecentes = await prisma.transacao.findMany({
        take: 5,
        where: {
          usuarioId: usuario.id,
        },
        orderBy: {
          dataCriacao: "desc",
        },
      });
      const categoriasRecentes = await prisma.categoria.findMany({
        take: 3,
        where: {
          usuarioId: usuario.id,
        },
        orderBy: {
          dataCriacao: "desc",
        },
      });
      const contasRecentes = await prisma.conta.findMany({
        take: 2,
        where: {
          usuarioId: usuario.id,
        },
        orderBy: {
          dataCriacao: "desc",
        },
      });

      const balancoPeriodo = calcularValorTransacoes(
        transacoesFormatadas,
        referencia,
        timeZone,
      );
      const obrigacoesPeriodo = resumirObrigacoes(
        transacoesFormatadas,
        referencia,
        timeZone,
      );

      const avanco = await processTransactions(
        transacoesFormatadas,
        usuario.id,
        timeZone,
        referencia,
      );

      const dadosCategorias = agruparPorCategoria(
        transacoesFormatadas,
        categorias,
        referencia,
        timeZone,
      );

      const patrimonio = calcularBalanco(contas);

      let valor: {
        id: string;
        data: Date;
        tipo: "transacao" | "conta" | "categoria" | "subcategoria";
        desc: string;
        icone?: string;
        cor?: string;
        transacao?: "receita" | "despesa" | "transferencia";
      }[] = [];

      transacoesRecentes.map((transacao) => {
        valor.push({
          id: transacao.id,
          data: transacao.dataCriacao,
          tipo: "transacao",
          desc: transacao.descricao,
          transacao: transacao.tipo,
        });
      });

      contasRecentes.map((conta) => {
        valor.push({
          id: conta.id,
          data: conta.dataCriacao,
          tipo: "conta",
          desc: conta.nome,
          icone: conta.icone,
          cor: conta.cor,
        });
      });

      categoriasRecentes.map((categoria) => {
        valor.push({
          id: categoria.id,
          data: categoria.dataCriacao,
          tipo: "categoria",
          desc: categoria.nome,
          icone: categoria.icone,
          cor: categoria.cor,
        });
      });

      const isf = await calcularISF(
        usuario.id,
        avanco.meses,
        patrimonio,
        timeZone,
        referencia,
      );

      return res.status(200).json({
        isf,
        avanco,
        balancoPeriodo,
        obrigacoesPeriodo,
        patrimonio,
        categorias: dadosCategorias,
        atividadesRecentes: valor,
        transacoes: transacoesFormatadas,
        insights,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};

export function agruparPorCategoria(
  transacoes: ITransacaoFormatada[],
  categorias: Categoria[],
  referencia = new Date(),
  timeZone = "UTC",
) {
  const categoriasMap = new Map();

  transacoes.forEach((transacao) => {
    const { categoriaId, categoria, valor, tipo } = transacao;

    const classificacao = classificarEstadoFinanceiro(
      transacao,
      referencia,
      timeZone,
    );
    if (classificacao.estado !== "realizada") return;

    if (!categoriasMap.has(categoriaId)) {
      categoriasMap.set(categoriaId, {
        id: categoriaId,
        nome: categoria,
        valor,
        cor: categorias.find((item) => item.id === categoriaId)?.cor,
        tipo,
      });
    } else {
      const categoriaExistente = categoriasMap.get(categoriaId)!;
      categoriaExistente.valor += valor;
    }
  });

  return Array.from(categoriasMap.values());
}

export function calcularValorTransacoes(
  transacoes: ITransacaoFormatada[],
  referencia = new Date(),
  timeZone = "UTC",
) {
  const transacoesClassificadas = transacoes
    .map((transacao) => ({
      transacao,
      estado: classificarEstadoFinanceiro(
        transacao,
        referencia,
        timeZone,
      ).estado,
    }))
    .filter(
      ({ estado }) => estado !== "transferencia" && estado !== "inativa",
    );

  // Os nomes *Futuras são mantidos por compatibilidade com a API.
  // Esses campos representam todos os valores não realizados, inclusive
  // despesas pendentes/atrasadas e projeções, não apenas lançamentos futuros.
  const somar = (
    tipo: "receita" | "despesa",
    realizada: boolean,
  ) =>
    transacoesClassificadas
      .filter(({ transacao, estado }) => {
        if (transacao.tipo !== tipo) return false;
        return realizada
          ? estado === "realizada"
          : estado !== "realizada";
      })
      .reduce(
        (total, { transacao }) => total + Number(transacao.valor),
        0,
      );

  const valorReceitas = somar("receita", true);
  const valorReceitasFuturas = somar("receita", false);
  const valorDespesas = somar("despesa", true);
  const valorDespesasFuturas = somar("despesa", false);

  return {
    valorReceitas,
    valorReceitasFuturas,
    valorDespesas,
    valorDespesasFuturas,
    balanco: valorReceitas - valorDespesas,
    projecao:
      valorReceitas -
      valorDespesas +
      (valorReceitasFuturas - valorDespesasFuturas),
  };
}

export function agruparTransacoesPorDia(
  transacoes: ITransacaoFormatada[],
  referencia = new Date(),
  timeZone = "UTC",
) {
  const agrupadas = new Map<
    string,
    { label: string; receitas: number; despesas: number }
  >();

  [...transacoes]
    .sort(
      (a, b) =>
        new Date(a.dataLancamento).getTime() -
        new Date(b.dataLancamento).getTime(),
    )
    .forEach((transacao) => {
      const estado = classificarEstadoFinanceiro(
        transacao,
        referencia,
        timeZone,
      ).estado;
      if (estado !== "realizada") return;

      const chave = formatarDataCustom(
        transacao.dataLancamento,
        "YYYY-MM-DD",
        timeZone,
      );

      if (!agrupadas.has(chave)) {
        agrupadas.set(chave, {
          label: formatarDataCustom(
            transacao.dataLancamento,
            "DD/MM/YYYY",
            timeZone,
          ),
          receitas: 0,
          despesas: 0,
        });
      }

      const dia = agrupadas.get(chave)!;
      if (transacao.tipo === "receita") {
        dia.receitas += Number(transacao.valor);
      } else if (transacao.tipo === "despesa") {
        dia.despesas += Number(transacao.valor);
      }
    });

  const dados = Array.from(agrupadas.values());
  return {
    labels: dados.map(({ label }) => label),
    receitas: dados.map(({ receitas }) => receitas),
    despesas: dados.map(({ despesas }) => despesas),
    saldoAcumulado: dados.map(({ receitas, despesas }) => receitas - despesas),
  };
}

export const processTransactions = async (
  transacoesMes: ITransacaoFormatada[],
  usuarioID: string,
  timeZone = "UTC",
  referencia = new Date(),
) => {
  const referenciaLocal = toZonedTime(referencia, timeZone);
  const fimHistorico = fromZonedTime(
    startOfMonth(addMonths(referenciaLocal, 1)),
    timeZone,
  );

  const transacoes = await getTransacoesPeriodo(
    usuarioID,
    getStartOfLastSixMonths(timeZone, referencia),
    fimHistorico,
    undefined,
    timeZone,
  );

  const sortedTransactions = transacoes?.sort(
    (a, b) =>
      new Date(a.dataLancamento).getTime() -
      new Date(b.dataLancamento).getTime(),
  );

  const monthlyData = new Map<string, { receitas: number; despesas: number }>();



  const referenciaClassificacao = referencia;

  sortedTransactions.forEach((transaction) => {
    const estado = classificarEstadoFinanceiro(
      transaction,
      referenciaClassificacao,
      timeZone,
    ).estado;
    if (estado !== "realizada") return;

    const month = formatarDataCustom(transaction.dataLancamento, "MES YYYY", timeZone);

    if (!monthlyData.has(month)) {
      monthlyData.set(month, { receitas: 0, despesas: 0 });
    }

    if (transaction.tipo === "receita") {
      monthlyData.get(month)!.receitas += parseFloat(String(transaction.valor));
    } else if (transaction.tipo === "despesa") {
      monthlyData.get(month)!.despesas += parseFloat(String(transaction.valor));
    }
  });

  const dadosDias = agruparTransacoesPorDia(
    transacoesMes,
    referenciaClassificacao,
    timeZone,
  );

  const labels = Array.from(monthlyData.keys());
  const receitas = Array.from(monthlyData.values()).map(
    (data) => data.receitas,
  );
  const despesas = Array.from(monthlyData.values()).map(
    (data) => data.despesas,
  );

  const saldoAcumulado = Array.from(monthlyData.values()).map(
    (data) => data.receitas - data.despesas,
  );

  console.log(labels);


  return {
    meses: {
      labels,
      receitas,
      despesas,
      saldoAcumulado,
    },
    dias: dadosDias,
  };
};

const despesasFuturas6Meses = async (
  transacoesMes: (EntradaFinanceira & { valor: number })[],
  usuarioID: string,
  timeZone = "UTC",
  referencia = new Date(),
) => {
  const sortedTransactions = transacoesMes?.sort(
    (a, b) =>
      new Date(a.dataLancamento).getTime() -
      new Date(b.dataLancamento).getTime(),
  );

  const monthlyData = new Map<string, { receitas: number; despesas: number }>();

  sortedTransactions.forEach((transaction) => {
    const month = formatarDataCustom(
      transaction.pagarAte ? transaction.pagarAte : transaction.dataLancamento,
      "MES YYYY",
      timeZone,
    );

    if (!monthlyData.has(month)) {
      monthlyData.set(month, { receitas: 0, despesas: 0 });
    }

    const estado = classificarEstadoFinanceiro(
      transaction,
      referencia,
      timeZone,
    ).estado;
    if (
      estado === "realizada" ||
      estado === "transferencia" ||
      estado === "inativa"
    ) return;

    if (transaction.tipo === "receita") {
      monthlyData.get(month)!.receitas += parseFloat(String(transaction.valor));
    } else if (transaction.tipo === "despesa") {
      monthlyData.get(month)!.despesas += parseFloat(String(transaction.valor));
    }
  });

  const labels = Array.from(monthlyData.keys());

  const receitas = Array.from(monthlyData.values()).map(
    (data) => data.receitas,
  );
  const despesas = Array.from(monthlyData.values()).map(
    (data) => data.despesas,
  );

  const saldoAcumulado = Array.from(monthlyData.values()).map(
    (data) => data.receitas - data.despesas,
  );

  return {
    meses: {
      labels,
      receitas,
      despesas,
      saldoAcumulado,
    },
  };
};

export function calcularBalanco(contas: Conta[]) {
  const contasVisiveis = contas?.filter(
    (conta) => conta.ehVisivel && !conta.ehCartao,
  );

  const totalDisponivelParaVisializacao = contasVisiveis?.reduce(
    (acc, conta) => {
      return acc + Number(conta.valor);
    },
    0,
  );

  return totalDisponivelParaVisializacao;
}

export function formatarDataCustom(
  data: Date,
  formato:
    | "DD/MM/YYYY"
    | "YYYY-MM-DD"
    | "DD MES"
    | "MES YYYY"
    | "DD de MES de YYYY"
    | "DD/MM/YYYY HH:mm"
    | "HH:mm" = "DD/MM/YYYY",
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const date = toZonedTime(new Date(data), timeZone);

  const dia = String(date.getDate()).padStart(2, "0");
  const mes = String(date.getMonth() + 1).padStart(2, "0");
  const ano = date.getFullYear();
  const hora = String(date.getHours()).padStart(2, "0");
  const minuto = String(date.getMinutes()).padStart(2, "0");

  const formatos = {
    "DD/MM/YYYY": `${dia}/${mes}/${ano}`,
    "DD MES": `${dia} ${obterNomeMes(date.getMonth()).slice(0, 3) + "."}`,
    "MES YYYY": `${obterNomeMes(date.getMonth()).slice(0, 3) + "."} ${ano}`,
    "YYYY-MM-DD": `${ano}-${mes}-${dia}`,
    "DD de MES de YYYY": `${dia} de ${obterNomeMes(date.getMonth())} de ${ano}`,
    "DD/MM/YYYY HH:mm": `${dia}/${mes}/${ano} ${hora}:${minuto}`,
    "HH:mm": `${hora}:${minuto}`,
  };

  return formatos[formato] || formatos["DD/MM/YYYY"];
}

function obterNomeMes(mes: number) {
  const meses = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];
  return meses[mes];
}

export async function calcularISF(
  usuarioId: string,
  despesasMensais: {
    labels: string[];
    receitas: number[];
    despesas: number[];
    saldoAcumulado: number[];
  },
  saldo: number,
  timeZone = "UTC",
  referencia = new Date(),
) {
  const agoraLocal = toZonedTime(referencia, timeZone);
  const inicioMes = fromZonedTime(startOfMonth(agoraLocal), timeZone);
  const inicioProximoMes = fromZonedTime(
    startOfMonth(addMonths(agoraLocal, 1)),
    timeZone,
  );

  const transacoes = await getTransacoesPeriodo(
    usuarioId,
    inicioMes,
    inicioProximoMes,
    undefined,
    timeZone,
  );

  const balanco = calcularValorTransacoes(transacoes, referencia, timeZone);

  function calcularIMR(valor: {
    valorReceitas: number;
    valorReceitasFuturas: number;
    valorDespesas: number;
    valorDespesasFuturas: number;
    balanco: number;
    projecao: number;
  }) {
    if (valor.valorReceitas <= 0) {
      // Se não há receitas, mas há despesas = situação crítica
      if (valor.valorDespesas > 0) {
        return 0;
      }
      // Se não há receitas nem despesas = dados insuficientes
      return 0;
    }

    const imr =
      (valor.valorReceitas - valor.valorDespesas) / valor.valorReceitas;

    if (imr <= 0) {
      return 0;
    } else if (imr >= 0.3) {
      return 100;
    }

    return (imr / 0.3) * 100;
  }

  function calcularICR(valor: {
    valorReceitas: number;
    valorReceitasFuturas: number;
    valorDespesas: number;
    valorDespesasFuturas: number;
    balanco: number;
    projecao: number;
  }) {
    if (valor.valorReceitas <= 0) return 0;

    const icr = valor.valorDespesas / valor.valorReceitas;

    if (icr >= 1) return 0;
    if (icr <= 0.5) return 100;

    console.log(icr);

    return ((1 - icr) / 0.5) * 100;
  }

  function calcularIL(despesas: number[]) {
    const mediaDespesasMensais =
      despesas.length > 0
        ? despesas.reduce((acc, num) => acc + num, 0) / despesas.length
        : 0;

    if (mediaDespesasMensais === 0) {
      return 100;
    }

    const il = saldo / mediaDespesasMensais;

    if (il <= 0) {
      return 0;
    } else if (il >= 6) {
      return 100;
    }

    console.log({ il });

    return (il / 6) * 100;
  }

  async function calcularIPF() {
    const agoraLocal = toZonedTime(referencia, timeZone);
    const inicioPeriodo = fromZonedTime(endOfMonth(agoraLocal), timeZone);
    const fimPeriodo = fromZonedTime(
      startOfMonth(addMonths(agoraLocal, 7)),
      timeZone,
    );

    const transacoes = await getTransacoesFuturasPeriodo(
      usuarioId,
      inicioPeriodo,
      fimPeriodo,
      timeZone,
    );

    const avanco = await despesasFuturas6Meses(
      transacoes,
      usuarioId,
      timeZone,
      referencia,
    );

    const totalReceitasAgendadas = avanco.meses.receitas.reduce(
      (acumulador, numero) => acumulador + numero,
      0,
    );

    const totalDespesasAgendadas = avanco.meses.despesas.reduce(
      (acumulador, numero) => acumulador + numero,
      0,
    );

    if (totalDespesasAgendadas <= 0) {
      return totalReceitasAgendadas > 0 ? 100 : 0;
    }

    const ifp = totalReceitasAgendadas / totalDespesasAgendadas;
    console.log({ ifp });

    if (ifp <= 1) {
      return 0;
    } else if (ifp >= 1.5) {
      return 100;
    }

    return ((ifp - 1) / 0.5) * 100;
  }

  const indicadores = {
    irm: {
      valor: calcularIMR(balanco),
      peso: 0.2,
    },
    icr: {
      valor: calcularICR(balanco),
      peso: 0.3,
    },
    il: {
      valor: calcularIL(despesasMensais.despesas),
      peso: 0.35,
    },
    ipf: {
      valor: await calcularIPF(),
      peso: 0.15,
    },
  };

  console.log(indicadores);

  return (
    indicadores.irm.valor * indicadores.irm.peso +
    indicadores.icr.valor * indicadores.icr.peso +
    indicadores.il.valor * indicadores.il.peso +
    indicadores.ipf.valor * indicadores.ipf.peso
  );
}
