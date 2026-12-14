import { Prisma } from "@prisma/client";

/**
 * Calcula quanto do limite ainda deve ser devolvido ao excluir uma compra
 * parcelada. Cada parcela paga já devolveu seu próprio valor ao limite.
 *
 * Retorna null quando as parcelas pagas superam o valor original, pois isso
 * indica uma inconsistência que não deve ser corrigida silenciosamente.
 */
export function calcularRestauracaoLimiteCartao(
  valorCompra: Prisma.Decimal,
  valoresParcelasPagas: Prisma.Decimal[],
): Prisma.Decimal | null {
  const totalJaRestaurado = valoresParcelasPagas.reduce(
    (total, valor) => total.plus(valor),
    new Prisma.Decimal(0),
  );

  const valorRestante = valorCompra.minus(totalJaRestaurado);

  return valorRestante.isNegative() ? null : valorRestante;
}
