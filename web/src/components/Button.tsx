import clsx from "clsx";
import { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  typeButton: "primary" | "primaryDark" | "secondary" | "secondaryDark" | "primaryAlt"
}

export function Button({ typeButton, children, ...rest }: ButtonProps) {
  return (
    <button style={{ lineHeight: 1 }} className={clsx("h-full min-h-10 w-full font-bold rounded-xl active:scale-[1.02] shadow px-4 flex items-center justify-center gap-4 whitespace-normal ", {
      "bg-primary text-white": typeButton === "primary",
      "bg-transparent border-2 border-primary dark:border-primary text-black dark:text-white": typeButton === "secondary",
      "bg-secondary text-white": typeButton === "primaryDark",
      "border-2 border-secondary text-black":
        typeButton === "secondaryDark",
      "bg-transparent border-2 border-secondary text-white": typeButton === "primaryAlt",
    })} {...rest} > {children}</button >
  )
}