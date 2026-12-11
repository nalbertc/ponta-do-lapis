import type { ITransacaoFormatada } from "./formatar_transacaoes";
import {
  classificarEstadoFinanceiro,
  type EstadoFinanceiro,
} from "./estadoFinanceiro";

export interface IntervaloRelatorio {
  inicio: Date;
  fimExclusivo: Date;
}

export interface TransacaoRelatorioAnalitico {
  id: string;
  origem: ITransacaoFormatada["origem"];
  tipo: ITransacaoFormatada["tipo"];
  valor: string;
  dataLancamento: string;
  vencimento: string | null;
  estado: EstadoFinanceiro;
  categoriaId: string | null;
  categoria: string | null;
}

export type ModalidadeRelatorio = "semanal" | "mensal" | "semestral" | "personalizado";
export type TipoAnaliseRelatorio = "acompanhamento" | "retrospectiva";
export type GranularidadeRelatorio = "diaria" | "semanal" | "mensal";

export interface PayloadRelatorioAnalitico {
  versaoContrato: "2.0";
  contexto: {
    periodoSolicitado: {
      inicio: string;
      fimExclusivo: string;
    };
    janelaAnalise: {
      inicio: string;
      fimExclusivo: string;
    };
    timeZone: string;
    referencia: string;
    modalidade: ModalidadeRelatorio;
    tipoAnalise: TipoAnaliseRelatorio;
    periodoCompleto: boolean;
    granularidade: GranularidadeRelatorio;
  };
  transacoes: TransacaoRelatorioAnalitico[];
}

interface CriarPayloadRelatorioAnaliticoParams {
  transacoes: ITransacaoFormatada[];
  periodoSolicitado: IntervaloRelatorio;
  janelaAnalise: IntervaloRelatorio;
  timeZone: string;
  referencia: Date;
  modalidade: ModalidadeRelatorio;
  tipoAnalise: TipoAnaliseRelatorio;
  periodoCompleto: boolean;
  granularidade: GranularidadeRelatorio;
}

function validarIntervalo(nome: string, intervalo: IntervaloRelatorio): void {
  const inicioValido = Number.isFinite(intervalo.inicio.getTime());
  const fimValido = Number.isFinite(intervalo.fimExclusivo.getTime());

  if (!inicioValido || !fimValido || intervalo.inicio >= intervalo.fimExclusivo) {
    throw new RangeError(`Intervalo inválido: ${nome}`);
  }
}

function validarTimeZone(timeZone: string): void {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
  } catch {
    throw new RangeError("Fuso horário inválido");
  }
}

/**
 * Monta o contrato versionado enviado pelo Node ao serviço analítico.
 * Não inclui identificadores de usuário/conta nem descrições livres.
 */
export function criarPayloadRelatorioAnalitico({
  transacoes,
  periodoSolicitado,
  janelaAnalise,
  timeZone,
  referencia,
  modalidade,
  tipoAnalise,
  periodoCompleto,
  granularidade,
}: CriarPayloadRelatorioAnaliticoParams): PayloadRelatorioAnalitico {
  validarIntervalo("período solicitado", periodoSolicitado);
  validarIntervalo("janela de análise", janelaAnalise);
  validarTimeZone(timeZone);

  if (!Number.isFinite(referencia.getTime())) {
    throw new RangeError("Data de referência inválida");
  }

  const registros = transacoes.map((transacao) => {
    if (!/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(transacao.valorDecimal)) {
      throw new TypeError(`Valor decimal inválido na ocorrência ${transacao.id}`);
    }

    const classificacao = classificarEstadoFinanceiro(
      transacao,
      referencia,
      timeZone,
    );

    return {
      id: transacao.id,
      origem: transacao.origem,
      tipo: transacao.tipo,
      valor: transacao.valorDecimal,
      dataLancamento: transacao.dataLancamento.toISOString(),
      vencimento: classificacao.vencimento?.toISOString() ?? null,
      estado: classificacao.estado,
      categoriaId: transacao.categoriaId || null,
      categoria: transacao.categoria || null,
    };
  });

  return {
    versaoContrato: "2.0",
    contexto: {
      periodoSolicitado: {
        inicio: periodoSolicitado.inicio.toISOString(),
        fimExclusivo: periodoSolicitado.fimExclusivo.toISOString(),
      },
      janelaAnalise: {
        inicio: janelaAnalise.inicio.toISOString(),
        fimExclusivo: janelaAnalise.fimExclusivo.toISOString(),
      },
      timeZone,
      referencia: referencia.toISOString(),
      modalidade,
      tipoAnalise,
      periodoCompleto,
      granularidade,
    },
    transacoes: registros,
  };
}
