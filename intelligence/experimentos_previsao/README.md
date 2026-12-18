# Experimentos isolados de previsão

Este diretório reúne experimentos reproduzíveis com o CSV sintético já existente.
A implementação em `app/services/previsao/`, as rotas e os contratos da aplicação
não são modificados por esta etapa.

## Etapa 1 — auditoria do dataset

Na raiz de `intelligence/`, execute:

```bash
python -m experimentos_previsao.auditoria_dataset
```

Para salvar o relatório:

```bash
python -m experimentos_previsao.auditoria_dataset --saida experimentos_previsao/resultados/auditoria.json
```

O caminho padrão aponta para `app/services/previsao/persona_teste.csv`.
Também é possível informar outro arquivo com `--csv`.

A auditoria verifica colunas, ausências, quantidade de registros, personas,
continuidade mensal, duplicidades, zeros, valores negativos, estatísticas
descritivas e consistência aritmética do saldo. Ela não remove, corrige ou
transforma observações, nem altera o CSV original.

## Etapa 2 — baselines temporais

Execute na raiz de `intelligence/`:

```bash
python -m experimentos_previsao.baselines
```

Por padrão, o experimento usa os primeiros 24 meses como histórico inicial e
avalia horizontes de 1, 2 e 3 meses por origem temporal expansiva. Cada horizonte
usa todas as origens para as quais o valor real está disponível.

São comparadas duas referências:
- **Último mês:** repete, para cada horizonte, o último valor observado na origem.
- **Mesmo mês do ano anterior:** utiliza o valor observado 12 meses antes do mês-alvo.

Os resultados são salvos em `experimentos_previsao/resultados/`:
- `previsoes_baseline.csv`: previsões e valores reais por persona, variável,
  origem e horizonte.
- `metricas_baseline.csv`: MAE e RMSE por persona, variável e horizonte, além
  dos resultados agregados por variável e horizonte.
- `resumo_baseline.json`: configuração e métricas em formato JSON.

Parâmetros podem ser alterados com `--treino-inicial`, `--horizonte-maximo`,
`--csv` e `--saida-dir`. O treino inicial precisa ser de pelo menos 12 meses
para que o baseline sazonal tenha histórico.

## Protocolo de avaliação

1. Preservar os registros originais, inclusive zeros, saldos negativos e valores
   extremos intencionais.
2. Interpretar os valores extremos à luz da documentação dos eventos sintéticos
   quando ela estiver disponível. Até lá, não classificá-los como erros nem
   removê-los automaticamente.
3. Comparar receita e despesa separadamente, por persona e horizonte.
4. Usar MAE e RMSE como métricas principais; interpretar os resultados por perfil.
5. Reproduzir a regressão linear somente depois dos baselines, garantindo que
   cada transformação use exclusivamente informações disponíveis na origem
   temporal avaliada.
6. Não usar retrospectivamente o rótulo de um evento como variável preditora de
   meses anteriores ao evento.

Os resultados descrevem o comportamento do conjunto sintético e não comprovam
eficácia em dados financeiros de usuários reais.
