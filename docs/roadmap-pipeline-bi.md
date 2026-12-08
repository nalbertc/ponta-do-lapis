# Roadmap de desenvolvimento do pipeline de BI

**Projeto:** Ponta do Lápis  
**Escopo:** pipeline de Business Intelligence e integração com o serviço de inteligência  
**Status em 08/12/2026:** Etapa 1 em andamento. Coleta, filtros temporais, obrigações, exclusão de transferências e classificador central de estados financeiros estão implementados. A prevenção global de duplicidades ainda precisa ser verificada em todos os fluxos.

## 1. Objetivo

Desenvolver incrementalmente um pipeline confiável para coletar, normalizar, analisar e interpretar dados financeiros pessoais, preservando a arquitetura existente:

- **Frontend:** React e TypeScript.
- **Backend:** Node.js e Express, responsável pelas regras de negócio, acesso autorizado aos dados e coordenação.
- **Serviço analítico:** Python e FastAPI, responsável pelo processamento estatístico, indicadores e previsões.
- **LLM:** componente complementar para explicar resultados calculados, sem atuar como fonte de verdade financeira.

O trabalho deve produzir simultaneamente uma funcionalidade tecnicamente confiável e evidências/documentação adequadas ao Trabalho de Conclusão de Curso (TCC).

## 2. Princípios e decisões orientadoras

1. Preservar a arquitetura atual e evoluí-la por mudanças pequenas e justificadas.
2. Manter no Node.js a responsabilidade pela integridade dos dados e pelas regras financeiras existentes.
3. Enviar ao Python dados normalizados, com período, critérios e semântica explícitos.
4. Não misturar valores realizados, pendentes, agendados e previstos.
5. Não contabilizar transferências internas como receitas ou despesas.
6. Garantir que séries temporais tenham continuidade e representem meses sem movimentação.
7. A LLM deve interpretar resultados calculados e evidências fornecidas; não deve inventar valores, causas ou tendências.
8. Identificar dados sintéticos e reais sem confundi-los.
9. Documentar regras, transformações, contratos, parâmetros, testes e limitações.
10. Distinguir implementação, verificação por testes e avaliação da qualidade/adequação da solução.
11. Proteger dados pessoais, aplicar autorização, validação, minimização de dados e tratamento seguro de erros.
12. Não considerar uma funcionalidade concluída apenas porque foi implementada: seus critérios de aceitação e testes também devem ser atendidos.

## 3. Visão geral das etapas

| Etapa | Objetivo | Entrega principal |
|---|---|---|
| 1. Estabilização da coleta no Node.js | Garantir consistência das informações financeiras | Coleta e regras de negócio revisadas e testadas |
| 2. Estrutura de dados para BI | Padronizar normalização, dimensões e histórico | Modelo de dados analítico e serviços de preparação |
| 3. Contrato Node–Python | Padronizar comunicação e validação | Contrato versionado e integração testada |
| 4. Processamento Python | Processar dados recebidos dinamicamente | Pipeline analítico individualizado |
| 5. Contexto da LLM | Produzir explicações fundamentadas | Contexto estruturado e geração validada |
| 6. Validação completa | Avaliar o pipeline integrado | Relatório de testes, resultados e limitações |

---

## 4. Etapas detalhadas

### Etapa 1 — Estabilização da coleta no Node.js

**Objetivo:** garantir que os dados financeiros utilizados pelo BI representem corretamente as movimentações do usuário.

#### Atividades

