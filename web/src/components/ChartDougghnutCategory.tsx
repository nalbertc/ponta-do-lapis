import { ArcElement, Chart, ChartData, ChartOptions } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Doughnut } from 'react-chartjs-2';
import '../configs/chartConfig';
import { useGlobal } from '../contexts/GlobalContext';

Chart.register(ArcElement, ChartDataLabels);

// interface Categoria {
//   id: string;
//   nome: string;
//   valor: number;
//   cor: string;
//   tipo: "despesa" | "receita";
// }

interface ChartDroughnutProps {
  tipo: "despesa" | "receita",
  categorias: {
    id: string;
    nome: string;
    valor: number;
    cor: string;
    tipo: "despesa" | "receitas";
  }[]
}

export const ChartDroughnut = ({ categorias, tipo }: ChartDroughnutProps) => {
  const { isDarkMode } = useGlobal()

  const processarCategorias = () => {
    // 1. Filtrar apenas as categorias do tipo "despesa"
    const despesas = categorias?.filter((cat) => cat.tipo === tipo);

    // 2. Ordenar as despesas pelo valor em ordem decrescente
    const despesasOrdenadas = despesas?.sort((a, b) => b.valor - a.valor);

    // 3. Pegar as 5 primeiras despesas
    const top5Despesas = despesasOrdenadas?.slice(0, 5);

    // 4. Somar o valor das demais despesas
    const outrasDespesas = despesasOrdenadas?.slice(5);
    const valorOutras = outrasDespesas?.reduce((acc, cat) => acc + cat.valor, 0);

    // 5. Adicionar uma nova categoria "Outras" com a cor cinza, caso haja "resto"
    if (despesas?.length > 5) {
      top5Despesas.push({
        id: "sefwefwefwe",
        nome: "Outras",
        valor: valorOutras,
        cor: "#B0BEC5", // Cinza
        tipo: "despesa",
      });
    }

    return top5Despesas;
  };

  const data: ChartData<"doughnut", number[], string> = {
    labels: processarCategorias()?.map(c => c.nome),
    datasets: [{
      // data: categorias.map(c => calcularReceitas(c.Transacao)),
      data: processarCategorias()?.map(c => c.valor),

      backgroundColor: processarCategorias()?.map(c => c.cor),
      borderColor: isDarkMode ? "#fff" :
        "#212445",
      borderWidth: 4,
    }],
  };

  const options: ChartOptions<"doughnut"> = {
    responsive: true,
    plugins: {
      legend: {
        position: 'right',
      },
      tooltip: {
        callbacks: {
          label: function (context) {
            const value = context.raw || 0;
            const formattedValue =
              new Intl.NumberFormat(
                "pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(Number(value))

            return `Total: ${formattedValue}`;
          }
        },

      },
      datalabels: {
        formatter: (value, ctx) => {
          const total = ctx.chart.data.datasets[0].data.reduce((acc, cur) => Number(acc) + Number(cur), 0);
          const percentage = ((value / Number(total)) * 100);
          if (percentage > 0) {

            return percentage.toFixed(2) + "%";
          }
          return null
        },
        color: '#fff',  // Cor do texto
        font: {
          weight: 'bold',
          size: 14,
        },
        anchor: 'end',
        align: 'start',
      },
    },
    maintainAspectRatio: false
  };

  return <div className='flex items-center justify-center '>
    <Doughnut data={data} options={options} className=' ' />
  </div>
};


