import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

const data = [
  {
    name: "Janeiro",
    receitaApurada: 4000,
    receitaFutura: 1000
  },
  {
    name: "Fevereiro",
    receitaApurada: 3000,
    receitaFutura: 2000
  },
  {
    name: "Março",
    receitaApurada: 2000,
    receitaFutura: 2500
  }
];

export default function GraficoReceitaEmpilhada() {
  return (
    <ResponsiveContainer width="100%" height={400}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Legend />
        <Bar
          dataKey="receitaApurada"
          stackId="a"
          fill="#4ade80" // verde
          name="Receita Apurada"
        />
        <Bar
          dataKey="receitaFutura"
          stackId="a"
          fill="#22d3ee" // azul
          name="Receita Futura"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