- [x] 1.1. Revisar `getTransacoesPeriodo` e as consultas Prisma relacionadas.
- [x] 1.2. Revisar a expansão e o processamento de transações recorrentes/agendadas.
- [x] 1.3. Consolidar uma classificação única dos estados financeiros. **Implementação e validação concluídas:** o helper `server/src/utils/estadoFinanceiro.ts` classifica registros como `realizada`, `futura`, `pendente`, `atrasada`, `nao_realizada`, `projecao`, `transferencia` ou `inativa`; é reutilizado pelos agregadores, séries temporais e classificação de obrigações. A classificação é calculada em tempo de consulta, não persistida nem adicionada ao objeto bruto retornado pela API. Os testes específicos foram executados pelo usuário, que confirmou aprovação da suíte (`npm test`) e da verificação TypeScript (`npx tsc --noEmit`).
- [ ] 1.4. Verificar duplicidades entre transações originais, execuções agendadas e projeções em todos os fluxos. **Parcial:** a geração de projeções começa após a próxima execução registrada, usa identificador sintético por ocorrência e possui teste de identidade distinta; não há deduplicação/garantia global entre todas as origens.
- [x] 1.5. Padronizar os critérios para data de lançamento, vencimento e pagamento.
- [x] 1.6. Revisar o tratamento de transferências para evitar contabilização indevida. Transferências são excluídas dos totais de receitas/despesas e do agrupamento por categoria; testes cobrem transferências pagas e não pagas.
- [x] 1.7. Criar testes unitários para as regras de coleta e cenários extremos. A suíte backend foi executada pelo usuário após as alterações e os testes foram reportados como aprovados.
- [x] 1.8. Verificar regressões nos cálculos e filtros utilizados pelo dashboard. Há testes de caracterização para totais, categorias, transferências, marcadores inativos, limites temporais e projeções; a confirmação de aprovação refere-se à suíte backend reportada pelo usuário.

#### Entregáveis

- Serviço de coleta revisado.
- Regras de negócio documentadas.
- Testes automatizados das regras.
- Critérios explícitos de inclusão e exclusão de transações.

#### Critérios de aceitação

- Transações não são duplicadas nos cenários cobertos pelos testes.
- Agendamentos são representados conforme seu estado e regra de execução.
- Valores realizados, pendentes e futuros permanecem separados.
- Intervalos de datas respeitam os limites definidos.
- Transferências não distorcem os totais de receitas e despesas.
- Os resultados podem ser reconciliados com os registros de origem.

#### Registro acadêmico

Documentar regras de negócio, critérios de seleção dos dados, tratamento de inconsistências, decisões sobre datas e evidências dos testes. Registrar também os casos não cobertos e as limitações conhecidas.

### Etapa 2 — Construção da estrutura de dados para BI

**Objetivo:** criar uma estrutura padronizada e reutilizável para fornecer dados ao serviço analítico sem duplicar regras financeiras existentes.

#### Atividades

- [ ] 2.1. Definir tipos e interfaces TypeScript para o contexto analítico.
- [ ] 2.2. Criar serviço de normalização das transações.
- [ ] 2.3. Preservar informações temporais, classificação e origem dos registros.
- [ ] 2.4. Construir histórico mensal de receitas, despesas e saldo.
- [ ] 2.5. Representar explicitamente meses sem movimentação.
- [ ] 2.6. Separar dados realizados de dados pendentes e projetados.
- [ ] 2.7. Preparar dimensões de categorias e subcategorias.
- [ ] 2.8. Definir metadados de período, granularidade, data de referência e critérios de cálculo.
- [ ] 2.9. Verificar se os agregados podem ser reproduzidos a partir das transações normalizadas.

#### Estrutura conceitual esperada

O contexto analítico poderá conter:

- **Contexto:** período, data de referência, granularidade e critérios de apuração.
- **Transações normalizadas:** valores, datas relevantes, tipo, situação, categoria, classificação e origem.
- **Histórico:** receitas, despesas e saldo por período.
- **Dimensões:** categorias, subcategorias e, quando necessário, contas.
- **Projeções:** compromissos futuros e estimativas, identificados separadamente dos valores realizados.

A estrutura definitiva deve ser definida após a inspeção dos modelos Prisma e das regras existentes. Não presumir campos ou semânticas que ainda não tenham sido confirmados no código.

#### Entregáveis

- Tipos TypeScript.
- Serviços de normalização e preparação de dados.
- Estrutura padronizada do histórico financeiro.
- Dicionário de dados e documentação dos critérios de agregação.

#### Critérios de aceitação

- Os dados seguem estrutura consistente e tipada.
- A série temporal apresenta continuidade cronológica.
- Meses sem movimentação são representados conforme o critério definido.
- Os totais podem ser reproduzidos a partir dos registros de origem.
- Valores realizados e projetados não são confundidos.
- As transformações não duplicam regras de negócio já existentes.

#### Registro acadêmico

Documentar o modelo analítico, o processo de transformação, o dicionário de dados, as dimensões selecionadas e a justificativa dos critérios de agregação.

