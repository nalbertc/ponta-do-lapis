
import { ReactNode, SelectHTMLAttributes } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  name?: string;
  children: ReactNode;
}

function Select({ name, children, ...rest }: SelectProps) {

  return (
    <div className="select-block relative text-slate-950 w-full min-w-16">
      <select
        id={name}
        {...rest}
        className="h-10  w-full  bg-slate-100 dark:bg-drawerDark rounded-xl px-4 text-black dark:text-white"
      >
        {children}
      </select>
    </div>
  );
}

export { Select };


