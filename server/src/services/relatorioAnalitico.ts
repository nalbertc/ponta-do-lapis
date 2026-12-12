import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios";
import { z } from "zod";
import type { PayloadRelatorioAnalitico } from "../utils/relatorioAnalitico";

const valorMonetarioSchema = z.string().regex(/^-?\d+\.\d{2}$/);
const quantidadeSchema = z.number().int().nonnegative();
const dataComFusoSchema = z.string().datetime({ offset: true });

const intervaloSchema = z.object({
  inicio: dataComFusoSchema,
  fimExclusivo: dataComFusoSchema,
});

const totaisSchema = z.object({
  receitas: valorMonetarioSchema,
  despesas: valorMonetarioSchema,
  saldo: valorMonetarioSchema,
});

const totaisComQuantidadeSchema = totaisSchema.extend({
  quantidadeReceitas: quantidadeSchema,
  quantidadeDespesas: quantidadeSchema,
});

const variacaoSchema = z.object({
  receitas: valorMonetarioSchema,
  despesas: valorMonetarioSchema,
  saldo: valorMonetarioSchema,
});

const variacaoPercentualSchema = z.object({
  receitas: valorMonetarioSchema.nullable(),
  despesas: valorMonetarioSchema.nullable(),
  saldo: valorMonetarioSchema.nullable(),
});

const comparacaoPeriodosSchema = z.discriminatedUnion("disponivel", [
  z.object({
    disponivel: z.literal(true),
    motivo: z.null(),
    periodos: z.object({
      atual: intervaloSchema,
      anterior: intervaloSchema,
    }),
    atual: totaisSchema,
    anterior: totaisSchema,
    variacaoAbsoluta: variacaoSchema,
    variacaoPercentual: variacaoPercentualSchema,
  }),
  z.object({
    disponivel: z.literal(false),
    motivo: z.literal("janela_analise_insuficiente"),
    periodos: z.object({
      atual: intervaloSchema,
      anterior: intervaloSchema,
    }),
  }),
]);

const comparacaoTrimestresSchema = z.discriminatedUnion("disponivel", [
  z.object({
    disponivel: z.literal(true),
    motivo: z.null(),
    parcial: z.boolean(),
    periodos: z.object({
      trimestre1: intervaloSchema,
      trimestre2: intervaloSchema,
    }),
    trimestre1: totaisSchema,
    trimestre2: totaisSchema,
    variacaoAbsoluta: variacaoSchema,
    variacaoPercentual: variacaoPercentualSchema,
  }),
  z.object({
    disponivel: z.literal(false),
    motivo: z.enum([
      "modalidade_nao_semestral",
      "periodo_semestral_invalido",
      "primeiro_trimestre_em_andamento",
      "janela_analise_insuficiente",
    ]),
    periodos: z.object({
      trimestre1: intervaloSchema,
      trimestre2: intervaloSchema,
    }).nullable(),
  }),
]);

