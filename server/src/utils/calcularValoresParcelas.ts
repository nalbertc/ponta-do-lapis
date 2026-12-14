import { Prisma } from "@prisma/client";

/**
 * Distribui um valor monetário em parcelas de centavos exatos.
 * As primeiras parcelas recebem a divisão inteira; a última absorve o
 * restante, garantindo que a soma seja exatamente igual ao valor original.
 */
export function calcularValoresParcelas(
  valorTotal: Prisma.Decimal,
  quantidade: number,
): Prisma.Decimal[] {
  if (!Number.isInteger(quantidade) || quantidade < 1) {
    throw new Error("Quantidade de parcelas inválida");
  }

  if (!valorTotal.isFinite() || !valorTotal.greaterThan(0)) {
    throw new Error("O valor total deve ser maior que zero");
  }

  const totalEmCentavos = valorTotal.mul(100);

  if (!totalEmCentavos.isInteger()) {
    throw new Error("O valor total deve possuir no máximo duas casas decimais");
  }

  if (totalEmCentavos.lessThan(quantidade)) {
    throw new Error("O valor não permite parcelas positivas de pelo menos um centavo");
  }

  const valorBaseCentavos = totalEmCentavos.dividedToIntegerBy(quantidade);
  const centavosRestantes = totalEmCentavos.mod(quantidade);

  return Array.from({ length: quantidade }, (_, indice) => {
    const centavos = indice === quantidade - 1
      ? valorBaseCentavos.plus(centavosRestantes)
      : valorBaseCentavos;

    return centavos.div(100);
  });
}
