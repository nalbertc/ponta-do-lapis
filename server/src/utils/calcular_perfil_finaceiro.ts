import {
  ComprometimentoRenda,
  DinamicaRecebimento,
  EstiloPagamento,
  PerfilUtilizador,
  PrevisibilidadeGastosMaiores,
  SensibilidadeOrcamento,
} from "@prisma/client";

export type PerfilOnboardingInput = {
  dinamicaRecebimento?: DinamicaRecebimento; // Q1
  estiloPagamento?: EstiloPagamento; // Q2
  previsibilidadeGastosMaiores?: PrevisibilidadeGastosMaiores; // Q3
  sensibilidadeOrcamento?: SensibilidadeOrcamento; // Q4
  comprometimentoRenda?: ComprometimentoRenda; // Q5
};

export function calcularFinanceScore(input: PerfilOnboardingInput) {
  const {
    dinamicaRecebimento,
    estiloPagamento,
    previsibilidadeGastosMaiores,
    sensibilidadeOrcamento,
    comprometimentoRenda,
  } = input;

  const q1: 1 | 2 | 3 =
    dinamicaRecebimento === "FIXO_DATAS_CERTAS"
      ? 1
      : dinamicaRecebimento === "FIXO_COM_EXTRAS"
        ? 2
        : 3;

  const q2: 1 | 2 | 3 =
    estiloPagamento === "A_VISTA"
      ? 1
      : estiloPagamento === "CARTAO_SEM_PARCELAR"
        ? 2
        : 3;

  const q3: 1 | 2 | 3 =
    previsibilidadeGastosMaiores === "SEI_OS_MESES"
      ? 1
      : previsibilidadeGastosMaiores === "SEI_QUE_EXISTE_SURPREENDE"
        ? 2
        : 3;

  const q4: 1 | 2 | 3 =
    sensibilidadeOrcamento === "FIXOS_ALTOS"
      ? 1
      : sensibilidadeOrcamento === "MICROGASTOS"
        ? 2 // microgastos é o caso “alto”
        : 3;

  const q5: 1 | 2 | 3 =
    comprometimentoRenda === "QUASE_TUDO"
      ? 1
      : comprometimentoRenda === "METADE"
        ? 2
        : 3;

  const pontuacaoTotal = q1 + q2 + q3 + q4 + q5;

  if (pontuacaoTotal <= 8) {
    return {
      pontuacaoTotal,
      perfil: PerfilUtilizador.METODICO,
      descricao: "Alta previsibilidade e consumo regular dominante.",
      configuracaoModelo: {
        focoEstatistico: "Regressão Linear (R² alto)",
        janelaHistorica: "12 meses",
        usaAjusteSazonal: false,
      },
    };
  } else if (pontuacaoTotal <= 12) {
    return {
      pontuacaoTotal,
      perfil: PerfilUtilizador.EQUILIBRANTE,
      descricao: "Padrão estável com ruídos sazonais e uso de crédito.",
      configuracaoModelo: {
        focoEstatistico: "Ajuste de Calendário + Regressão",
        janelaHistorica: "6 meses",
        usaAjusteSazonal: true,
      },
    };
  } else {
    return {
      pontuacaoTotal,
      perfil: PerfilUtilizador.DINAMICO,
      descricao: "Alta volatilidade e dependência de eventos extraordinários.",
      configuracaoModelo: {
        focoEstatistico: "Erro Médio Absoluto (MAE) e Simulação",
        janelaHistorica: "3 meses (WLS - Pesos recentes)",
        usaAjusteSazonal: true,
      },
    };
  }
}
