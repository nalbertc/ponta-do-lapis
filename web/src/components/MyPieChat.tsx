import { useState } from 'react';
import { VictoryPie } from 'victory';
import { Categoria, Transacao } from '../utils/types';

interface PieProps {
  categorias: Categoria[]
}

const MyPieChart = ({ categorias }: PieProps) => {
  const [visibleLabels, setVisibleLabels] = useState(Array(categorias.length).fill(false));

  // const calcularDespesas = (transacoes: Transacao[]) => {
  //   return transacoes.reduce((acc, transacao) => acc + Number(transacao.valor), 0);
  // };

  function calcularDespesas(trancacao: Transacao[]) {
    const transacoesReceitas = trancacao.filter(
      (conta) => conta.tipo === 'despesa'
    );

    const receitas = transacoesReceitas.reduce((acc, conta) => {
      return acc + Number(conta?.valor);
    }, 0);

    return receitas;
  }

  const data = categorias.map((categoria, index) => ({
    y: calcularDespesas(categoria.Transacao),
    label: `${categoria.nome}: ${new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(calcularDespesas(categoria.Transacao))}`,
    index,
  }));

  return (
    <VictoryPie
      labels={({ datum }) => visibleLabels[datum.index] ? datum.label : null}
      colorScale={categorias.map(categoria => categoria.cor)}
      data={data}
      events={[{
        target: "data",
        eventHandlers: {
          onClick: (_event, props) => {
            const index = props.index;
            setVisibleLabels(prevState => {
              const newState = [...prevState];
              newState[index] = !newState[index];
              return newState;
            });
          }
        }
      }]}
    />
  );
};

export default MyPieChart;
