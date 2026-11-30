import { useNavigate } from "react-router-dom";

import { LogIn, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import Logo from "../assets/logo.svg";
import { Button } from "../components/Button";
import { DarkMode } from "../components/DarkMode";
import { Text } from "../components/Text";

import MockupDark from "../assets/mockup-dark.png";
import Mockup from "../assets/mockup.png";
import { useGlobal } from "../contexts/GlobalContext";

export function Home() {
  const navigate = useNavigate()
  const { isDarkMode } = useGlobal();
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMenu(false);
      } else {
        setMenu(false);
      }
    };

    // Verifica o tamanho da tela ao montar o componente e ao redimensionar
    handleResize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <div className="relative h-screen">
      <header className="w-full h-16 bg-headerLight dark:bg-headerDark flex justify-center px-4 items-center relative">
        <div className="flex justify-between items-center gap-6 max-w-7xl w-full ">
          <div className="logo max-h-14 h-full gap-2">
            <img src={Logo} alt="logo" className="w-14" />
            <div className="md:block hidden">
              <Text size="lg" className=" md:block hidden">Ponta do Lápis</Text>
            </div>
          </div>

          <div className="md:flex items-center gap-4 hidden">

            <div>
              <Text className="dark:hover:text-primary hover:text-primary cursor-pointer">
                Sobre nós
              </Text>

            </div>
            <DarkMode />

            <div className="text-black dark:text-gray-200 flex " onClick={() => navigate("/login")}>
              <div className="font-semibold flex gap-1 items-center cursor-pointer hover:text-primary">
                <LogIn size={20} />
                Entrar
              </div>

            </div>
          </div>

          <div className="block md:hidden">
            {!menu ?
              <Menu className="text-black dark:text-gray-200 cursor-pointer" size={30} onClick={() => setMenu(true)} /> : <X className="text-black dark:text-gray-200 cursor-pointer" size={30} onClick={() => setMenu(false)} />
            }
          </div>



          {menu && <div className="absolute w-full bg-headerLight dark:bg-headerDark right-0 top-full md:hidden block transition-opacity ease-in-out">
            <div className="flex items-center flex-col">

              <div className="h-10 w-full flex px-4 items-center">
                <Text className="dark:hover:text-primary hover:text-primary cursor-pointer">
                  Sobre nós
                </Text>

              </div>
              <div className="h-10 w-full flex px-4 items-center">
                <DarkMode />
              </div>


              <div className="h-10 w-full px-4 items-center text-black dark:text-gray-200 flex " onClick={() => navigate("/login")}>
                <div className="font-semibold flex gap-1 items-center cursor-pointer hover:text-primary">
                  <LogIn size={20} />
                  Entrar
                </div>

              </div>
            </div>
          </div>}


        </div>
      </header>
      <main className="w-full flex flex-col items-center h-full flex-1">
        <div className="flex justify-center items-center flex-col max-w-6xl w-full px-4">

          <section className="w-full flex gap-4 flex-col md:flex-row items-center py-10">

            <div className="flex flex-col w-full md:items-start items-center gap-3">
              <span className=" text-black dark:text-gray-200 md:text-start text-center font-semibold md:text-3xl  sm:text-2xl text-xl transition">Transforme seus dados financeiros em decisões inteligentes</span>

              <Text className="md:text-start text-center sm:text-base text-sm">Visualize gastos, receitas e projeções com <i>Business Intelligence</i> aplicado às suas finanças pessoais.</Text>

              <div className="">
                <Button typeButton="secondary" onClick={() => navigate("/cadastro")}>
                  {/* <div className="text-nowrap">
                  </div> */}
                  Cadastre-se agora
                </Button>
              </div>

            </div>

            <div className="w-full">


              {!isDarkMode ?


                <img src={MockupDark} alt="" /> :
                <img src={Mockup} alt="" />

              }
            </div>

          </section>
        </div>
      </main>

      <footer className="w-full bg-headerLight dark:bg-headerDark flex justify-center pt-4 px-4 ">
        <div className="flex flex-col justify-between items-center max-w-7xl w-full gap-4">
          <div className="flex md:flex-row flex-col w-full">
            <div className="flex flex-col gap-2 md:w-52 w-full">

              <div className="max-h-14 h-full gap-2 flex items-center font-bold ">
                <img src={Logo} alt="logo" className="w-14" />
                <Text size="lg">Ponta do Lápis</Text>
              </div>
              <Text size="sm">O <b>Ponta do Lápis</b> é um sistema de gestão financeira pessoal com <i>Business Intelligence</i>, desenvolvido para oferecer praticidade, agilidade, segurança e apoio à tomada de decisões.</Text>
            </div>


            <div className="w-full">

            </div>

          </div>


          <div className="h-12 border-t dark:border-gray-700 border-gray-200 w-full mx-4 flex items-center justify-center ">
            <Text size="sm">
              © {String(new Date().getFullYear())} | Todos os direitos reservados
            </Text>

          </div>

        </div>


      </footer>
    </div>
  )
}