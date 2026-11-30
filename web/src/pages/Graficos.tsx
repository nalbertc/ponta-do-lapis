import "../styles/admin.css";
import "../styles/dashboard.css";


import { MainDash } from "../components/MainDash";


export function Graficos() {
  return (
    <div className="h-screen flex items-center justify-center relative">
      <div className="AppGlass">

        <MainDash>
          <div className=" flex w-full gap-4 flex-col md:flex-row">


            Bem vindo ao Ponta do Lápis
          </div>

        </MainDash>

      </div >
    </div >
  )
}