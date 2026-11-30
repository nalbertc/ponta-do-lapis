import * as ScrollArea from "@radix-ui/react-scroll-area";
import { ReactNode, useEffect, useState } from "react";
import { Header } from "./Header";

interface MainDashProps {
  children: ReactNode
  title?: string
}

export function MainDash({ children, title }: MainDashProps) {
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight - 80);

  useEffect(() => {
    const handleResize = () => {
      // Atualiza a altura sempre que a janela for redimensionada
      setViewportHeight(window.innerHeight - 80);
    };

    // Adiciona o listener de resize
    window.addEventListener('resize', handleResize);

    // Remove o listener de resize quando o componente for desmontado
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <ScrollArea.Root className="MainDash overflow-hidden relative flex items-center ">

      <Header title={title} />

      <ScrollArea.Viewport className={` w-full  h-full relative`} style={{ height: viewportHeight }}>

        {children}
      </ScrollArea.Viewport>

      <ScrollArea.Scrollbar
        className="mt-16 select-none absolute right-0 bottom-0 bg-primary/25 rounded-full w-1 transition-colors duration-[160ms] ease-out"
        orientation="vertical"
      >
        <ScrollArea.Thumb className="rounded-full w-full bg-primary cursor-pointer" />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
}