### Etapa 3 — Contrato de integração Node–Python

**Objetivo:** estabelecer comunicação padronizada, segura e validada entre o backend principal e o serviço analítico.

#### Atividades

- [ ] 3.1. Definir o contrato de entrada em JSON.
- [ ] 3.2. Definir schemas de validação no Node.js e no Python.
- [ ] 3.3. Implementar cliente HTTP no Node.js.
- [ ] 3.4. Implementar endpoint de recebimento no FastAPI.
- [ ] 3.5. Implementar timeouts e tratamento de erros de comunicação.
- [ ] 3.6. Versionar o contrato para permitir evolução compatível.
- [ ] 3.7. Implementar rastreabilidade das requisições sem registrar dados financeiros sensíveis desnecessários.
- [ ] 3.8. Testar transmissão, validação e consistência dos dados recebidos.

#### Exemplo conceitual de contrato

```json
{
  "schemaVersion": "1.0",
  "contexto": {
    "periodoInicio": "2025-01-01",
    "periodoFim": "2025-12-31",
    "granularidade": "mensal"
  },
  "historico": [],
  "transacoes": [],
  "dimensoes": {},
  "projecoes": {}
}
```

O exemplo é ilustrativo. Campos obrigatórios, tipos, unidades, convenções de datas e regras de compatibilidade deverão ser definidos formalmente antes da implementação.

#### Entregáveis

- Contrato de integração documentado e versionado.
- Cliente HTTP no Node.js.
- Endpoint de recebimento no FastAPI.
- Schemas de validação.
- Testes de integração.

#### Critérios de aceitação

- O Node transmite dados válidos ao serviço Python.
- O Python rejeita estruturas inválidas ou incompatíveis.
- Falhas e timeouts são tratados sem expor informações sensíveis.
- A versão do contrato é identificável.
- A comunicação pode ser testada de forma reproduzível.

#### Registro acadêmico

Documentar arquitetura de integração, formato de comunicação, fluxo de processamento, validações e estratégias de tratamento de falhas.

### Etapa 4 — Adaptação do processamento Python

**Objetivo:** tornar o serviço analítico capaz de processar dinamicamente os dados recebidos do Node.js.

#### Atividades

- [ ] 4.1. Remover a dependência de persona fixa no fluxo de produção.
- [ ] 4.2. Adaptar o carregamento para receber dados por requisição.
- [ ] 4.3. Separar processamento de produção e experimentos com dados sintéticos.
- [ ] 4.4. Revisar tratamento de dados ausentes e outliers.
- [ ] 4.5. Revisar cálculo e aplicação de sazonalidade.
- [ ] 4.6. Adaptar o modelo atual de Regressão Linear ao fluxo dinâmico.
- [ ] 4.7. Implementar ou consolidar indicadores financeiros com definições explícitas.
- [ ] 4.8. Produzir resultados estruturados, rastreáveis e acompanhados de metadados.
- [ ] 4.9. Comparar previsões com baselines em condições equivalentes.
- [ ] 4.10. Avaliar transformações e escalonamento para evitar vazamento de informação temporal.

#### Grupos de análise previstos

| Grupo | Informações possíveis |
|---|---|
| Descritivas | Receitas, despesas, saldo, médias e distribuição |
| Temporais | Evolução mensal e sazonalidade |
| Comportamentais | Distribuição e concentração de gastos |
| Financeiras | Indicadores de comprometimento de renda e capacidade de poupança |
| Preditivas | Estimativas futuras de receitas e despesas |

A seleção final dos indicadores depende da disponibilidade, qualidade e definição dos dados. Cada indicador deve ter fórmula, unidade, período, tratamento de casos sem dados e interpretação documentados.

O modelo de Regressão Linear existente deve ser preservado como ponto de partida. Não substituí-lo apenas por ser simples. A adequação deve ser avaliada com validação cronológica ou progressiva, baselines e métricas justificadas. MAPE não deve ser usado isoladamente quando houver valores iguais ou próximos de zero.

#### Entregáveis

- Pipeline Python adaptado para dados recebidos por requisição.
- Processamento individualizado, sem dependência de persona fixa.
- Indicadores documentados.
- Modelo de previsão integrado.
- Resultados estruturados.
- Registro dos parâmetros e procedimentos experimentais.

#### Critérios de aceitação

