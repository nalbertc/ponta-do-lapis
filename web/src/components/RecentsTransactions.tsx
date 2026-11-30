import { motion } from "framer-motion";
import { BiTransfer } from "react-icons/bi";
import { FiArrowDownRight, FiArrowUpRight } from "react-icons/fi";
import { AccountIcon } from "../pages/Contas";
import { dateFarmater } from "../pages/Dashboard";
import { LocalIcon } from "../pages/Transacoes";
import { IAtividadesRecentes } from "../utils/types";
import { Text } from "./Text";

interface RecentsTransactionsProps {
  transacoes: IAtividadesRecentes[]
}

export function RecentsTransactions({ transacoes }: RecentsTransactionsProps) {
  return (
    <div className="dark:bg-cardDark bg-cardLigth rounded-mdw-full">
      <div className="flex flex-col gap-2 relative mb-3 group">
        {transacoes?.map((transacao, i) => (

          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.2 }}>
            <div key={`${transacao.id}+${i}`} className="flex gap-4 py-3 items-center">
              <div>
                {transacao.tipo === "conta" ? <AccountIcon size={32} bankName={transacao.icone as any} color={transacao.cor} />
                  : transacao.tipo === "categoria" || transacao.tipo === "subcategoria" ? <LocalIcon size={32} name={transacao.icone as any} color={transacao.cor} /> : transacao.transacao === "despesa" ? <FiArrowUpRight size={32} color="#ED5D71" /> : transacao.transacao === "receita" ? <FiArrowDownRight size={32} color="#7DE39F" /> : <BiTransfer size={32} color="#FEBB61" />}
              </div>
              <div className="flex gap-4 items-center dark:text-white text-black justify-between w-full">
                <div className="flex flex-col">

                  <div className="font-semibold">Nova {transacao.tipo === "transacao" ? "transação" : transacao.tipo} cadastrada</div>
                  {transacao.desc}
                </div>
                <div className="">
                  <Text size="sm">{dateFarmater(transacao.data)}</Text>
                </div>

              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}