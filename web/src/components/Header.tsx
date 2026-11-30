import { FaBars } from "react-icons/fa6";

import { Bell, Plus } from "lucide-react";
import Logo from "../assets/logo.svg";
import { useGlobal } from "../contexts/GlobalContext";
import { Heading } from "./Heading";
import { ModalNewOptions } from "./ModalNewOptions";

interface HeaderProps {
  title?: string
}

export function Header({ title }: HeaderProps) {
  const { setExpanded, setNotifications, numberNotif } = useGlobal()


  return (
    <header className="w-full h-16 bg-headerLight dark:bg-headerDark grid px-4 items-center grid-cols-3">
      <div className="flex items-center gap-4 min-w-0">
        <div className="h-6 w-6 flex items-center justify-center text-black dark:text-white cursor-pointer md:hidden" onClick={() => setExpanded(true)}>
          <FaBars size={28} />

        </div>

        <Heading size="lg" className="truncate min-w-0">
          {title}
        </Heading>
      </div>


      <div className=" flex justify-center min-w-0">
        <img src={Logo} alt="logo" className="w-16 max-h-16 md:hidden" />
      </div>

      <div className="flex min-w-0 justify-end items-center gap-2">
        <div className="relative" onClick={() => setNotifications(true)}>

          <Bell className="dark:text-white text-black cursor-pointer" size={28} />

          {numberNotif > 0 &&
            <div className="absolute bg-red-400 -top-1 -right-1 text-white h-4 w-4 flex items-center justify-center rounded-full text-xs">
              {numberNotif}
            </div>}
        </div>
        {/* <DropdownMenu /> */}
        <ModalNewOptions trigger={

          <Plus className="dark:text-white text-black" size={38} />
        } />
      </div>
    </header>
  )
}