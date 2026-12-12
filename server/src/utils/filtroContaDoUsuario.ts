export function criarFiltroContaDoUsuario(contaId: string, usuarioId: string) {
  return {
    id: contaId,
    usuarioId,
  };
}
