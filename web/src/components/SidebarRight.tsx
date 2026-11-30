import "../styles/sidebar-right.css";

import clsx from "clsx";
import { motion } from "framer-motion";

import * as ScrollArea from "@radix-ui/react-scroll-area";
import dayjs from "dayjs";
import { CheckCircle, Info, Lightbulb, TrendingDown, TriangleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useGlobal } from "../contexts/GlobalContext";
import { api } from "../services/api";
import { Insights } from "../utils/types";
import { Heading } from "./Heading";
import { Text } from "./Text";

export function SidebarRight() {
  const { setNotifications } = useGlobal()
  const [insight, setInsight] = useState<Insights[]>([])
  const [alt, _setAlt] = useState(window.innerHeight)

  useEffect(() => {
    (async () => {
      const { data } = await api.get(`/insight`)

      setInsight(data)
    })();
  }, []);

  useEffect(() => {
    const handleResize = () => {


    };

    // Verifica o tamanho da tela ao montar o componente e ao redimensionar
    handleResize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <motion.div
      className="sidebar-right h-screen px-2 dark:bg-drawerDark bg-drawerLigth z-50 shadow" animate>

      <div className="flex flex-col h-full relative">

        <div className="flex items-center justify-end cursor-pointer absolute p-1 right-0 top-2" onClick={() => setNotifications(false)}>
          <X size={28} className="text-black dark:text-white" />
        </div>

        <div className="h-12 flex items-center">

          <Heading size="sm">
            Notificações
          </Heading>
        </div>

        <ScrollArea.Root className="overflow-hidden relative">
          <ScrollArea.Viewport className="mr-2 pb-20 " style={{ height: alt - 60 }}>
            {insight?.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.2 }}
                className="flex flex-col gap-1 items-end"

              >
                <Text className="font-medium text-[#969BA0]" size="sm">

                  {dayjs(item.dataCriacao).locale("pt-br").format("hh:mm DD/MM/YYYY")}
                </Text>
                <div className={clsx("w-full  border rounded-2xl flex items-center py-2 px-3 gap-4",
                  {
                    "bg-[#A9C0E2] dark:bg-[#1E2A4A] border-[#094BAC]": item.tipo === "INFO" || item.tipo === "TENDENCIA",
                    "bg-[#bfebd2] dark:bg-[#1E3A2A] border-[#34AF68]": item.tipo === "POSITIVO",
                    "bg-[#FFF2C5] dark:bg-[#3A371E] border-[#E4B926]": item.tipo === "ALERTA" || item.tipo === "ANOMALIA",
                    "bg-[#F3A9A9] dark:bg-[#3A1E1E] border-[#FF5757]": item.tipo === "NEGATIVO",
                    "bg-[#E0C7EC] dark:bg-[#2A1E3A] border-[#7D13CE]": item.tipo === "DICA"
                  }
                )} >

                  {
                    item.tipo === "INFO" || item.tipo === "TENDENCIA" ? <div className="text-[#094BAC]">
                      <Info size={28} />
                    </div> : item.tipo === "POSITIVO" ? <div className="text-[#34AF68]">
                      <CheckCircle size={28} />
                    </div> : item.tipo === "ALERTA" || item.tipo === "ANOMALIA" ? <div className="text-[#E4B926]">
                      <TriangleAlert size={28} />
                    </div> : item.tipo === "NEGATIVO" ? <div className="text-[#FF5757]">
                      <TrendingDown size={28} />
                    </div> : <div className="text-[#7D13CE]">
                      <Lightbulb size={28} />
                    </div>
                  }
                  <div>
                    <p className="text-gray-800 dark:text-white font-medium">{item.titulo}</p>
                    <p className="text-sm text-gray-700 dark:text-gray-400 mt-1">{item.descricao}</p>
                  </div>
                </div>
              </motion.div>))}

          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar
            className="my-1 select-none absolute right-0 bottom-0 bg-primary/25 rounded-full w-1 transition-colors duration-[160ms] ease-out"
            orientation="vertical">
            <ScrollArea.Thumb className="rounded-full w-full bg-primary cursor-pointer" />
          </ScrollArea.Scrollbar>
        </ScrollArea.Root>
      </div>
    </motion.div >


  );
}