- O serviço processa diferentes conjuntos de dados válidos.
- O processamento de produção não depende de CSV/persona fixa.
- Resultados determinísticos são reproduzíveis dentro dos critérios definidos.
- A avaliação respeita a ordem temporal.
- As previsões são acompanhadas de métricas, baselines e limitações.
- Dados sintéticos e reais permanecem identificados.

#### Registro acadêmico

Documentar métodos estatísticos, tratamento dos dados, fundamentação dos indicadores, modelo de previsão, metodologia de avaliação temporal, resultados experimentais e limitações. Não apresentar resultados sintéticos como evidência de desempenho em dados reais.

### Etapa 5 — Construção do contexto da LLM

**Objetivo:** permitir que a LLM interprete resultados analíticos e produza explicações úteis, fundamentadas e rastreáveis.

#### Atividades

- [ ] 5.1. Definir a estrutura do contexto analítico fornecido à LLM.
- [ ] 5.2. Selecionar indicadores relevantes para cada tipo de relatório.
- [ ] 5.3. Incluir evidências, períodos de referência e critérios de cálculo.
- [ ] 5.4. Separar observações, interpretações, projeções e sugestões.
- [ ] 5.5. Criar instruções para geração dos relatórios.
- [ ] 5.6. Validar respostas e impedir afirmações sem fundamentação nos dados.
- [ ] 5.7. Implementar tratamento para dados insuficientes ou contraditórios.
- [ ] 5.8. Avaliar qualidade, consistência e utilidade das explicações.
- [ ] 5.9. Registrar modelo, parâmetros relevantes e versão dos prompts, conforme aplicável.

#### Organização conceitual do contexto

- **Observações:** valores e comportamentos efetivamente calculados.
- **Evidências:** registros, indicadores e períodos que sustentam cada observação.
- **Interpretações:** explicações possíveis, sem afirmar causalidade não demonstrada.
- **Previsões:** estimativas acompanhadas de horizonte, métricas e incerteza disponível.
- **Sugestões:** recomendações proporcionais às evidências.
- **Limitações:** dados ausentes, histórico insuficiente e restrições metodológicas.

#### Entregáveis

- Estrutura de contexto para LLM.
- Prompts documentados e versionados.
- Serviço de geração de relatórios.
- Mecanismos de validação das respostas.
- Casos de teste para respostas fundamentadas e não fundamentadas.

#### Critérios de aceitação

- A LLM utiliza somente resultados calculados e contexto autorizado.
- Não inventa valores financeiros nem atribui causas sem evidência.
- Diferencia fatos observados de previsões.
- Explicita limitações e incertezas relevantes.
- Afirmações analíticas podem ser rastreadas até evidências.
- Dados pessoais enviados ao provedor são minimizados e protegidos conforme a arquitetura definida.

#### Registro acadêmico

Documentar o papel da LLM, a construção do contexto, os critérios de avaliação das respostas, as limitações e os riscos de IA generativa. Distinguir o uso da IA como ferramenta de desenvolvimento/escrita do seu uso como funcionalidade do sistema e observar as normas acadêmicas aplicáveis.

### Etapa 6 — Validação do pipeline completo

**Objetivo:** avaliar a qualidade técnica e analítica do pipeline integrado.

#### Atividades

- [ ] 6.1. Testar o fluxo completo Node–Python–LLM.
- [ ] 6.2. Comparar cálculos analíticos com resultados independentes.
- [ ] 6.3. Testar diferentes perfis financeiros sintéticos documentados.
- [ ] 6.4. Testar cenários extremos, dados incompletos e períodos sem movimentação.
- [ ] 6.5. Avaliar desempenho e tempo de processamento.
- [ ] 6.6. Avaliar consistência e rastreabilidade dos relatórios.
- [ ] 6.7. Registrar falhas, limitações e problemas encontrados.
- [ ] 6.8. Consolidar documentação técnica e acadêmica.

#### Entregáveis

- Suíte de testes integrada.
- Relatório de validação.
- Resultados experimentais reproduzíveis.
- Documentação final do pipeline.
- Registro das limitações identificadas.

#### Critérios de aceitação

