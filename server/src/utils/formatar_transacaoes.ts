import { Conta, TipoTransacao } from "@prisma/client";
import {
  differenceInCalendarMonths,
  differenceInDays,
  differenceInWeeks,
  startOfYear,
} from "date-fns";

import { prisma } from "../database";
import { calcularProximaExecucaoAgendamento } from "./calcularProximaExecucao";
import { calcularParcelaSeguinte } from "./calcularParcelaSeguinte";
import { FUSO_PARCELAMENTO } from "./datasParcelamento";
import { toZonedTime } from "date-fns-tz";

export interface ITransacaoFormatada {
  id: string;
  descricao: string;
  tipo: TipoTransacao;
  valor: number;
  valorDecimal: string;
  pago: boolean;
  ativa?: boolean;
  pagarAte?: Date | null;
  categoriaId: string;
  categoria: string;
  dataLancamento: Date;
  usuarioId: string;
  contaId: string;
  contaDestinoId?: string | null;
  transacaoOrigem: string;
  frequencia?: string;
  origem: "transacao" | "agendamento" | "projecao";
}

export async function getTransacoesPeriodo(
  usuarioId: string,
  dataInicio?: Date,
  dataFim?: Date,
  db: typeof prisma = prisma,
): Promise<ITransacaoFormatada[]> {
  const now = new Date();

  if (!dataInicio) dataInicio = startOfYear(new Date());
  if (!dataFim) dataFim = new Date();

  const resultado: ITransacaoFormatada[] = [];

  // -------------------------------------------
  // 🔹 Criamos um mapa: transacaoId → número da parcela atual
  // -------------------------------------------
  const contadorParcelas: Record<string, number> = {};

  // -----------------------------------------------------
  // 🔹 FUNÇÃO PARA CALCULAR NÚMERO DA PARCELA
  // -----------------------------------------------------
  const calcularNumeroParcela = (
    agendamentoId: string,
    dataExecucao: Date,
    dataPrimeiraParcela: Date,
    frequencia?: string,
  ): number => {
    if (!frequencia) return 1;

    let diferenca = 0;

    switch (frequencia) {
      case "DIARIA":
        diferenca = differenceInDays(dataExecucao, dataPrimeiraParcela);
        return diferenca + 1;

      case "SEMANAL":
        diferenca = differenceInWeeks(dataExecucao, dataPrimeiraParcela);
        return diferenca + 1;

      case "QUINZENAL":
        // Para quinzenal, calculamos a diferença em dias e dividimos por 15
        const dias = differenceInDays(dataExecucao, dataPrimeiraParcela);
        return Math.floor(dias / 14) + 1;

      case "MENSAL":
        diferenca = differenceInCalendarMonths(
          toZonedTime(dataExecucao, FUSO_PARCELAMENTO),
          toZonedTime(dataPrimeiraParcela, FUSO_PARCELAMENTO),
        );
        return diferenca + 1;

      case "BIMESTRAL":
        diferenca = differenceInCalendarMonths(
          toZonedTime(dataExecucao, FUSO_PARCELAMENTO),
          toZonedTime(dataPrimeiraParcela, FUSO_PARCELAMENTO),
        );
        return Math.floor(diferenca / 2) + 1;

      case "TRIMESTRAL":
        diferenca = differenceInCalendarMonths(
          toZonedTime(dataExecucao, FUSO_PARCELAMENTO),
          toZonedTime(dataPrimeiraParcela, FUSO_PARCELAMENTO),
        );
        return Math.floor(diferenca / 3) + 1;

      case "SEMESTRAL":
        diferenca = differenceInCalendarMonths(
          toZonedTime(dataExecucao, FUSO_PARCELAMENTO),
          toZonedTime(dataPrimeiraParcela, FUSO_PARCELAMENTO),
        );
        return Math.floor(diferenca / 6) + 1;

      case "ANUAL":
        diferenca = differenceInCalendarMonths(
          toZonedTime(dataExecucao, FUSO_PARCELAMENTO),
          toZonedTime(dataPrimeiraParcela, FUSO_PARCELAMENTO),
        );
        return Math.floor(diferenca / 12) + 1;

      default:
        return 1;
    }
  };

  // -----------------------------------------------------
  // 🔹 1. TRANSACOES DO PERÍODO
  // -----------------------------------------------------
  const transacoes = await db.transacao.findMany({
    where: {
      usuarioId,
      dataLancamento: { gte: dataInicio, lt: dataFim },
    },
    include: {
      Categoria: true,
      Agendamentos: true,
    },
  });

  transacoes.map((t) => {
    let quantParcelas = t.quantidadeParcelas ?? 0;
    if (
      quantParcelas === 0 &&
      t.Agendamentos.length > 0 &&
      t.Agendamentos[0].repetirAte
    ) {
      quantParcelas = calcularNumeroParcela(
        t.Agendamentos[0].id,
        t.Agendamentos[0].repetirAte,
        t.dataLancamento,
        t.Agendamentos[0].frequencia,
      );
    }

    resultado.push({
      id: t.id,
      descricao:
        t.Agendamentos.length > 0
          ? `${t.descricao} 1${
              quantParcelas > 0 ? "/" + quantParcelas : "x"
            }`
          : t.descricao,

      tipo: t.tipo,
      valor: Number(t.valor),
      valorDecimal: t.valor.toString(),
      pago: t.pago,
      categoriaId: t.Categoria?.id ?? "",
      categoria: t.Categoria?.nome ?? "",
      dataLancamento: t.dataLancamento,
      pagarAte: t.pagarAte,
      usuarioId: t.usuarioId,
      contaId: t.contaId,
      contaDestinoId: t.contaDestinoId,
      transacaoOrigem: t.id,
      origem: "transacao",
    });
  });

  // -----------------------------------------------------
  // 🔹 2. AGENDAMENTOS
  // -----------------------------------------------------
  const agendamentos = await db.agendamento.findMany({
    where: {
      Transacao: { usuarioId },
      proximaExecucao: { gte: dataInicio, lt: dataFim },
    },
    orderBy: { proximaExecucao: "asc" },
    include: {
      Transacao: { include: { Categoria: true } },
    },
  });

  agendamentos.map((ag) => {
    const primeiraParcela = ag.Transacao.dataLancamento;
    const numeroParcela =
      ag.numeroParcela ??
      calcularNumeroParcela(
        ag.id,
        ag.proximaExecucao,
        primeiraParcela,
        ag.frequencia,
      );

    let quantParcelas: number = ag.Transacao.quantidadeParcelas ?? 0;

    if (quantParcelas === 0 && ag.repetirAte) {
      quantParcelas = calcularNumeroParcela(
        ag.id,
        ag.repetirAte,
        primeiraParcela,
        ag.frequencia,
      );
    }

    resultado.push({
      id: ag.id,
      descricao: `${ag.Transacao.descricao} ${numeroParcela}${
        quantParcelas > 0 ? "/" + quantParcelas : "x"
      }`,
      tipo: ag.Transacao.tipo,
      valor: Number(ag.valor),
      valorDecimal: ag.valor.toString(),
      pago: ag.pago,
      ativa: ag.ativa,
      categoriaId: ag.Transacao.Categoria?.id ?? "",
      categoria: ag.Transacao.Categoria?.nome ?? "",
      dataLancamento: ag.proximaExecucao,
      pagarAte: ag.pagarAte,
      usuarioId: ag.Transacao.usuarioId,
      contaId: ag.Transacao.contaId,
      frequencia: ag.frequencia,
      transacaoOrigem: ag.Transacao.id,
      origem: "agendamento",
    });
  });

  // -----------------------------------------------------
  // 🔹 3. PROJEÇÕES FUTURAS
  // -----------------------------------------------------
  const projecoes = await db.agendamento.findMany({
    where: {
      Transacao: { usuarioId },
      ativa: true,
      OR: [
        { repetirAte: { gte: dataInicio } },
        { numeroParcela: { not: null } },
      ],
      proximaExecucao: { lt: dataFim },
      proximoAgendamentoId: null,
    },
    include: {
      Transacao: { include: { Categoria: true, Conta: true } },
    },
  });

  for (const ag of projecoes) {
    if (typeof ag.numeroParcela === "number") {
      const valorTotal = ag.Transacao.valorTotalParcelamento;
      const quantidade = ag.Transacao.quantidadeParcelas;

      if (!valorTotal || quantidade === null) {
        throw new Error("Metadados do parcelamento incompletos nas projeções");
      }

      let parcelaSeguinte = calcularParcelaSeguinte(
        ag.Transacao.dataLancamento,
        valorTotal,
        quantidade,
        ag.numeroParcela,
      );

      while (
        parcelaSeguinte &&
        parcelaSeguinte.dataExecucao < dataFim!
      ) {
        if (parcelaSeguinte.dataExecucao >= dataInicio!) {
          const pagarAte = calcularDataPagamentoSimples(
            new Date(parcelaSeguinte.dataExecucao),
            ag.Transacao.Conta,
          );

          resultado.push({
            id: `proj-${ag.id}-${parcelaSeguinte.dataExecucao.getTime()}`,
            descricao: `${ag.Transacao.descricao} ${parcelaSeguinte.numeroParcela}/${quantidade}`,
            tipo: ag.Transacao.tipo,
            valor: Number(parcelaSeguinte.valor),
            valorDecimal: parcelaSeguinte.valor.toString(),
            pago: false,
            usuarioId,
            categoria: ag.Transacao.Categoria?.nome ?? "",
            categoriaId: ag.Transacao.Categoria?.id ?? "",
            dataLancamento: new Date(parcelaSeguinte.dataExecucao),
            pagarAte,
            contaId: ag.Transacao.contaId,
            frequencia: ag.frequencia,
            transacaoOrigem: ag.id,
            origem: "projecao",
          });
        }

        parcelaSeguinte = calcularParcelaSeguinte(
          ag.Transacao.dataLancamento,
          valorTotal,
          quantidade,
          parcelaSeguinte.numeroParcela,
        );
      }

      continue;
    }

    // Recorrências comuns preservam o avanço iterativo atual.
    let dataExecucao = calcularProximaExecucaoAgendamento(
      ag.frequencia,
      new Date(ag.proximaExecucao),
      ag.Transacao.dataLancamento,
    );

    const repetirAte = new Date(ag.repetirAte!);
    const primeiraParcela = ag.Transacao.dataLancamento;

    const quantParcelas = calcularNumeroParcela(
      ag.id,
      repetirAte,
      primeiraParcela,
      ag.frequencia,
    );

    while (dataExecucao <= repetirAte && dataExecucao < dataFim!) {
      if (dataExecucao >= dataInicio!) {
        const numeroParcela = calcularNumeroParcela(
          ag.id,
          dataExecucao,
          primeiraParcela,
          ag.frequencia,
        );

        const pagarAte = calcularDataPagamentoSimples(
          new Date(dataExecucao),
          ag.Transacao.Conta,
        );

        resultado.push({
          id: `proj-${ag.id}-${dataExecucao.getTime()}`,
          descricao: `${ag.Transacao.descricao} ${numeroParcela}/${quantParcelas}`,
          tipo: ag.Transacao.tipo,
          valor: Number(ag.valor),
          valorDecimal: ag.valor.toString(),
          pago: false,
          usuarioId,
          categoria: ag.Transacao.Categoria?.nome ?? "",
          categoriaId: ag.Transacao.Categoria?.id ?? "",
          dataLancamento: new Date(dataExecucao),
          pagarAte,
          contaId: ag.Transacao.contaId,
          frequencia: ag.frequencia,
          transacaoOrigem: ag.id,
          origem: "projecao",
        });
      }

      dataExecucao = calcularProximaExecucaoAgendamento(
        ag.frequencia,
        new Date(dataExecucao),
        ag.Transacao.dataLancamento,
      );
    }
  }

  return resultado;
}
function calcularDataPagamentoSimples(
  dataLancamento: Date,
  conta: Conta,
): Date | null {
  if (!conta?.ehCartao || !conta.diaFechaFatura || !conta.diaPagamentoCartao) {
    return null;
  }

  const dataCompra = new Date(dataLancamento);
  dataCompra.setHours(12, 0, 0, 0);

  const diaCompra = dataCompra.getDate();
  const diaFechamento = conta.diaFechaFatura;
  const diaPagamento = conta.diaPagamentoCartao;

  // ----------------------------------------------------
  // 🔹 FUNÇÃO AUXILIAR: Criar data segura para qualquer dia
  // ----------------------------------------------------
  const criarDataSegura = (
    ano: number,
    mes: number,
    diaDesejado: number,
  ): Date => {
    // Primeiro, criar data para o primeiro dia do mês
    const data = new Date(ano, mes, 1, 12, 0, 0, 0);

    // Verificar quantos dias tem o mês
    const ultimoDiaMes = new Date(ano, mes + 1, 0).getDate();

    // Se o dia desejado for maior que o último dia do mês, usar o último dia
    const diaAjustado = Math.min(diaDesejado, ultimoDiaMes);

    data.setDate(diaAjustado);
    return data;
  };

  // ----------------------------------------------------
  // 🔹 1. Determinar data de fechamento
  // ----------------------------------------------------
  let mesFechamento = dataCompra.getMonth();
  let anoFechamento = dataCompra.getFullYear();

  if (diaCompra <= diaFechamento) {
    // Compra antes ou no dia do fechamento → fecha no mesmo mês
    // Usar função segura para evitar problemas com fevereiro
  } else {
    // Compra depois do fechamento → fecha no próximo mês
    mesFechamento += 1;
    if (mesFechamento > 11) {
      mesFechamento = 0;
      anoFechamento += 1;
    }
  }

  const dataFechamento = criarDataSegura(
    anoFechamento,
    mesFechamento,
    diaFechamento,
  );

  // ----------------------------------------------------
  // 🔹 2. Determinar data de pagamento
  // ----------------------------------------------------
  let mesPagamento = mesFechamento;
  let anoPagamento = anoFechamento;

  if (diaPagamento <= diaFechamento) {
    // Pagamento no mês seguinte ao fechamento
    mesPagamento += 1;
    if (mesPagamento > 11) {
      mesPagamento = 0;
      anoPagamento += 1;
    }
  }

  const dataPagamento = criarDataSegura(
    anoPagamento,
    mesPagamento,
    diaPagamento,
  );

  return dataPagamento;
}
