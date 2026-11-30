import * as CardHorver from "@radix-ui/react-hover-card";
import { ReactNode } from "react";

interface HoverCardProps {
  trigger: ReactNode
  children?: ReactNode
}

export function HoverCard({ trigger, children }: HoverCardProps) {
  return (
    <CardHorver.Root>
      <CardHorver.Trigger>
        {trigger}
      </CardHorver.Trigger>
      <CardHorver.Portal>
        <CardHorver.Content className="bg-cardLigth border border-slate-400 p-4 rounded-lg dark:bg-cardDark z-50">
          {children}
          <CardHorver.Arrow className="fill-slate-400" />
        </CardHorver.Content>
      </CardHorver.Portal>
    </CardHorver.Root>
  )
}