import {
  CalendarCheck,
  CloudSun,
  LucideIcon,
  Shuffle,
  Zap,
} from "lucide-react";

export type TipoSelo =
  | "REGULAR"
  | "SAZONAL"
  | "EXTRAORDINARIA"
  | "ESPORADICO";

const seloConfig: Record<
  TipoSelo,
  {
    label: string;
    icon: LucideIcon;
    className: string;
  }
> = {
  REGULAR: {
    label: "Regular",
    icon: CalendarCheck,
    className:
      "bg-emerald-100 text-emerald-700 border-emerald-200 " +
      "dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800",
  },
  SAZONAL: {
    label: "Sazonal",
    icon: CloudSun,
    className:
      "bg-amber-100 text-amber-700 border-amber-200 " +
      "dark:bg-amber-950 dark:text-amber-200 dark:border-amber-800",
  },
  EXTRAORDINARIA: {
    label: "Extraordinária",
    icon: Zap,
    className:
      "bg-red-100 text-red-700 border-red-200 " +
      "dark:bg-red-950 dark:text-red-200 dark:border-red-800",
  },
  ESPORADICO: {
    label: "Esporádico",
    icon: Shuffle,
    className:
      "bg-sky-100 text-sky-700 border-sky-200 " +
      "dark:bg-sky-950 dark:text-sky-200 dark:border-sky-800",
  },
};

export function SeloMovimentacao({
  tipo,
  selected,
  setSeloSected
}: {
  tipo: TipoSelo;
  selected: TipoSelo | undefined;
  setSeloSected: React.Dispatch<React.SetStateAction<TipoSelo | undefined>>
}) {
  const { label, icon: Icon, className } = seloConfig[tipo];

  const isSelected = selected === tipo;

  const neutralClass =
    "bg-transparent text-zinc-600 border-zinc-200 " +
    "dark:text-zinc-300 dark:border-zinc-800";

  return (
    <span
      onClick={() => {
        setSeloSected((prev) => (prev === tipo ? undefined : tipo));
      }}

      className={[
        "inline-flex items-center gap-2 cursor-pointer",
        "rounded-xl border px-3 py-2",
        "text-xs font-medium w-full",
        "transition-all duration-200",
        isSelected ? className : neutralClass,
        !isSelected ? "opacity-70 hover:opacity-100" : "",
      ].join(" ")}

    >
      <Icon className="h-4 w-4" />
      {label}
    </span>
  );
}
