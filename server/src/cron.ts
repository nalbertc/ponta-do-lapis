// import cron from "node-cron";
// import { maiorDespesaPeriodo } from "./services/insights/getData";

// export function agendarInsights() {
//   // Executar todo domingo às 23:59
//   cron.schedule("59 23 * * 0", () => {
//     // gerarInsightMaiorDespesa("SEMANAL");
//     maiorDespesaPeriodo("SEMANAL");
//   });

//   // Executar no último dia do mês às 23:59
//   cron.schedule("59 23 28-31 * *", () => {
//     const hoje = new Date();
//     const amanha = new Date(hoje);
//     amanha.setDate(hoje.getDate() + 1);

//     // se amanhã for dia 1, então hoje é o último dia do mês
//     if (amanha.getDate() === 1) {
//       maiorDespesaPeriodo("MENSAL");
//       // gerarInsightMaiorDespesa("MENSAL");
//     }
//   });

//   console.log("Insight agendados");
// }
