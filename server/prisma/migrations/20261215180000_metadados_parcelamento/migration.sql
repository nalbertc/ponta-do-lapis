ALTER TABLE "transacao"
ADD COLUMN "valorTotalParcelamento" DECIMAL(65,30),
ADD COLUMN "quantidadeParcelas" INTEGER;

ALTER TABLE "agendamento"
ADD COLUMN "numeroParcela" INTEGER;

ALTER TABLE "transacao"
ADD CONSTRAINT "transacao_parcelamento_valido"
CHECK (
  ("valorTotalParcelamento" IS NULL AND "quantidadeParcelas" IS NULL)
  OR
  (
    "valorTotalParcelamento" IS NOT NULL
    AND "quantidadeParcelas" IS NOT NULL
    AND "valorTotalParcelamento" > 0
    AND "quantidadeParcelas" >= 2
  )
);

ALTER TABLE "agendamento"
ADD CONSTRAINT "agendamento_numero_parcela_valido"
CHECK ("numeroParcela" IS NULL OR "numeroParcela" >= 2);
