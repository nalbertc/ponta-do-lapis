import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios";
import { z } from "zod";
import type { PayloadRelatorioAnalitico } from "../utils/relatorioAnalitico";

const respostaSchema = z.object({
  status: z.literal("concluido"),
  versaoContrato: z.literal("1.0"),
  resumo: z.object({}).passthrough(),
  categorias: z.object({}).passthrough(),
  comparacaoPeriodos: z.object({}).passthrough(),
  evolucaoMensal: z.object({
    periodo: z.object({
      inicio: z.string(),
      fimExclusivo: z.string(),
      timeZone: z.string(),
    }),
    meses: z.array(z.object({
      mes: z.string(),
      receitas: z.string(),
      despesas: z.string(),
      saldo: z.string(),
      quantidadeReceitas: z.number(),
      quantidadeDespesas: z.number(),
      parcial: z.boolean(),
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
