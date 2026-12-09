import {
  Agendamento,
  ClassificacaoMovimentacao,
  Conta,
  Repeticao,
  TipoTransacao,
  Transacao,
} from "@prisma/client";
import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../database";
import {
  calcularProximaExecucao,
  calcularProximaExecucaoAgendamento,
} from "../utils/calcularProximaExecucao";
import { getTransacoesPeriodo } from "../utils/formatar_transacaoes";
import { getCurrentUser } from "../utils/getUser";
import { criarFiltroContaDoUsuario } from "../utils/filtroContaDoUsuario";
import { calcularDataPagamentoSimples } from "../utils/transacaoes_futuras";

export default {
  async getAllTransactions(req: Request, res: Response) {
    try {
      const gettransacoesQueryRequest = z.object({
        offset: z.string().optional(),
      });

      const { offset = 0 } = gettransacoesQueryRequest.parse(req.query);

      const user = await getCurrentUser(req);
      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const transacoes = await prisma.transacao.findMany({
        where: { usuarioId: user.id },
        include: {
          Conta: true,
          Categoria: true,
          Subcategoria: true,
        },
      });
      return res.status(200).json(transacoes);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async visualizarTransacoesUsuario(req: Request, res: Response) {
    try {
      const gettransacoesQueryRequest = z.object({
        offset: z.string().optional(),
        limite: z.string().optional(),
        dataInicio: z.coerce.date().optional(),
        dataFim: z.coerce.date().optional(),
      });

      const { offset = 0, limite } = gettransacoesQueryRequest.parse(req.query);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const transacoes = await prisma.transacao.findMany({
        skip: offset ? Number(offset) : 0,
        take: limite ? Number(limite) : undefined,

        where: {
          usuarioId: user.id,
        },
        orderBy: {
          dataCriacao: "desc",
        },
        include: {
          Agendamentos: true,
          Categoria: true,
          Subcategoria: true,
          Conta: true,
          ContaDestino: true,
          Usuario: true,
        },
      });

      // _______________________________________
      const agendamentosAtivos = await prisma.agendamento.findMany({
        where: {
          Transacao: {
            Usuario: {
              id: user.id,
            },
          },
          ativa: true,
          proximaExecucao: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
            lte: new Date(new Date().setHours(23, 59, 59, 999)),
          },
        },
        include: {
          Transacao: true,
        },
      });

      function calcularProximaExecucao(frequencia: Repeticao, dataAtual: Date) {
        switch (frequencia) {
          case "DIARIA":
            return new Date(dataAtual.setDate(dataAtual.getDate() + 1));
          case "SEMANAL":
            return new Date(dataAtual.setDate(dataAtual.getDate() + 7));
          case "MENSAL":
            return new Date(dataAtual.setMonth(dataAtual.getMonth() + 1));
          case "ANUAL":
            return new Date(dataAtual.setFullYear(dataAtual.getFullYear() + 1));
        }
      }

      // __________________________________________________
      const totalTransacoes = await prisma.transacao.count({
        where: {
          usuarioId: user.id,
        },
      });

      return res.status(200).json({ transacoes, total: totalTransacoes });
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async cadastrarTransacao(req: Request, res: Response) {
    try {
      const createtransacaoRequestParams = z.object({
        contaId: z.string(),
        categoriaId: z.string(),
        subcategoriaId: z.string().optional(),
      });

      const createtransacaoRequestBody = z.object({
        tipo: z.enum(
          Object.values(TipoTransacao) as [TipoTransacao, ...TipoTransacao[]],
        ),
        pago: z.boolean(),
        frequencia: z
          .enum(Object.values(Repeticao) as [Repeticao, ...Repeticao[]])
          .optional(),
        valor: z.number(),
        descricao: z.string(),
        dataLancamento: z.coerce.date(),
        pagarAte: z.coerce.date().optional(),
        ehParcelado: z.boolean(),
        repetirAte: z.coerce.date().optional(),
        numeroParcelas: z.number(),
        classificacao: z.nativeEnum(ClassificacaoMovimentacao).optional(),
      });

      const { contaId, categoriaId, subcategoriaId } =
        createtransacaoRequestParams.parse(req.params);

      const {
        tipo,
        valor,
        descricao,
        repetirAte,
        frequencia,
        pago,
        dataLancamento,
        pagarAte,
        ehParcelado,
        numeroParcelas,
        classificacao,
      } = createtransacaoRequestBody.parse(req.body);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      if (!Number.isFinite(valor) || valor <= 0) {
        return res.status(400).json("O valor deve ser maior que zero");
      }

      if (
        ehParcelado &&
        (!Number.isInteger(numeroParcelas) || numeroParcelas < 1)
      ) {
        return res.status(400).json("Número de parcelas inválido");
      }

      const resultado = await prisma.$transaction(async (tx) => {
        const conta = await tx.conta.findFirst({
          where: criarFiltroContaDoUsuario(contaId, user.id),
        });

        if (!conta) {
          return { status: "conta_nao_encontrada" as const };
        }

        const categoria = await tx.categoria.findFirst({
          where: {
            id: categoriaId,
            OR: [{ usuarioId: user.id }, { usuarioId: null }],
          },
        });

        if (!categoria || categoria.tipo !== tipo) {
          return { status: "categoria_invalida" as const };
        }

        if (subcategoriaId) {
          const subcategoria = await tx.subCategoria.findFirst({
            where: {
              id: subcategoriaId,
              usuarioId: user.id,
              categoriaId: categoria.id,
            },
          });

          if (!subcategoria) {
            return { status: "subcategoria_invalida" as const };
          }
        }

        const valorTransacao = ehParcelado ? valor / numeroParcelas : valor;
        const pagoEfetivo = conta.ehCartao ? false : pago;

        // A compra no cartão consome limite mesmo quando a fatura ainda não foi paga.
        // O filtro condicional protege contra compras concorrentes acima do limite.
        if (conta.ehCartao && tipo === "despesa") {
          const consumoLimite = await tx.conta.updateMany({
            where: {
              id: conta.id,
              usuarioId: user.id,
              valor: { gte: valor },
            },
            data: {
              valor: { decrement: valor },
            },
          });

          if (consumoLimite.count !== 1) {
            return { status: "limite_insuficiente" as const };
          }
        }

        const novaTransacao = await tx.transacao.create({
          data: {
            tipo,
            valor: valorTransacao,
            descricao,
            dataLancamento,
            pago: pagoEfetivo,
            dataPagamento: pagoEfetivo ? dataLancamento : null,
            usuarioId: user.id,
            contaId: conta.id,
            categoriaId: categoria.id,
            subCategoriaId: subcategoriaId,
            classificacao,
            pagarAte:
              calcularDataPagamentoSimples(dataLancamento, conta) || pagarAte,
          },
        });

        if (frequencia) {
          const proximaExecucao = await calcularProximaExecucao(
            frequencia,
            dataLancamento,
            repetirAte,
          );

          if (proximaExecucao) {
            const repetirAteFimDoDia = repetirAte
              ? new Date(
                  Date.UTC(
                    repetirAte.getUTCFullYear(),
                    repetirAte.getUTCMonth(),
                    repetirAte.getUTCDate(),
                    26,
                    59,
                    59,
                    999,
                  ),
                )
              : null;

            await tx.agendamento.create({
              data: {
                transacaoId: novaTransacao.id,
                valor: valorTransacao,
                frequencia,
                repetirAte: repetirAteFimDoDia,
                proximaExecucao,
                pagarAte: calcularDataPagamentoSimples(proximaExecucao, conta),
              },
            });
          }
        }

        // Para contas comuns, movimenta o saldo somente quando a transação está paga.
        if (!conta.ehCartao && pagoEfetivo) {
          const operacao =
            tipo === "receita"
              ? { increment: valorTransacao }
              : tipo === "despesa"
                ? { decrement: valorTransacao }
                : null;

          if (operacao) {
            const atualizacaoSaldo = await tx.conta.updateMany({
              where: { id: conta.id, usuarioId: user.id },
              data: { valor: operacao },
            });

            if (atualizacaoSaldo.count !== 1) {
              throw new Error("Não foi possível atualizar o saldo da conta");
            }
          }
        }

        return { status: "concluida" as const };
      });

      if (resultado.status === "conta_nao_encontrada") {
        return res.status(404).json("Conta não encontrada");
      }

      if (resultado.status === "categoria_invalida") {
        return res.status(404).json("Categoria não atribuída ao usuário ou incompatível com a transação");
      }

      if (resultado.status === "subcategoria_invalida") {
        return res.status(404).json("Subcategoria não encontrada ou não pertence à categoria");
      }

      if (resultado.status === "limite_insuficiente") {
        return res.status(400).json("Limite do cartão insuficiente");
      }

      return res.status(201).json("Transação cadastrada com sucesso");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async cadastrarTransferencia(req: Request, res: Response) {
    try {
      const createtransferenciaRequestParams = z.object({
        contaId: z.string(),
        contaDestinoId: z.string(),
      });

      const createtransacaoRequestBody = z.object({
        valor: z.number().finite().positive(),
        descricao: z.string(),
        dataLancamento: z.coerce.date(),
      });

      const { contaId, contaDestinoId } =
        createtransferenciaRequestParams.parse(req.params);

      const { valor, descricao, dataLancamento } =
        createtransacaoRequestBody.parse(req.body);

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      if (contaId === contaDestinoId) {
        return res
          .status(400)
          .json("A conta de origem e destino devem ser diferentes");
      }

      const resultado = await prisma.$transaction(async (tx) => {
        const contaOrigem = await tx.conta.findFirst({
          where: criarFiltroContaDoUsuario(contaId, user.id),
        });

        if (!contaOrigem) {
          return { status: "origem_nao_encontrada" as const };
        }

        const contaDestino = await tx.conta.findFirst({
          where: criarFiltroContaDoUsuario(contaDestinoId, user.id),
        });

        if (!contaDestino) {
          return { status: "destino_nao_encontrado" as const };
        }

        // O débito condicional é executado no banco. Assim, duas transferências
        // concorrentes não conseguem gastar o mesmo saldo disponível.
        const debito = await tx.conta.updateMany({
          where: {
            id: contaOrigem.id,
            usuarioId: user.id,
            valor: { gte: valor },
          },
          data: {
            valor: { decrement: valor },
          },
        });

        if (debito.count === 0) {
          return { status: "saldo_insuficiente" as const };
        }

        const credito = await tx.conta.updateMany({
          where: {
            id: contaDestino.id,
            usuarioId: user.id,
          },
          data: {
            valor: { increment: valor },
          },
        });

        if (credito.count !== 1) {
          // Lançar erro provoca rollback também do débito.
          throw new Error("Não foi possível creditar a conta de destino");
        }

        const novaTransferencia = await tx.transacao.create({
          data: {
            dataLancamento,
            descricao,
            pago: true,
            tipo: "transferencia",
            valor,
            contaId: contaOrigem.id,
            contaDestinoId: contaDestino.id,
            usuarioId: user.id,
          },
        });

        return {
          status: "concluida" as const,
          contaOrigem: contaOrigem.nome,
          contaDestino: contaDestino.nome,
        };
      });

      if (resultado.status === "origem_nao_encontrada" ||
          resultado.status === "destino_nao_encontrado") {
        return res.status(404).json("Conta não encontrada");
      }

      if (resultado.status === "saldo_insuficiente") {
        return res
          .status(400)
          .json("Você não possui saldo suficiente para transferir");
      }

      return res.status(200).json({
        contaOrigem: resultado.contaOrigem,
        contaDestino: resultado.contaDestino,
        valor,
        descricao,
        dataLancamento,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async atualizarTransacao(req: Request, res: Response) {
    try {
      const updateTransactionRequestParams = z.object({
        transacaoId: z.string(),
      });

      const updateTransactionRequestBody = z.object({
        pago: z.boolean().optional(),
        ativa: z.boolean().optional(),
      });

      const { transacaoId } = updateTransactionRequestParams.parse(req.params);
      const { ativa, pago } = updateTransactionRequestBody.parse(req.body);
      const user = await getCurrentUser(req);
      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      async function buscarTransacao(
        idProcurado: string,
      ): Promise<Trans | Agend | null> {
        const transacao = await prisma.transacao.findFirst({
          where: { id: idProcurado, usuarioId: user.id },
          include: { Agendamentos: true, Conta: true },
        });

        if (transacao) return transacao;

        const agendamento = await prisma.agendamento.findFirst({
          where: {
            id: idProcurado,
            Transacao: { usuarioId: user.id },
          },
          include: {
            Transacao: { include: { Conta: true } },
          },
        });

        return agendamento || null;
      }

      const itemEncontrado = await buscarTransacao(transacaoId);

      if (!itemEncontrado) {
        return res.status(404).json("Transação não encontrada");
      }

      async function atualizarValorConta(
        contaId: string,
        valorAtual: number,
        valorTransacao: number,
        tipoTransacao: TipoTransacao,
        pago: boolean,
      ) {
        const conta = await prisma.conta.findUnique({
          where: {
            id: contaId,
          },
        });

        if (conta) {
          let novoValor = valorAtual;

          if (conta.ehCartao) {
            if (tipoTransacao === TipoTransacao.despesa) {
              novoValor = pago
                ? valorAtual + valorTransacao // pagou → limite volta
                : valorAtual - valorTransacao; // desmarcou → limite diminui
            }
          } else {
            // 🔹 CONTA NORMAL
            if (tipoTransacao === TipoTransacao.receita) {
              novoValor = pago
                ? valorAtual + valorTransacao
                : valorAtual - valorTransacao;
            }

            if (tipoTransacao === TipoTransacao.despesa) {
              novoValor = pago
                ? valorAtual - valorTransacao
                : valorAtual + valorTransacao;
            }
          }

          await prisma.conta.update({
            where: { id: contaId },
            data: { valor: novoValor },
          });
        }

        // const novoValor =
        //   tipoTransacao === TipoTransacao.receita
        //     ? pago
        //       ? valorAtual + valorTransacao
        //       : valorAtual - valorTransacao
        //     : tipoTransacao === TipoTransacao.despesa
        //     ? pago
        //       ? valorAtual - valorTransacao
        //       : valorAtual + valorTransacao
        //     : valorAtual;

        // await prisma.conta.update({
        //   where: { id: contaId },
        //   data: { valor: novoValor },
        // });
      }

      if ("tipo" in itemEncontrado) {
        const transacao = itemEncontrado as Trans;

        if (transacao.pago === pago) {
          return res.status(400).json("Operação já realizada");
        }

        const transacaoAtualizada = await prisma.transacao.update({
          where: { id: transacao.id },
          data: { pago, dataPagamento: pago ? new Date() : null },
          include: { Conta: true },
        });

        await atualizarValorConta(
          transacaoAtualizada.Conta.id,
          Number(transacaoAtualizada.Conta.valor),
          Number(transacaoAtualizada.valor),
          transacaoAtualizada.tipo,
          pago!,
        );

        return res.status(200).json("Transação atualizada");
      }

      if ("frequencia" in itemEncontrado) {
        const agendamento = itemEncontrado as Agend;

        if (pago === undefined) {
          return res.status(400).json("Estado de pagamento não informado");
        }

        if (agendamento.pago === pago) {
          return res.status(400).json("Operação já realizada");
        }

        const resultado = await prisma.$transaction(async (tx) => {
          // A condição pelo estado anterior impede que duas requisições concorrentes
          // processem o mesmo agendamento e atualizem o saldo duas vezes.
          const atualizacao = await tx.agendamento.updateMany({
            where: {
              id: agendamento.id,
              pago: agendamento.pago,
            },
            data: {
              pago,
              dataPagamento: pago ? new Date() : null,
            },
          });

          if (atualizacao.count === 0) {
            return { status: "ja_atualizado" as const };
          }

          const agendamentoAtualizado = await tx.agendamento.findFirst({
            where: {
              id: agendamento.id,
              Transacao: { usuarioId: user.id },
            },
            include: {
              Transacao: { include: { Conta: true } },
            },
          });

          if (!agendamentoAtualizado) {
            throw new Error("Agendamento não encontrado durante a atualização");
          }

          // Atualiza o saldo dentro da mesma transação do agendamento.
          const conta = agendamentoAtualizado.Transacao.Conta;
          const tipoTransacao = agendamentoAtualizado.Transacao.tipo;
          let operacaoSaldo: "increment" | "decrement" | null = null;

          if (conta.ehCartao && tipoTransacao === TipoTransacao.despesa) {
            operacaoSaldo = pago ? "increment" : "decrement";
          } else if (!conta.ehCartao && tipoTransacao === TipoTransacao.receita) {
            operacaoSaldo = pago ? "increment" : "decrement";
          } else if (!conta.ehCartao && tipoTransacao === TipoTransacao.despesa) {
            operacaoSaldo = pago ? "decrement" : "increment";
          }

          // Incremento/decremento atômico evita sobrescrever alterações concorrentes
          // no saldo e mantém o valor Decimal sem conversão para number.
          if (operacaoSaldo === "increment") {
            await tx.conta.update({
              where: { id: conta.id },
              data: { valor: { increment: agendamentoAtualizado.valor } },
            });
          } else if (operacaoSaldo === "decrement") {
            await tx.conta.update({
              where: { id: conta.id },
              data: { valor: { decrement: agendamentoAtualizado.valor } },
            });
          }

          const agendamentoComSucessor = await tx.agendamento.findFirst({
            where: {
              agendamentoAnteriorId: agendamento.id,
            },
          });

          const novaDataExecucao = calcularProximaExecucaoAgendamento(
            agendamento.frequencia,
            agendamento.proximaExecucao,
          );

          if (
            agendamentoComSucessor ||
            (agendamento.repetirAte &&
              novaDataExecucao > agendamento.repetirAte)
          ) {
            return {
              status: "sem_novo_sucessor" as const,
              agendamento: agendamentoAtualizado,
            };
          }

          if (!pago) {
            return {
              status: "atualizado" as const,
              agendamento: agendamentoAtualizado,
            };
          }

          const proximoAgendamento = await tx.agendamento.create({
            data: {
              proximaExecucao: novaDataExecucao,
              ativa: true,
              valor: agendamento.valor,
              frequencia: agendamento.frequencia,
              transacaoId: agendamento.transacaoId,
              repetirAte: agendamento.repetirAte,
              agendamentoAnteriorId: agendamento.id,
              pagarAte: calcularDataPagamentoSimples(
                novaDataExecucao,
                conta,
              ),
            },
          });

          await tx.agendamento.update({
            where: { id: agendamento.id },
            data: { proximoAgendamentoId: proximoAgendamento.id },
          });

          return { status: "sucessor_criado" as const };
        });

        if (resultado.status === "ja_atualizado") {
          return res.status(400).json("Operação já realizada");
        }

        if (resultado.status === "sucessor_criado") {
          return res
            .status(200)
            .json("Agendamento atualizado e novo agendamento criado");
        }

        if (resultado.status === "sem_novo_sucessor") {
          return res.status(200).json({
            agendamento: resultado.agendamento,
          });
        }

        return res.status(200).json("Agendamento atualizado");
      }

      return res.status(400).json("Tipo de transação/agendamento inválido");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Erro interno do servidor");
    }
  },

  async visualizarTransacao(req: Request, res: Response) {
    try {
      const gettransacaoRequestParams = z.object({
        transacaoId: z.string(),
      });

      const { transacaoId } = gettransacaoRequestParams.parse(req.params);
      const user = await getCurrentUser(req);
      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      const transacao = await prisma.transacao.findFirst({
        where: {
          id: transacaoId,
          usuarioId: user.id,
        },
        include: {
          Categoria: true,
          Subcategoria: true,
          Conta: true,
        },
      });

      if (!transacao) {
        return res.status(404).json("Transação não encontrada");
      }

      return res.status(200).json(transacao);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },

  async deletarTransacao(req: Request, res: Response) {
    try {
      const updateTransactionRequestParams = z.object({
        transacaoId: z.string(),
      });

      const { transacaoId } = updateTransactionRequestParams.parse(req.params);
      const user = await getCurrentUser(req);
      if (!user) {
        return res.status(404).json("Usuário não encontrado");
      }

      // return res.status(200).json(transacaoId);

      async function buscarTransacao(
        idProcurado: string,
      ): Promise<Trans | Agend | null> {
        const transacao = await prisma.transacao.findFirst({
          where: { id: idProcurado, usuarioId: user.id },
          include: { Agendamentos: true, Conta: true },
        });

        if (transacao) return transacao;

        const agendamento = await prisma.agendamento.findFirst({
          where: {
            id: idProcurado,
            Transacao: { usuarioId: user.id },
          },
          include: {
            Transacao: { include: { Conta: true } },
          },
        });

        return agendamento || null;
      }

      const itemEncontrado = await buscarTransacao(transacaoId);

      if (!itemEncontrado) {
        return res.status(404).json("Transação não encontrada");
      }

      async function atualizarValorConta(
        contaId: string,
        valorAtual: number,
        valorTransacao: number,
        tipoTransacao: TipoTransacao,
        pago: boolean,
        contaDestinoId?: string | null,
      ) {
        // Define o multiplicador da operação
        if (
          tipoTransacao === TipoTransacao.receita ||
          tipoTransacao === TipoTransacao.despesa
        ) {
          const operacao = tipoTransacao === TipoTransacao.receita ? -1 : 1;

          const novoValor = pago
            ? valorAtual + valorTransacao * operacao
            : valorAtual;

          await prisma.conta.update({
            where: { id: contaId },
            data: { valor: novoValor },
          });

          return;
        }

        if (tipoTransacao === TipoTransacao.transferencia) {
          if (!contaDestinoId) {
            throw new Error("Transferência precisa de conta destino");
          }

          // Conta de origem → perde dinheiro
          const contaOrigem = await prisma.conta.findUnique({
            where: { id: contaId },
          });
          // Conta destino → recebe dinheiro
          const contaDestino = await prisma.conta.findUnique({
            where: { id: contaDestinoId },
          });

          if (!contaOrigem || !contaDestino) {
            throw new Error("Conta origem ou destino não encontrada.");
          }

          // Se foi pago: atualiza
          // Se NÃO foi pago: tudo permanece igual (sem alteração)
          if (pago) {
            const novoValorOrigem = Number(contaOrigem.valor) + valorTransacao;
            const novoValorDestino =
              Number(contaDestino.valor) - valorTransacao;

            await prisma.$transaction([
              prisma.conta.update({
                where: { id: contaId },
                data: { valor: novoValorOrigem },
              }),
              prisma.conta.update({
                where: { id: contaDestinoId },
                data: { valor: novoValorDestino },
              }),
            ]);
          }

          return;
        }
      }

      if ("tipo" in itemEncontrado) {
        const transacao = itemEncontrado as Trans;

        const transacaoAtualizada = await prisma.transacao.delete({
          where: { id: transacao.id },
          include: { Conta: true },
        });

        await atualizarValorConta(
          transacaoAtualizada.Conta.id,
          Number(transacaoAtualizada.Conta.valor),
          Number(transacaoAtualizada.valor),
          transacaoAtualizada.tipo,
          transacao.pago,
          transacaoAtualizada.contaDestinoId,
        );

        return res.status(200).json("Transação deletada");
      }

      // if ("frequencia" in itemEncontrado) {
      //   const agendamento = itemEncontrado as Agend;

      //   const agendamentoAtualizado = await prisma.agendamento.update({
      //     where: { id: agendamento.id },
      //     data: { pago },
      //     include: {
      //       Transacao: { include: { Conta: true } },
      //     },
      //   });

      //   await atualizarValorConta(
      //     agendamentoAtualizado.Transacao.Conta.id,
      //     Number(agendamentoAtualizado.Transacao.Conta.valor),
      //     Number(agendamentoAtualizado.Transacao.valor),
      //     agendamentoAtualizado.Transacao.tipo,
      //     agendamentoAtualizado.pago
      //   );
      //   // if (agendamentoAtualizado.pago !== pago) {
      //   // }

      //   const agendamentosComReferencia = await prisma.agendamento.findFirst({
      //     where: {
      //       agendamentoAnteriorId: agendamento.id,
      //     },
      //   });

      //   const novaDataExecucao = calcularProximaExecucaoAgendamento(
      //     agendamento.frequencia,
      //     agendamento.proximaExecucao
      //   );

      //   // nao proseguir para criar novo agendamento se já existir uma referencia ao agendamento atual
      //   if (
      //     agendamentosComReferencia ||
      //     (agendamento.repetirAte && novaDataExecucao > agendamento.repetirAte)
      //   ) {
      //     return res.status(200).json({ agendamento });
      //   }

      //   if (pago) {
      //     const novaAtivacao =
      //       agendamento.repetirAte && novaDataExecucao > agendamento.repetirAte
      //         ? false
      //         : true;

      //     // Criação de novo agendamento referenciando o anterior
      //     const proximoAgendamento = await prisma.agendamento.create({
      //       data: {
      //         proximaExecucao: novaDataExecucao,
      //         ativa: novaAtivacao,
      //         valor: agendamento.valor,
      //         frequencia: agendamento.frequencia,
      //         transacaoId: agendamento.transacaoId,
      //         repetirAte: agendamento.repetirAte,
      //         agendamentoAnteriorId: agendamento.id, // Relaciona o novo agendamento ao anterior
      //       },
      //     });

      //     // atualizando o agendamento anterior com o id do proximo agendamento
      //     await prisma.agendamento.update({
      //       where: {
      //         id: agendamento.id,
      //       },
      //       data: {
      //         proximoAgendamentoId: proximoAgendamento.id,
      //       },
      //     });

      //     return res
      //       .status(200)
      //       .json("Agendamento atualizado e novo agendamento criado");
      //   }
      // }

      return res.status(400).json("Tipo de transação/agendamento inválido");
    } catch (error) {
      console.error(error);
      return res.status(500).json("Erro interno do servidor");
    }
  },

  async transacoesFormatadas(req: Request, res: Response) {
    try {
      const gettransacoesQueryRequest = z.object({
        dataInicio: z.string().datetime({ offset: true }),
        dataFim: z.string().datetime({ offset: true }),
      });
      const { dataFim, dataInicio } = gettransacoesQueryRequest.parse(
        req.query,
      );

      console.log({ dataFim, dataInicio });

      const user = await getCurrentUser(req);

      if (!user) {
        return res.status(404).json("Usuario não encontrado");
      }

      const transacoes = await getTransacoesPeriodo(
        user.id,
        new Date(dataInicio),
        new Date(dataFim),
      );

      return res.status(200).json(transacoes);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Internal server error");
    }
  },
};

interface Trans extends Transacao {
  Agendamentos: Agendamento[];
}

interface Agend extends Agendamento {
  Transacao: Transacao;
}

async function atualizarValorConta(conta: Conta, transacao: Transacao) {
  if (conta.ehCartao) {
    // Para cartão: atualizar limite utilizado quando paga a fatura
    await prisma.conta.update({
      where: { id: conta.id },
      data: {
        valor: {
          increment: Number(transacao.valor), // Diminui o limite utilizado
        },
      },
    });
  } else {
    // Para conta normal: atualizar saldo
    await prisma.conta.update({
      where: { id: conta.id },
      data: {
        valor:
          transacao.tipo === TipoTransacao.receita
            ? { increment: Number(transacao.valor) }
            : transacao.tipo === TipoTransacao.despesa
              ? { decrement: Number(transacao.valor) }
              : conta.valor,
      },
    });
  }
}

async function atualizarLimiteCartao(conta: Conta, valor: number) {
  // Aumenta o limite utilizado quando faz uma compra no cartão
  await prisma.conta.update({
    where: { id: conta.id },
    data: {
      valor: {
        decrement: Number(valor),
      },
    },
  });
}

// export function calcularDataPagamentoSimples(
//   dataLancamento: Date,
//   conta: Conta
// ): Date | null {
//   if (!conta?.ehCartao || !conta.diaFechaFatura || !conta.diaPagamentoCartao) {
//     return null;
//   }

//   const dataCompra = new Date(dataLancamento);
//   const ano = dataCompra.getFullYear();
//   const mes = dataCompra.getMonth();
//   const dia = dataCompra.getDate();

//   const diaFechamento = conta.diaFechaFatura;
//   const diaPagamento = conta.diaPagamentoCartao;

//   // Determinar data de fechamento
//   let dataFechamento: Date;
//   if (dia <= diaFechamento) {
//     dataFechamento = new Date(ano, mes, diaFechamento);
//   } else {
//     dataFechamento = new Date(ano, mes + 1, diaFechamento);
//   }

//   // Determinar data de pagamento
//   if (diaPagamento > diaFechamento) {
//     // Pagamento no mesmo mês do fechamento
//     return new Date(
//       dataFechamento.getFullYear(),
//       dataFechamento.getMonth(),
//       diaPagamento
//     );
//   } else {
//     // Pagamento no mês seguinte
//     return new Date(
//       dataFechamento.getFullYear(),
//       dataFechamento.getMonth() + 1,
//       diaPagamento
//     );
//   }
// }
