import assert from "node:assert/strict";
import test from "node:test";
import type { ITransacaoFormatada } from "../src/utils/formatar_transacaoes";
import { criarPayloadRelatorioAnalitico } from "../src/utils/relatorioAnalitico";

const referencia = new Date("2026-12-08T12:00:00.000Z");
const periodoSolicitado = {
  inicio: new Date("2026-12-01T03:00:00.000Z"),
  fimExclusivo: new Date("2027-01-01T03:00:00.000Z"),
};
const janelaAnalise = {
  inicio: new Date("2026-09-01T03:00:00.000Z"),
  fimExclusivo: periodoSolicitado.fimExclusivo,
};

function criarTransacao(
  dados: Partial<ITransacaoFormatada> & Pick<ITransacaoFormatada, "id" | "tipo" | "origem" | "dataLancamento" | "valorDecimal">,
): ITransacaoFormatada {
  return {
    descricao: "não deve ser enviada",
    valor: Number(dados.valorDecimal),
    pago: false,
    categoriaId: "categoria-1",
    categoria: "Alimentação",
    usuarioId: "usuario-privado",
    contaId: "conta-privada",
    transacaoOrigem: dados.id,
    ...dados,
  };
}

test("monta contrato versionado com classificação, decimal exato e contexto temporal", () => {
  const entrada = [
    criarTransacao({
      id: "transacao-paga",
      tipo: "despesa",
      origem: "transacao",
      dataLancamento: new Date("2026-12-02T12:00:00.000Z"),
      pagarAte: null,
      pago: true,
      valorDecimal: "123456789.123456",
    }),
    criarTransacao({
      id: "agendamento-futuro",
      tipo: "despesa",
      origem: "agendamento",
      dataLancamento: new Date("2026-12-20T12:00:00.000Z"),
      pagarAte: null,
      valorDecimal: "89.90",
    }),
    criarTransacao({
      id: "projecao",
      tipo: "despesa",
      origem: "projecao",
      dataLancamento: new Date("2026-12-25T12:00:00.000Z"),
      pagarAte: null,
      valorDecimal: "50.00",
    }),
    criarTransacao({
      id: "transferencia",
      tipo: "transferencia",
      origem: "transacao",
      dataLancamento: new Date("2026-12-03T12:00:00.000Z"),
      pagarAte: null,
      pago: true,
      valorDecimal: "20.00",
    }),
  ];

  const payload = criarPayloadRelatorioAnalitico({
    transacoes: entrada,
    periodoSolicitado,
    janelaAnalise,
    timeZone: "America/Belem",
    referencia,
    modalidade: "mensal",
    tipoAnalise: "retrospectiva",
    periodoCompleto: true,
    granularidade: "semanal",
  });

  assert.equal(payload.versaoContrato, "2.0");
  assert.equal(payload.contexto.timeZone, "America/Belem");
  assert.equal(payload.contexto.referencia, referencia.toISOString());
  assert.equal(payload.contexto.modalidade, "mensal");
  assert.equal(payload.contexto.tipoAnalise, "retrospectiva");
  assert.equal(payload.contexto.periodoCompleto, true);
  assert.equal(payload.contexto.granularidade, "semanal");
  assert.equal(payload.transacoes[0].valor, "123456789.123456");
  assert.equal(payload.transacoes[0].estado, "realizada");
  assert.equal(payload.transacoes[1].estado, "futura");
  assert.equal(payload.transacoes[2].estado, "projecao");
  assert.equal(payload.transacoes[3].estado, "transferencia");
  assert.equal(payload.transacoes[3].vencimento, null);
  assert.equal(payload.transacoes[0].categoria, "Alimentação");

  const json = JSON.stringify(payload);
  assert.equal(json.includes("usuario-privado"), false);
  assert.equal(json.includes("conta-privada"), false);
  assert.equal(json.includes("não deve ser enviada"), false);
});

test("normaliza categoria ausente como null", () => {
  const payload = criarPayloadRelatorioAnalitico({
    transacoes: [
      criarTransacao({
        id: "sem-categoria",
        tipo: "receita",
        origem: "transacao",
        dataLancamento: new Date("2026-12-02T12:00:00.000Z"),
        valorDecimal: "10.00",
        categoriaId: "",
        categoria: "",
        pago: true,
      }),
    ],
    periodoSolicitado,
    janelaAnalise,
    timeZone: "UTC",
    referencia,
    modalidade: "personalizado",
    tipoAnalise: "retrospectiva",
    periodoCompleto: true,
    granularidade: "diaria",
  });

  assert.equal(payload.transacoes[0].categoriaId, null);
  assert.equal(payload.transacoes[0].categoria, null);
});

test("rejeita intervalo inválido, timezone desconhecido e decimal malformado", () => {
  const base = {
    transacoes: [],
    periodoSolicitado,
    janelaAnalise,
    timeZone: "UTC",
    referencia,
    modalidade: "personalizado" as const,
    tipoAnalise: "retrospectiva" as const,
    periodoCompleto: true,
    granularidade: "diaria" as const,
  };

  assert.throws(
    () => criarPayloadRelatorioAnalitico({
      ...base,
      periodoSolicitado: {
        inicio: periodoSolicitado.fimExclusivo,
        fimExclusivo: periodoSolicitado.inicio,
      },
    }),
    /Intervalo inválido/,
  );
  assert.throws(
    () => criarPayloadRelatorioAnalitico({ ...base, timeZone: "Fuso/Inventado" }),
    /Fuso horário inválido/,
  );

  const transacaoInvalida = criarTransacao({
    id: "decimal-invalido",
    tipo: "despesa",
    origem: "transacao",
    dataLancamento: new Date("2026-12-02T12:00:00.000Z"),
    valorDecimal: "10,50",
  });

  assert.throws(
    () => criarPayloadRelatorioAnalitico({
      ...base,
      transacoes: [transacaoInvalida],
    }),
    /Valor decimal inválido/,
  );
});
