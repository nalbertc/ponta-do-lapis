import { useNavigate } from "react-router-dom";

import { Button } from "../components/Button";
import { Header } from "../components/Header";
import { Text } from "../components/Text";

export function NotFound() {
  const navigate = useNavigate()

  return (
    <div className="relative">
      <Header />
      <main className="w-full flex flex-col items-center ">
        <div className="flex justify-center items-center flex-col gap-6 max-w-7xl w-full min-h-[500px]">
          <p className="text-[60px] dark:text-black text-gray-200">Oops!</p>

          <Text className="text-[22px]">Não encontramos a página que você tentou acessar.</Text>

          <span className="py-4">
            <Button typeButton="primary" onClick={() => navigate("/")}>Voltar ao início</Button>
          </span>
        </div>
      </main>
    </div>
  )
}