import assert from "node:assert/strict";
import test from "node:test";
import { criarFiltroContaDoUsuario } from "../src/utils/filtroContaDoUsuario";

test("restringe a busca de conta ao ID e ao usuário autenticado", () => {
  assert.deepEqual(
    criarFiltroContaDoUsuario("conta-123", "usuario-456"),
    {
      id: "conta-123",
      usuarioId: "usuario-456",
    },
  );
});

test("não utiliza somente o ID da conta como critério de busca", () => {
  const filtro = criarFiltroContaDoUsuario("conta-terceiro", "usuario-atual");

  assert.equal(filtro.id, "conta-terceiro");
  assert.equal(filtro.usuarioId, "usuario-atual");
  assert.equal(Object.keys(filtro).length, 2);
});
