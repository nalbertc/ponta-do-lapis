import clsx from "clsx"
import { IconType } from "react-icons"

interface CardDashboradProps {
    valor: string
    cor: string
    title: string
    Icon: IconType
}

export function CardDashborad({ valor, cor, title, Icon }: CardDashboradProps) {
    return (
        <div className={clsx("h-full w-full rounded-md p-2 flex flex-col text-white justify-between shadow-lg", cor)} >
            <div className="flex justify-between items-center">
                <span className="font-bold text-base">{title}</span>
                <Icon size={22} />
            </div>
            <span className="text-white font-bold text-2xl text-end">
                {valor}
            </span>
        </div>
    )
}