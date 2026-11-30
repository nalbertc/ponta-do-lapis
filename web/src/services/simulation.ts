interface poupanca {
  valorInicial: number;
  tempoEmMeses: number;
  taxa: number;
}

export function caulcular_poupanca({
  valorInicial,
  tempoEmMeses,
  taxa,
}: poupanca) {
  const periodo = tempoEmMeses;

  const valor = valorInicial * Math.pow(1 + taxa / 100, periodo);

  console.log(parseFloat(valor.toFixed(2)));

  return valor.toFixed(2);
}
