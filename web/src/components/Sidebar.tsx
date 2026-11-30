import "../styles/sidebar.css";

import clsx from "clsx";
import { motion } from "framer-motion";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { LogOut } from "lucide-react";
import { FaChevronLeft } from "react-icons/fa6";
import Logo from "../assets/logo.svg";
import { useAuth } from "../contexts/AuthContext";
import { useGlobal } from "../contexts/GlobalContext";
import { SidebarData } from "../utils/Data";
import { Avatar } from "./Avatar";
import { DarkMode } from "./DarkMode";
import { Text } from "./Text";

interface SidebarProps {
  selected?: number
}

export function Sidebar({ selected }: SidebarProps) {
  const { expanded, setExpanded } = useGlobal()
  const navigate = useNavigate()
  const { signOut, user } = useAuth();

  const sidebarVariants = {
    true: {
      left: "0",
    },
    false: {
      left: "-60%",
    },
  };


  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setExpanded(true);
      } else {
        setExpanded(false);
      }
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
      className="sidebar h-screen px-2 dark:bg-drawerDark bg-drawerLigth z-40 "
      variants={sidebarVariants}
      animate={expanded ? "true" : "false"} >

      <div className="absolute right-0 translate-x-1/2 top-4 h-8 w-8 rounded-full flex items-center justify-center cursor-pointer border dark:border-drawerDark border-slate-200 dark:bg-headerDark bg-[#f9f9f9] text-[#969ba0] md:hidden" onClick={() => setExpanded(false)}>
        <FaChevronLeft size={20} />
      </div>

      <div className="logo max-h-14 h-full gap-2">
        <img src={Logo} alt="logo" className="w-14" />
        <Text className="text-[24px]">Ponta do Lápis</Text>
      </div>

      <div className="mt-2 flex flex-col gap-4 text-[#969BA0] h-full justify-between pb-4">
        <div className="flex flex-col gap-2">

          {SidebarData.map((item, index) => {
            return (
              <div
                className={selected === index ? "menuItem active dark:text-primary px-4 text-[#363062] dark:bg-[#191933] bg-[#eee]" : "menuItem px-4"}
                key={index}
                onClick={() => navigate(item.navigate)}
                title={item.heading}
              >
                <item.icon size={20} />
                <span className={clsx({
                  "hidden": !expanded,
                  "block": expanded,
                })}>{item.heading}</span>
              </div>
            );
          })}
          <DarkMode />
        </div>
        <div className="border-t border-gray-200 dark:border-gray-500 flex items-center justify-between">
          <div
            className="flex py-2 items-center justify-center focus:shadow-0 focus:outline-0 gap-2"
          >
            <Avatar />
            <div>
              <div> {avatar(user?.name)}</div>
              {/* <Text size="sm">{user?.email}</Text> */}
            </div>

          </div>
          <div
            className="h-10 px-2 gap-3 flex flex-row items-center cursor-pointer focus:shadow-0 focus:outline-0 "
            onClick={() => signOut()}
          >
            <LogOut className="dark:text-white" size={20} />

          </div>
        </div>

      </div>
    </motion.div >


  );
}


function avatar(nome: string | undefined) {
  if (nome === undefined) {
    return "Erro";
  }

  const palavras = nome.split(" ");

  const iniciais: string[] = [];

  palavras.forEach((palavra, i) => {

    if (i === 0 || i === palavras.length - 1) {
      iniciais.push(palavra + " ");
    }
  });

  return iniciais;
}