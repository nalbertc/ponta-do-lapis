import * as AvatarDemo from "@radix-ui/react-avatar";
import { useAuth } from "../contexts/AuthContext";

export function Avatar() {
  const { user } = useAuth()

  function avatar(nome: string | undefined) {
    if (nome === undefined) {
      return "Erro";
    }

    const palavras = nome.split(" ");

    const iniciais: string[] = [];

    palavras.forEach((palavra, i) => {
      const primeiraLetra = palavra.charAt(0).toUpperCase();

      if (i === 0 || i === palavras.length - 1) {
        iniciais.push(primeiraLetra);
      }
    });

    return iniciais;
  }

  return (
    <div>
      <AvatarDemo.Root className="flex justify-center items-center w-8 h-8 rounded-[100%]  border border-primary">
        <AvatarDemo.Image
          className="w-fll h-full rounded-[inherit] "
          src={user?.image}
        />

        <AvatarDemo.Fallback className="dark:text-white text-black font-semibold AvatarFallback">
          {avatar(user?.name)}
        </AvatarDemo.Fallback>
      </AvatarDemo.Root>
    </div>
  );
}
