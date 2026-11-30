import { BiBarChart, BiFile, BiWallet } from "react-icons/bi";
import { IoSwapHorizontal } from "react-icons/io5";
import { LuSettings } from "react-icons/lu";
import { MdOutlineCategory } from "react-icons/md";

// Sidebar Data
export const SidebarData = [
  {
    icon: BiBarChart,
    navigate: "/",
    heading: "Ínicio",
  },
  {
    icon: BiFile,
    navigate: "/relatorio",
    heading: "Relátórios",
  },
  {
    icon: IoSwapHorizontal,
    navigate: "/transacoes",
    heading: "Transacões",
  },
  {
    icon: BiWallet,
    navigate: "/contas",
    heading: "Contas",
  },
  {
    icon: MdOutlineCategory,
    navigate: "/categorias",
    heading: "Categorias",
  },
  {
    icon: LuSettings,
    navigate: "/",
    heading: "Preferências",
  },
];