- Os cálculos são reproduzíveis e reconciliáveis com os dados de origem.
- As integrações funcionam nos cenários testados.
- Os resultados são consistentes com os critérios documentados.
- As previsões são avaliadas por metodologia adequada.
- As respostas da LLM possuem fundamentação verificável.
- Limitações e cenários não avaliados são explicitados.

#### Registro acadêmico

Apresentar ambiente, dados, procedimentos, cenários, métricas, resultados e limitações. Diferenciar resultados de testes funcionais, avaliação estatística e avaliação qualitativa das explicações.

---

## 5. Planejamento da documentação acadêmica

A documentação deve ser produzida durante o desenvolvimento, e não somente ao final.

| Documento/artefato | Etapa de produção | Conteúdo |
|---|---|---|
| Regras de negócio | 1 | Tratamento de transações e critérios financeiros |
| Dicionário de dados | 1–2 | Campos, tipos, significados e origem |
| Modelo de dados analítico | 2 | Estruturas, dimensões e transformações |
| Contrato Node–Python | 3 | Campos, validações, versões e erros |
| Documentação do pipeline | 4 | Métodos, indicadores e processamento |
| Metodologia experimental | 4 | Dados, divisão temporal, baselines e métricas |
| Documentação da LLM | 5 | Contexto, prompts, validação e limitações |
| Relatório de testes | 1–6 | Casos, resultados e evidências |
| Relatório de validação | 6 | Resultados integrados e limitações |

### Relação com a estrutura do TCC

| Parte do TCC | Contribuição do roadmap |
|---|---|
| Fundamentação teórica | BI, análise financeira, estatística e IA |
| Metodologia | Processo de desenvolvimento e avaliação |
| Arquitetura do sistema | Integração React, Node.js e Python |
| Desenvolvimento | Etapas 1 a 5 |
| Avaliação | Etapa 6 |
| Resultados e discussão | Indicadores, previsões, testes e limitações |

A redação deve distinguir:

- **Implementação:** funcionalidade desenvolvida.
- **Verificação:** testes que demonstram conformidade com requisitos e regras.
- **Avaliação:** evidências sobre qualidade, adequação ou desempenho da solução.

A implementação, isoladamente, não demonstra melhoria na tomada de decisões financeiras.

## 6. Sequenciamento e priorização

A ordem padrão é:

1. Estabilizar a coleta no Node.js.
2. Construir a estrutura de dados para BI.
3. Definir e implementar o contrato Node–Python.
4. Adaptar o processamento Python.
5. Construir o contexto da LLM.
6. Validar o pipeline completo.

As etapas podem ter pequenas atividades de documentação e testes em paralelo, mas dependências de dados e contratos devem ser respeitadas. A validação deve ocorrer continuamente, além da etapa final.

A distribuição de esforço e o prazo serão definidos após estimar cada atividade e conhecer a disponibilidade para desenvolvimento. Não há, neste roadmap, estimativa de duração ou garantia de conclusão em uma data específica.

## 7. Primeira tarefa de execução

Iniciar pela revisão de:

`server/src/utils/formatar_transacaoes.ts`

Sequência de trabalho:

1. Identificar as funções, consultas e regras existentes.
2. Mapear a origem das transações e dos agendamentos.
3. Identificar possíveis inconsistências e duplicidades.
4. Definir comportamentos esperados e casos extremos.
5. Criar testes de referência.
6. Implementar correções pequenas e compatíveis.
7. Registrar decisões, testes executados e pendências.

**Resultado esperado:** uma camada de coleta financeiramente consistente, que sirva de base para o pipeline de BI e possa ser descrita e defendida metodologicamente no TCC.

## 8. Registro de andamento

Atualizar esta seção ao concluir cada etapa, registrando evidências reais.

### Atualização — 07/12/2026