const respostaSchema = z.object({
  status: z.literal("concluido"),
  versaoContrato: z.literal("2.0"),
  resumo: z.object({
    periodo: intervaloSchema,
    realizado: totaisComQuantidadeSchema,
    despesasPendentes: z.object({
      valorPendente: valorMonetarioSchema,
      quantidadePendente: quantidadeSchema,
      valorAtrasado: valorMonetarioSchema,
      quantidadeAtrasada: quantidadeSchema,
    }),
    futuro: totaisComQuantidadeSchema,
    projecoes: totaisComQuantidadeSchema,
    receitasNaoRealizadas: z.object({
      valor: valorMonetarioSchema,
      quantidade: quantidadeSchema,
    }),
    quantidadeTransacoesForaPeriodo: quantidadeSchema,
  }),
  categorias: z.object({
    totalDespesasRealizadas: valorMonetarioSchema,
    quantidadeCategorias: quantidadeSchema,
    categorias: z.array(z.object({
      categoriaId: z.string().nullable(),
      categoria: z.string(),
      valor: valorMonetarioSchema,
      quantidade: quantidadeSchema,
      percentual: valorMonetarioSchema,
    })),
  }),
  indicadores: z.object({
    taxaPoupancaPercentual: valorMonetarioSchema.nullable(),
    comprometimentoRendaPercentual: valorMonetarioSchema.nullable(),
    concentracaoTop3CategoriasPercentual: valorMonetarioSchema.nullable(),
    mediaMensalDespesas: valorMonetarioSchema.nullable(),
    volatilidadeMensalDespesasPercentual: valorMonetarioSchema.nullable(),
    quantidadeMesesCompletos: quantidadeSchema,
  }),
  comparacaoPeriodos: comparacaoPeriodosSchema,
  comparacaoTrimestres: comparacaoTrimestresSchema,
  evolucao: z.object({
    periodo: intervaloSchema.extend({ timeZone: z.string().min(1) }),
    agrupamentos: z.array(z.object({
      inicio: dataComFusoSchema,
      fimExclusivo: dataComFusoSchema,
      rotulo: z.string().min(1),
      receitas: valorMonetarioSchema,
      despesas: valorMonetarioSchema,
      saldo: valorMonetarioSchema,
      quantidadeReceitas: quantidadeSchema,
      quantidadeDespesas: quantidadeSchema,
      parcial: z.boolean(),
    })),
  }),
  evolucaoCategorias: z.object({
    periodo: intervaloSchema.extend({ timeZone: z.string().min(1) }),
    granularidade: z.enum(["diaria", "semanal", "mensal"]),
    categorias: z.array(z.object({
      categoriaId: z.string().nullable(),
      categoria: z.string().min(1),
      total: valorMonetarioSchema,
      quantidade: quantidadeSchema,
      agrupamentos: z.array(z.object({
        inicio: dataComFusoSchema,
        fimExclusivo: dataComFusoSchema,
        rotulo: z.string().min(1),
        valor: valorMonetarioSchema,
        quantidade: quantidadeSchema,
        parcial: z.boolean(),
      })),
    })),
  }),
});

export type ResultadoRelatorioAnalitico = z.infer<typeof respostaSchema>;

export class RelatorioAnaliticoServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "RelatorioAnaliticoServiceError";
  }
}

type ClienteHttp = Pick<AxiosInstance, "post">;

/**
 * Encaminha o payload validado pelo Node ao serviço Python.
 * A URL é a URL-base do FastAPI (sem a rota) e o segredo nunca é enviado
 * ao navegador nem incluído em mensagens de erro.
 */
export async function solicitarRelatorioAnalitico(
  payload: PayloadRelatorioAnalitico,
  cliente: ClienteHttp = axios,
): Promise<ResultadoRelatorioAnalitico> {
  const urlBase = process.env.INTELLIGENCE_API_URL?.trim().replace(/\/+$/, "");
  const token = process.env.RELATORIO_API_TOKEN?.trim();

  if (!urlBase || !token) {
    throw new RelatorioAnaliticoServiceError(
      "Serviço analítico não configurado.",
      503,
    );
  }

  let resposta;
  try {
    resposta = await cliente.post(
      `${urlBase}/relatorio-analitico`,
      payload,
      {
        headers: { "X-Internal-Token": token },
        timeout: 30_000,
      } satisfies AxiosRequestConfig,
    );
  } catch (error) {
    const codigo = axios.isAxiosError(error) && error.code === "ECONNABORTED"
      ? 504
      : 502;
    throw new RelatorioAnaliticoServiceError(
      codigo === 504
        ? "Tempo limite excedido ao gerar a análise financeira."
        : "Não foi possível obter a análise do serviço analítico.",
      codigo,
    );
  }

  const validacao = respostaSchema.safeParse(resposta.data);
  if (!validacao.success) {
    throw new RelatorioAnaliticoServiceError(
      "O serviço analítico retornou uma resposta incompatível com o contrato.",
      502,
    );
  }

  return validacao.data;
}
