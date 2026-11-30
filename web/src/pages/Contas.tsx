import "../styles/admin.css";
import "../styles/dashboard.css";

import { AccountsIcons } from "../assets/icons/accounts/accounts";
import { Heading } from "../components/Heading";
import { MainDash } from "../components/MainDash";
import { Page } from "../components/Page";
import { Sidebar } from "../components/Sidebar";
import { Text } from "../components/Text";
import { useDados } from "../contexts/DadosContext";

export function Contas() {
  const { contas, } = useDados()

  return (
    <Page>
      <Sidebar selected={3} />
      <div className="max-w-full w-full overflow-hidden h-full relative">
        <MainDash>
          <div className=" w-full h-full flex flex-col gap-4 py-2 px-4">
            <div className="">
              <Heading size="lg">Contas</Heading>

            </div>
            <div className="flex flex-col gap-2">
              {contas.map(conta => (
                <div key={conta.id} className="bg-cardLigth dark:bg-cardDark rounded-md p-4 dark:text-white text-black flex flex-col gap-4" >
                  <div className="flex gap-3">
                    <div className="h-10 w-10 bg-red-400 rounded-2xl" ></div>

                    <div>
                      <Heading>{conta.nome}</Heading>

                      {conta.limiteGasto && <Text>Limite: {conta.limiteGasto}</Text>}
                    </div>
                  </div>

                  <div>
                    <Text>Balanço: {new Intl.NumberFormat(
                      "pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(conta.valor)}</Text>

                  </div>


                </div>
              ))}

            </div>
          </div>

        </MainDash>
      </div>
    </Page >
  )
}

interface LocalIconProps {
  bankName?: keyof typeof AccountsIcons;
  size?: number;
  color?: string;

}

export const AccountIcon: React.FC<LocalIconProps> = ({ bankName, size = 28, color = '#000' }) => {
  if (!bankName) {
    return <></>
  }

  const Icon = AccountsIcons[bankName];

  if (!Icon) {
    console.warn(`Ícone "${name}" não encontrado.`);
    return <></>;
  }

  return <Icon size={size} style={{ color }} bankName={bankName} />;
};