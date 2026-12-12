-- Impede que um mesmo agendamento tenha mais de um sucessor.
-- A verificação prévia evita aplicar a restrição silenciosamente sobre dados inconsistentes.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "agendamento"
    WHERE "agendamentoAnteriorId" IS NOT NULL
    GROUP BY "agendamentoAnteriorId"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Não foi possível criar a unicidade de agendamentoAnteriorId: existem agendamentos com mais de um sucessor. Corrija os registros duplicados antes de aplicar esta migration.';
  END IF;
END $$;

CREATE UNIQUE INDEX "agendamento_agendamentoAnteriorId_key"
ON "agendamento"("agendamentoAnteriorId");
