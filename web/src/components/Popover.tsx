import * as Popover from "@radix-ui/react-popover";
import { ReactNode } from "react";

interface PopoverProps {
  children?: ReactNode
  trigger: ReactNode
  disabled?: boolean
}

export function PopoverView({
  children,
  trigger
}: PopoverProps) {

  return (
    <Popover.Root>
      <Popover.Trigger
      >{trigger}</Popover.Trigger>

      <Popover.Portal>
        <Popover.Content className="min-w-[240px] max-w-72 w-full p-4 rounded-md mx-4 dark:bg-cardLigth bg-cardDark text-white dark:text-black shadow-lg flex flex-col border-blue-400 border focus:shadow-0 focus:outline-0 text-sm gap-1">
          {children}
          <Popover.Arrow className="fill-blue-400" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function PopoverCard({
  children,
  trigger,
  disabled
}: PopoverProps) {

  return (
    <Popover.Root>
      <Popover.Trigger disabled={disabled} className=""
      >{trigger}</Popover.Trigger>

      <Popover.Portal >
        <Popover.Content className="min-w-32 w-full p-3 rounded-xl mx-4 bg-cardLigth dark:bg-cardDark dark:text-white text-black shadow-lg flex flex-col border border-primary focus:shadow-0 focus:outline-0 gap-1 z-50">
          {children}
          <Popover.Arrow className="fill-primary" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function PopoverActions({
  children,
  trigger,
  disabled
}: PopoverProps) {

  return (
    <Popover.Root>
      <Popover.Trigger disabled={disabled}
      >{trigger}</Popover.Trigger>

      <Popover.Portal >
        <Popover.Content align="end" className="relative min-w-52 w-full p-2 rounded-md bg-cardLigth dark:bg-cardDark dark:text-white text-black shadow-lg flex flex-col border border-primary focus:shadow-0 focus:outline-0 z-50 ">
          {children}
          <Popover.Arrow className="fill-primary" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}