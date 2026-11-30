import clsx from "clsx";
import { ReactNode } from "react";
import { useGlobal } from "../contexts/GlobalContext";
import "../styles/sidebar-right.css";
import { SidebarRight } from "./SidebarRight";

interface PageProps {
  children: ReactNode
}

export function Page({ children }: PageProps) {
  const { notifications } = useGlobal()

  return (
    <div className="h-screen flex items-center justify-center relative ">


      <div className={clsx("AppGlass", {
        // "AppGlassExpaned": expanded,
        // "AppGlass": !expanded,
      })}>
        {children}
      </div>
      {
        notifications && <SidebarRight />
      }
    </div>
  )
}