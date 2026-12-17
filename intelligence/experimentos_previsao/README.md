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
descritivas e consistência aritmética do saldo. Ela não remove outliers,
não corrige valores e não altera o CSV original.

## Protocolo de avaliação a seguir

1. Confirmar a integridade e documentar limitações do dataset.
2. Implementar baselines (último mês e mesmo mês do ano anterior).
3. Avaliar por origem temporal expansiva, sem embaralhar observações.
4. Comparar receita e despesa separadamente, por persona e horizonte.
5. Usar MAE e RMSE como métricas principais; interpretar resultados por perfil,
   sem assumir que dados sintéticos representam usuários reais.
6. Só então reproduzir e comparar a regressão linear, com transformações
   calculadas exclusivamente a partir dos dados disponíveis em cada origem.

Os valores extremos permanecem no conjunto até que exista justificativa
documentada para tratá-los. Desempenho com e sem tratamento poderá ser comparado
em experimento separado.
