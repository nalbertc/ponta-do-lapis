/* eslint-disable */
import "../styles/admin.css";
import "../styles/dashboard.css";

import axios from "axios";
import { useEffect, useState } from "react";
import { Button } from "../components/Button";
import { Heading } from "../components/Heading";
import { Input } from "../components/Input";
import { InputMoney } from "../components/InputMoney";
import { MainDash } from "../components/MainDash";
import { Option } from "../components/Option";
import { Page } from "../components/Page";
import { Select } from "../components/Select";
import { Sidebar } from "../components/Sidebar";
import { Text } from "../components/Text";
import { caulcular_poupanca } from "../services/simulation";

interface MedianaIPCA {
  "@odata.context": string,
  value: {
    Indicador: string,
    Data: string,
    Suavizada: string,
    Mediana: number,
    baseCalculo: number
  }[]
}

export function InvestimentSimulation() {
  const [valorInvestido, setValorInvestido] = useState(0);
  const [tempoInvestimentoMeses, setTempoInvestimentoMeses] = useState(0);
  const [tempoSelecionadado, setTempoSelecionadado] = useState<"meses" | "anos">("meses");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [inventimentoPoupanca, setInventimentoPoupanca] = useState<any>();
  const [poupanca, setPoupanca] = useState<{
    data: string,
    dataFim: string,
    valor: string
  }[]>([]);
  const [ipca, setIpca] = useState([]);
  const [taxaSelic, setTaxaSelic] = useState<
    {
      "data": string,
      "valor": string
    }[]>([]);
  const [cdi, setCdi] = useState<
    {
      "data": string,
      "valor": string
    }[]>([]);
  const [taxaReferencial, setTaxaReferencial] = useState<{
    data: string,
    dataFim: string,
    valor: string
  }[]>([]);
  const [medianaIpca, setMedianaIpca] = useState<MedianaIPCA>({
    "@odata.context": "",
    value: []
  });

  useEffect(() => {
    (async () => {
      try {
        const poupanca = await axios.get("https://api.bcb.gov.br/dados/serie/bcdata.sgs.195/dados/ultimos/1?formato=json")


        const ipca = await axios.get("https://api.bcb.gov.br/dados/serie/bcdata.sgs.195/dados/ultimos/1?formato=json")

        const taxaSelic = await axios.get("https://api.bcb.gov.br/dados/serie/bcdata.sgs.1178/dados/ultimos/1?formato=json")

        const cdi = await axios.get("https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json")

        const taxaReferencial = await axios.get("https://api.bcb.gov.br/dados/serie/bcdata.sgs.226/dados/ultimos/1?formato=json")

        const medianaIpca = await axios.get("https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoInflacao12Meses?$top=1&$format=json&$select=Indicador,Data,Suavizada,Mediana,baseCalculo&$filter=Indicador%20eq%20%27IPCA%27%20and%20baseCalculo%20eq%200%20and%20Suavizada%20eq%20%27S%27&$orderby=Data%20desc")

        setPoupanca(poupanca?.data)
        setIpca(ipca?.data)
        setTaxaSelic(taxaSelic?.data)
        setCdi(cdi?.data)
        setTaxaReferencial(taxaReferencial?.data)
        setMedianaIpca(medianaIpca?.data)
      } catch (error) {
        console.error(error);

      }
    })();
  }, []);

  async function handleSimalation() {

    if (tempoInvestimentoMeses === 0 || valorInvestido === 0) {
      return
    }

    const data = caulcular_poupanca({ valorInicial: valorInvestido, tempoEmMeses: tempoSelecionadado === "meses" ? tempoInvestimentoMeses : tempoInvestimentoMeses * 12, taxa: Number(poupanca[0]?.valor) })

    setInventimentoPoupanca(data)
  }


  return (
    <Page>
      <Sidebar selected={4} />
      <div className="max-w-full w-full overflow-hidden h-full relative">
        <MainDash>
          <div className=" w-full h-full flex flex-col gap-4 py-2 px-4">
            <article className=' rounded-lg w-full flex flex-col gap-6'>
              <Heading >Simulador de Investimentos</Heading>

              <div className='flex gap-6 w-full'>
                <div className='flex flex-col gap-1 w-full'>
                  <Text className='font-bold '>Investimento inicial</Text>

                  <InputMoney value={valorInvestido} onChange={event => {
                    setValorInvestido(Number(event.target.value))
                  }} />
                </div>
                <div className='flex flex-col gap-1 w-full'>
                  <Text className='font-bold '>Período de aplicação</Text>

                  <div className='flex gap-2'>

                    <Input type='number' value={tempoInvestimentoMeses} onChange={event => {
                      setTempoInvestimentoMeses(Number(event.target.value))
                    }} />

                    <Select onChange={(event) => {
                      setTempoSelecionadado(event.target.value as "meses" | "anos")
                    }} >
                      <Option value="meses">meses</Option>
                      <Option value="anos">anos</Option>
                    </Select>

                  </div>
                </div>
              </div>

              <div className='flex w-full gap-5 justify-between'>

                <div className='flex flex-col dark:bg-cardDark bg-cardLigth p-2 w-full'>
                  <Text >Taxa Selic (a.a.)</Text>
                  <Text>{taxaSelic[0]?.valor} %</Text>
                </div>

                <div className='flex flex-col dark:bg-cardDark bg-cardLigth p-2 w-full'>
                  <Text >CDI (a.a.)</Text>
                  <Text>{cdi[0]?.valor} %</Text>
                </div>

                <div className='flex flex-col dark:bg-cardDark bg-cardLigth p-2 w-full'>
                  <Text >IPCA (a.a.)</Text>
                  <Text>{medianaIpca?.value[0]?.Mediana} %</Text>
                </div>

                <div className='flex flex-col dark:bg-cardDark bg-cardLigth p-2 w-full'>
                  <Text >Taxa Referencial (a.m.)</Text>
                  <Text>{taxaReferencial[0]?.valor} %</Text>
                </div>
              </div>



              <Button typeButton="primary" onClick={handleSimalation}>Calcular</Button>
            </article>

            <Text>
              {JSON.stringify(inventimentoPoupanca)}
            </Text>

            <Text>
              <p>Poupança: {JSON.stringify(poupanca)}</p>
              <br />


              {/* <p>IPCA: {JSON.stringify(ipca)}</p> */}
              <p>Taxa selic: {JSON.stringify(taxaSelic)}</p>
              <br />


              <p>CDI: {JSON.stringify(cdi)}</p>
              <br />

              <p>Taxa referencial: {JSON.stringify(taxaReferencial)}</p>
              <br />
              <p>IPCA: {JSON.stringify(ipca)}</p>
              <br />

              <p className='break-all'>Mediana Ipca: {JSON.stringify(medianaIpca)}</p>


              {/* {medianaIpca?.value[0]?.Mediana} */}
              <br /></Text>






          </div>

        </MainDash>
      </div>


    </Page >
  )
}

/* eslint-enable */
