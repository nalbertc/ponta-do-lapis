ALTER TABLE "transacao"
ADD COLUMN "valorTotalParcelamento" DECIMAL(65,30),
ADD COLUMN "quantidadeParcelas" INTEGER;

ALTER TABLE "agendamento"
ADD COLUMN "numeroParcela" INTEGER;
