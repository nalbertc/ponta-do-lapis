import assert from "node:assert/strict";
import test from "node:test";
import {
  RelatorioAnaliticoServiceError,
  solicitarRelatorioAnalitico,
} from "../src/services/relatorioAnalitico";
import type { PayloadRelatorioAnalitico } from "../src/utils/relatorioAnalitico";

const payload = {
  versaoContrato: "2.0",
  contexto: {
    modalidade: "mensal",
    tipoAnalise: "retrospectiva",
    periodoCompleto: true,
    granularidade: "semanal",
    periodoSolicitado: {
      inicio: "2026-12-01T03:00:00.000Z",
      fimExclusivo: "2027-01-01T03:00:00.000Z",
    },
    janelaAnalise: {
      inicio: "2026-09-01T03:00:00.000Z",
      fimExclusivo: "2027-01-01T03:00:00.000Z",
    },
    timeZone: "America/Belem",
    referencia: "2026-12-08T12:00:00.000Z",
  },
  transacoes: [],
} satisfies PayloadRelatorioAnalitico;

const respostaValida = {
  status: "concluido",
  versaoContrato: "2.0",
  resumo: {
    periodo: {
      inicio: "2026-12-01T03:00:00.000Z",
      fimExclusivo: "2027-01-01T03:00:00.000Z",
    },
    realizado: {
      receitas: "0.00",
      despesas: "0.00",
      saldo: "0.00",
      quantidadeReceitas: 0,
      quantidadeDespesas: 0,
    },
    despesasPendentes: {
      valorPendente: "0.00",
      quantidadePendente: 0,
      valorAtrasado: "0.00",
      quantidadeAtrasada: 0,
    },
    futuro: {
      receitas: "0.00",
      despesas: "0.00",
      saldo: "0.00",
      quantidadeReceitas: 0,
      quantidadeDespesas: 0,
    },
    projecoes: {
      receitas: "0.00",
      despesas: "0.00",
      saldo: "0.00",
      quantidadeReceitas: 0,
      quantidadeDespesas: 0,
    },
    receitasNaoRealizadas: { valor: "0.00", quantidade: 0 },
    quantidadeTransacoesForaPeriodo: 0,
  },
  categorias: {
    totalDespesasRealizadas: "0.00",
    quantidadeCategorias: 0,
    categorias: [],
  },
  indicadores: {
    taxaPoupancaPercentual: null,
    comprometimentoRendaPercentual: null,
    concentracaoTop3CategoriasPercentual: null,
    mediaMensalDespesas: "0.00",
    volatilidadeMensalDespesasPercentual: null,
    quantidadeMesesCompletos: 1,
  },
  comparacaoPeriodos: {
    disponivel: true,
    motivo: null,
    periodos: {
      atual: {
        inicio: "2026-12-01T03:00:00.000Z",
        fimExclusivo: "2027-01-01T03:00:00.000Z",
      },
      anterior: {
        inicio: "2026-11-01T03:00:00.000Z",
        fimExclusivo: "2026-12-01T03:00:00.000Z",
      },
    },
    atual: { receitas: "0.00", despesas: "0.00", saldo: "0.00" },
    anterior: { receitas: "0.00", despesas: "0.00", saldo: "0.00" },
    variacaoAbsoluta: { receitas: "0.00", despesas: "0.00", saldo: "0.00" },
    variacaoPercentual: { receitas: "0.00", despesas: "0.00", saldo: "0.00" },
  },
  comparacaoTrimestres: {
    disponivel: false,
    motivo: "modalidade_nao_semestral",
    periodos: null,
  },
  evolucao: {
    periodo: {
      inicio: "2026-12-01T03:00:00.000Z",
      fimExclusivo: "2027-01-01T03:00:00.000Z",
      timeZone: "America/Belem",
    },
    agrupamentos: [
      {
        inicio: "2026-12-01T03:00:00.000Z",
        fimExclusivo: "2026-12-08T03:00:00.000Z",
        rotulo: "01/12–07/12/2026",
        receitas: "0.00",
        despesas: "0.00",
        saldo: "0.00",
        quantidadeReceitas: 0,
        quantidadeDespesas: 0,
        parcial: true,
      },
    ],
  },
  evolucaoCategorias: {
    periodo: {
      inicio: "2026-12-01T03:00:00.000Z",
      fimExclusivo: "2027-01-01T03:00:00.000Z",
      timeZone: "America/Belem",
    },
    granularidade: "semanal",
    categorias: [],
  },
};

