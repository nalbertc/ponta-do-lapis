import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

interface BarChartprops {
  values: {
    labels: string[],
    receitas: number[],
    despesas: number[],
    saldoAcumulado: number[]
  },
}

export function BarLineChart({ values }: BarChartprops) {
  const transformData = () => {

    if (!values) {
      return [];
    }

    const { despesas = [], labels = [], receitas = [], saldoAcumulado = [] } = values;

    // Criar o barData com base nos arrays fornecidos
    const barData = labels.map((label, index) => ({
      name: label,
      receitas: receitas[index],
      despesas: despesas[index],
      saldo: saldoAcumulado[index]

    }));

    return barData;
  };

  return <ResponsiveContainer width="100%" height={260}>

    <ComposedChart

      data={transformData()}
      margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
      className='resize overflow-auto'
    >
      <CartesianGrid stroke="#d1d1d1" />
      <XAxis dataKey="name" />
      <YAxis />

      <Tooltip
        formatter={(value: number, name: string) => {
          const formatado = new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(value);

          return [formatado, name];
        }}
      />
      <Legend />
      <Bar dataKey="receitas" barSize={12} name="Receitas" fill="#0f0" />
      <Bar dataKey="despesas" barSize={12} name="Despesas" fill="#ED6665" />
      <Line type="monotone" dataKey="saldo" name='Saldo' stroke="#177AD5" />
    </ComposedChart>
  </ResponsiveContainer>

}







