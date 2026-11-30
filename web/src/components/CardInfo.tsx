import { IconType } from "react-icons";
import { Text } from "./Text";

interface CardInfoProps {
  despesa: number,
  valorFuturo: number
  color: string
  title: string
  Icon: IconType
}

export function CardInfo({ despesa, valorFuturo, title, color, Icon }: CardInfoProps) {
  return (
    <div className="dark:bg-cardDark bg-cardLigth rounded-xl p-4 w-full">
      <div className="flex flex-col">
        <div className="flex items-center justify-between">
          <Text size="lg" className="font-semibold">{title}</Text>
          <Icon className="dark:text-white text-black" />
        </div>

        <span className=" text-2xl font-bold" style={{ color: color }}>
          {new Intl.NumberFormat(
            "pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(
            despesa
          )}
        </span>
      </div>
      <Text size="sm">{new Intl.NumberFormat(
        "pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(valorFuturo)
      }</Text>
    </div>
  )
}