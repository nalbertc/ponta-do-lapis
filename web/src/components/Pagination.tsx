interface PaginacaoProps {
  totalItens: number
  itensPorPagina: number
  paginaAtual: number
  setPaginaAtual: React.Dispatch<React.SetStateAction<number>>
}

export function Paginacao({ totalItens, itensPorPagina, paginaAtual, setPaginaAtual }: PaginacaoProps) {


  const totalPaginas = Math.ceil(totalItens / itensPorPagina);

  const paginasVisiveis = 5; // Quantidade de números de página visíveis
  const metadePaginasVisiveis = Math.floor(paginasVisiveis / 2);

  let inicioPaginas = paginaAtual - metadePaginasVisiveis;
  let finalPaginas = paginaAtual + metadePaginasVisiveis;

  if (inicioPaginas < 1) {
    inicioPaginas = 1;
    finalPaginas = paginasVisiveis;
  }

  if (finalPaginas > totalPaginas) {
    finalPaginas = totalPaginas;
    inicioPaginas = totalPaginas - paginasVisiveis + 1;
    if (inicioPaginas < 1) {
      inicioPaginas = 1;
    }
  }

  const paginas = [];

  for (let i = inicioPaginas; i <= finalPaginas; i++) {
    paginas.push(i);
  }

  const proximaPagina = () => {
    if (paginaAtual < totalPaginas) {
      setPaginaAtual(paginaAtual + 1);
    }
  };

  const paginaAnterior = () => {
    if (paginaAtual > 1) {
      setPaginaAtual(paginaAtual - 1);
    }
  };

  const irParaPagina = (pagina: number) => {
    setPaginaAtual(pagina);
  };

  return (
    <div className="flex items-center justify-center space-x-2 py-4 dark:text-white text-black">
      <button
        onClick={paginaAnterior}
        disabled={paginaAtual === 1}
        className="px-3 py-1 bg-backgroundLight dark:bg-backgroundDark shadow-custom  rounded disabled:cursor-not-allowed disabled:dark:bg-slate-700 disabled:bg-slate-300"
      >
        &laquo;
      </button>
      {paginas.map((pagina) => (
        <button
          key={pagina}
          onClick={() => irParaPagina(pagina)}
          className={`flex justify-center py-1 rounded w-8  ${pagina === paginaAtual ? 'bg-primary text-white' : 'bg-backgroundLight dark:bg-backgroundDark'
            }`}
        >
          {pagina}
        </button>
      ))}
      <button
        onClick={proximaPagina}
        disabled={paginaAtual === totalPaginas}
        className="px-3 py-1 bg-backgroundLight dark:bg-backgroundDark shadow-custom rounded disabled:cursor-not-allowed disabled:dark:bg-slate-700 disabled:bg-slate-300"
      >
        &raquo;
      </button>
    </div>
  );
}


