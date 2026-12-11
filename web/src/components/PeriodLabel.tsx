import { endOfWeek, format, startOfWeek } from "date-fns";
import { ptBR } from "date-fns/locale";

import React from "react";
import { Text } from "./Text";
import { parseLocalDate } from "../utils/datePeriod";

type Props = {
  periodType: string;
  currentDate: Date;
  dataInicio?: string;
  dataFim?: string;
  onChangeDataInicio?: (value: string) => void;
  onChangeDataFim?: (value: string) => void;
};

const PeriodLabel: React.FC<Props> = ({
  periodType,
  currentDate,
  dataInicio,
  dataFim,
  onChangeDataInicio,
  onChangeDataFim
}) => {
  if (periodType === "personalizado") {
    return (
      <div className="flex gap-1 items-center">
        <input
          type="date"
          className="bg-backgroundLight dark:bg-backgroundDark h-8 px-4 rounded-md"
          value={dataInicio ? format(parseLocalDate(dataInicio), "yyyy-MM-dd") : ""}
          onChange={(e) => onChangeDataInicio?.(e.target.value)}
        />
        <span className="mx-1">-</span>
        <input
          type="date"
          className="bg-backgroundLight dark:bg-backgroundDark h-8 px-4 rounded-md"
          value={dataFim ? format(parseLocalDate(dataFim), "yyyy-MM-dd") : ""}
          onChange={(e) => onChangeDataFim?.(e.target.value)}
        />
      </div>
    );
  }

  const label = (() => {
    switch (periodType) {
      case "dia":
        return format(currentDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
      case "semana":
      case "semanal": {
        const start = startOfWeek(currentDate, { weekStartsOn: 1 });
        const end = endOfWeek(currentDate, { weekStartsOn: 1 });
        return `${format(start, "EE", { locale: ptBR })} ${format(start, "dd/MM")} - ${format(end, "EEE", { locale: ptBR })} ${format(end, "dd/MM")} de ${format(currentDate, "yyyy", { locale: ptBR })}`;
      }
      case "mes":
      case "mensal":
        return format(currentDate, "MMMM yyyy", { locale: ptBR });
      case "ano":
        return format(currentDate, "yyyy", { locale: ptBR });
      case "semestral": {
        const inicioMes = currentDate.getMonth() < 6 ? 0 : 6;
        const inicio = new Date(currentDate.getFullYear(), inicioMes, 1);
        const fim = new Date(currentDate.getFullYear(), inicioMes + 6, 0);
        return `${format(inicio, "MMM", { locale: ptBR })} - ${format(fim, "MMM yyyy", { locale: ptBR })}`;
      }
      default:
        return "";
    }
  })();

  return <Text>{label}</Text>;
};

export default PeriodLabel;