test("envia payload ao Python com token interno e timeout", async () => {
  const envAnterior = {
    url: process.env.INTELLIGENCE_API_URL,
    token: process.env.RELATORIO_API_TOKEN,
  };
  process.env.INTELLIGENCE_API_URL = "http://localhost:8000/";
  process.env.RELATORIO_API_TOKEN = "segredo-de-teste";

  let chamada: { url: string; data: unknown; config: unknown } | undefined;
  const cliente = {
    post: async (url: string, data: unknown, config: unknown) => {
      chamada = { url, data, config };
      return { data: respostaValida };
    },
  };

  try {
    const resultado = await solicitarRelatorioAnalitico(payload, cliente as never);
    assert.equal(resultado.status, "concluido");
    assert.equal(resultado.resumo.realizado.despesas, "0.00");
    assert.equal(chamada?.url, "http://localhost:8000/relatorio-analitico");
    assert.equal(chamada?.data, payload);
    assert.deepEqual(chamada?.config, {
      headers: { "X-Internal-Token": "segredo-de-teste" },
      timeout: 30_000,
    });
  } finally {
    if (envAnterior.url === undefined) delete process.env.INTELLIGENCE_API_URL;
    else process.env.INTELLIGENCE_API_URL = envAnterior.url;
    if (envAnterior.token === undefined) delete process.env.RELATORIO_API_TOKEN;
    else process.env.RELATORIO_API_TOKEN = envAnterior.token;
  }
});

test("falha fechada quando a integração não está configurada", async () => {
  const envAnterior = {
    url: process.env.INTELLIGENCE_API_URL,
    token: process.env.RELATORIO_API_TOKEN,
  };
  delete process.env.INTELLIGENCE_API_URL;
  delete process.env.RELATORIO_API_TOKEN;

  try {
    await assert.rejects(
      solicitarRelatorioAnalitico(payload, { post: async () => ({ data: respostaValida }) } as never),
      (error: unknown) =>
        error instanceof RelatorioAnaliticoServiceError &&
        error.statusCode === 503,
    );
  } finally {
    if (envAnterior.url !== undefined) process.env.INTELLIGENCE_API_URL = envAnterior.url;
    if (envAnterior.token !== undefined) process.env.RELATORIO_API_TOKEN = envAnterior.token;
  }
});

test("rejeita resposta Python incompatível com o contrato", async () => {
  const envAnterior = {
    url: process.env.INTELLIGENCE_API_URL,
    token: process.env.RELATORIO_API_TOKEN,
  };
  process.env.INTELLIGENCE_API_URL = "http://localhost:8000";
  process.env.RELATORIO_API_TOKEN = "segredo";

  try {
    await assert.rejects(
      solicitarRelatorioAnalitico(
        payload,
        { post: async () => ({ data: { status: "erro" } }) } as never,
      ),
      (error: unknown) =>
        error instanceof RelatorioAnaliticoServiceError &&
        error.statusCode === 502,
    );
  } finally {
    if (envAnterior.url === undefined) delete process.env.INTELLIGENCE_API_URL;
    else process.env.INTELLIGENCE_API_URL = envAnterior.url;
    if (envAnterior.token === undefined) delete process.env.RELATORIO_API_TOKEN;
    else process.env.RELATORIO_API_TOKEN = envAnterior.token;
  }
});

test("rejeita resposta com estrutura interna incompleta", async () => {
  const envAnterior = {
    url: process.env.INTELLIGENCE_API_URL,
    token: process.env.RELATORIO_API_TOKEN,
  };
  process.env.INTELLIGENCE_API_URL = "http://localhost:8000";
  process.env.RELATORIO_API_TOKEN = "segredo";

  try {
    await assert.rejects(
      solicitarRelatorioAnalitico(
        payload,
        {
          post: async () => ({
            data: { ...respostaValida, resumo: {} },
          }),
        } as never,
      ),
      (error: unknown) =>
        error instanceof RelatorioAnaliticoServiceError &&
        error.statusCode === 502,
    );
  } finally {
    if (envAnterior.url === undefined) delete process.env.INTELLIGENCE_API_URL;
    else process.env.INTELLIGENCE_API_URL = envAnterior.url;
    if (envAnterior.token === undefined) delete process.env.RELATORIO_API_TOKEN;
    else process.env.RELATORIO_API_TOKEN = envAnterior.token;
  }
});