- Revisão de `getTransacoesPeriodo` e da expansão de recorrências/agendamentos realizada.
- Testes automatizados para regras de recorrência, formatação, agendamentos pagos, categorias opcionais e limites temporais foram ampliados.
- Contrato temporal dos filtros de Transações, Dashboard e Relatório padronizado: início inclusivo (`gte`) e fim exclusivo (`lt`), com datas interpretadas no fuso IANA do navegador.
- O usuário confirmou que as validações locais após essas alterações ocorreram sem problemas.
- Agrupamentos mensais/diários das séries históricas e do relatório agora recebem e aplicam o fuso IANA do navegador. A data experimental fixa `2025-12-20` foi preservada.
- Consultas de transações, agendamentos e projeções futuras usam início inclusivo e fim exclusivo. O cálculo de vencimento de cartão também interpreta a data no fuso informado.
- Foram adicionados testes para os limites das consultas futuras, exclusão da ocorrência exatamente no fim do intervalo e vencimento de cartão em fuso IANA. Os testes estão incluídos no script `npm test`; posteriormente, o usuário confirmou que a suíte backend foi executada e aprovada. A verificação `npx tsc --noEmit` e o build frontend não foram confirmados para esta rodada.
- **Pendência da etapa 1:** ampliar a verificação de duplicidades para todos os fluxos (1.4). A classificação única dos estados financeiros (1.3) foi implementada e validada. Transferências (1.6) foram revisadas e são excluídas dos agregados de receitas/despesas.


### Contrato de estados financeiros observado no código — 08/12/2026

A inspeção e a implementação do classificador em `estadoFinanceiro.ts`, reutilizado em `obrigacoes.ts` e `DasboardController.ts`, consolidaram as regras abaixo. A classificação é derivada em tempo de execução: não é persistida e não altera o formato bruto das transações retornadas pelas APIs.

| Estado | Regra central |
|---|---|
| `realizada` | Registro pago, exceto quando sua origem/tipo o identifica como projeção, transferência ou marcador inativo. |
| `futura` | Registro não pago cuja data de lançamento ainda não chegou no calendário local. |
| `pendente` | Despesa não paga, já lançada, cujo vencimento é hoje ou posterior; usa `pagarAte ?? dataLancamento`. |
| `atrasada` | Despesa não paga cujo dia local de vencimento já passou. |
| `nao_realizada` | Receita não paga cuja data de lançamento já chegou; não é classificada como obrigação de despesa. |
| `projecao` | Ocorrência calculada a partir de recorrência; permanece distinta de uma obrigação persistida. |
| `transferencia` | Movimentação entre contas, excluída dos agregados de receita/despesa e das categorias financeiras. |
| `inativa` | Marcador de agendamento inativo, excluído dos agregados e séries analíticas, embora possa continuar retornando na consulta histórica por compatibilidade. |

**Escopo dos resumos de obrigações:**
- Dashboard: considera as transações formatadas no período selecionado.
- Relatório: consulta obrigações abertas globalmente, independentemente do período histórico selecionado.
- Ambos consideram somente despesas não pagas persistidas/agendamentos ativos; projeções não são obrigações abertas.

**Compatibilidade dos agregados:** `valorReceitasFuturas` e `valorDespesasFuturas` continuam com esses nomes na API, mas agora representam valores não realizados. No caso das despesas, incluem pendências e atrasos além de lançamentos futuros; as projeções também permanecem incluídas nesses totais, mas separadas no classificador. Uma futura revisão do contrato poderá renomear esses campos mediante atualização coordenada do frontend.

**Prevenção de duplicidade:** a projeção não repete a próxima execução já registrada: o algoritmo inicia na ocorrência seguinte e o teste verifica identificadores distintos no cenário coberto. Isso não prova ausência de duplicidade em todas as combinações de transação, agendamento e recorrência. Não se deve deduplicar apenas por data e valor, pois movimentações legítimas podem coincidir nesses atributos.

### Outras entregas implementadas e registradas — 08/12/2026

- Helper `server/src/utils/obrigacoes.ts` com classificação e resumo de obrigações futuras, pendentes e atrasadas; vencimento alternativo em `dataLancamento`; comparação por dia local e timezone IANA.
- Dashboard passou a retornar e exibir `obrigacoesPeriodo`, com quantidade e valor por estado.
- Relatório passou a retornar obrigações abertas globais e exibir a lista detalhada com descrição, vencimento, valor e status.
- Seletor de período do Relatório tornou-se dinâmico (ano, mês, semana, dia e intervalo personalizado), com navegação anterior/próximo.
- Tipos frontend para `GrupoObrigacoes`, `ObrigacaoClassificada`, `ResumoObrigacoes` e `IDashboard.obrigacoesPeriodo`.
- `PeriodLabel` passou a interpretar datas-calendário com `parseLocalDate`.
- Frontend passou a configurar a URL base do backend por `VITE_API_URL`, mantendo `http://localhost:3000` como padrão; criado `web/.env.example`. A barra final é normalizada. O build frontend ainda não foi confirmado.
- A suíte backend inclui testes de recorrência, coleta, consultas futuras, obrigações e classificação centralizada; o usuário confirmou aprovação de `npm test` e `npx tsc --noEmit` após a implementação do classificador.
- Não há confirmação nesta rodada de execução de `npx tsc --noEmit` após os commits mais recentes nem de build frontend.

