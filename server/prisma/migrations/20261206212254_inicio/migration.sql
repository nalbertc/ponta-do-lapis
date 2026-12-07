-- AlterTable
ALTER TABLE "agendamento" ALTER COLUMN "pagarAte" SET DEFAULT NULL;

-- AlterTable
ALTER TABLE "transacao" ALTER COLUMN "pagarAte" SET DEFAULT NULL,
ALTER COLUMN "dataPagamento" SET DEFAULT NULL;
