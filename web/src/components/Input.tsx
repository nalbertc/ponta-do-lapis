import { InputHTMLAttributes, useState } from "react";
import { IconType } from "react-icons";
import { RiEyeCloseFill, RiEyeFill } from "react-icons/ri";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  isPass?: boolean
  Icon?: IconType
}

export function Input({ isPass, type, Icon, ...rest }: InputProps) {
  const [typeCurrent, setTypeCurrent] = useState(type)

  return (
    <div className="relative h-10 w-full">
      <input type={typeCurrent} className="bg-slate-100 dark:bg-backgroundDark h-full w-full rounded-md px-4 text-black dark:text-white outline-none border dark:border-[#353751] disabled:cursor-not-allowed" {...rest} />

      {isPass ? <span className="absolute right-4 top-1/2 -translate-y-1/2 dark:text-white text-black">

        {typeCurrent === "password" ?
          <RiEyeFill size={20} onClick={() => setTypeCurrent("text")} />
          :
          <RiEyeCloseFill size={20} onClick={() => setTypeCurrent("password")} />
        }
      </span> : <span className="absolute right-4 top-1/2 -translate-y-1/2 dark:text-slate-500 text-slate-400">
        {Icon &&
          <Icon size={20} />
        }
      </span>}
    </div>
  )
}