### Implementação do classificador central — 08/12/2026

- Criado `server/src/utils/estadoFinanceiro.ts` com tipos de entrada, união de estados e função pura `classificarEstadoFinanceiro`.
- A classificação compara datas-calendário no timezone IANA informado e considera o vencimento durante todo o dia local.
- `classificarObrigacao` passou a reutilizar o classificador, mantendo a regra de que apenas despesas não pagas persistidas/agendamentos ativos formam obrigações abertas.
- `calcularValorTransacoes` e `agruparPorCategoria` passaram a excluir transferências e marcadores inativos usando a classificação central.
- Séries históricas mensais/diárias passaram a considerar somente registros classificados como realizados; isso impede que marcadores inativos pagos contaminem a série.
- A agregação de compromissos futuros também consulta o classificador para excluir estados realizados, transferências e marcadores inativos.
- Os nomes dos campos legados `valorReceitasFuturas` e `valorDespesasFuturas` foram preservados. Eles representam valores não realizados, não apenas eventos futuros: despesas pendentes/atrasadas também podem compô-los. Projeções continuam compondo esses totais, mas mantêm estado próprio.
- Criado `server/tests/estadoFinanceiro.test.ts`, cobrindo estados, limites de vencimento local, timezone, projeções, transferências, marcadores inativos e receitas não realizadas. O script `npm test` foi atualizado para incluir o novo arquivo.
- **Validação confirmada pelo usuário:** `npm test` e `npx tsc --noEmit` foram executados após esta implementação e passaram.

### Atualização — 08/12/2026

- Revisão da classificação de obrigações confirmou que agendamentos inativos são marcadores de encerramento de recorrência, não ocorrências financeiras válidas.
- Foi identificado que esses marcadores ainda podiam entrar nos agregados de despesas futuras e no agrupamento por categoria. O Dashboard agora os exclui desses agregados, preservando seu retorno em `getTransacoesPeriodo` para não alterar a consulta histórica.
- A consulta usada no cálculo de compromissos futuros passou a selecionar apenas agendamentos ativos (`ativa: true`).
- Foram adicionados testes para totais financeiros com transferências pagas/não pagas e marcadores inativos, agrupamento por categoria e filtro de agendamentos ativos.
- A prevenção de duplicidades foi revisada no fluxo de recorrências: a ocorrência atual e as projeções seguintes têm datas/identificadores distintos nos cenários cobertos. Não foi adotada deduplicação genérica por valor/data, pois isso poderia eliminar movimentações legítimas.
- O usuário confirmou posteriormente que executou a suíte `npm test` do backend e que todos os testes foram aprovados após as alterações de recorrências, transferências, marcadores inativos e filtros de projeção. A confirmação não inclui explicitamente `npx tsc --noEmit` nesta rodada.

| Etapa | Status | Evidências/observações |
|---|---|---|
| 1. Estabilização da coleta | Em andamento | Consultas, recorrências, obrigações, filtros temporais e classificador central revisados. O usuário confirmou aprovação de `npm test` e `npx tsc --noEmit` após a implementação do classificador. Prevenção global de duplicidades permanece pendente; build frontend não confirmado nesta rodada. |
| 2. Estrutura de dados BI | Não iniciada | A preencher durante a execução |
| 3. Contrato Node–Python | Não iniciada | A preencher durante a execução |
| 4. Processamento Python | Não iniciada | A preencher durante a execução |
| 5. Contexto da LLM | Não iniciada | A preencher durante a execução |
| 6. Validação completa | Não iniciada | A preencher durante a execução |

Ao atualizar o status, registrar o que foi implementado, quais testes foram executados, seus resultados, decisões tomadas, limitações e próximo passo. Não marcar uma etapa como concluída sem evidências compatíveis com seus critérios de aceitação.
