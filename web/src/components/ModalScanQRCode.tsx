import { toZonedTime } from "date-fns-tz";
import * as Dialog from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Flashlight, FlashlightOff, X } from "lucide-react";
import { ReactNode, useState } from "react";
import QrBarcodeScanner from "react-qr-barcode-scanner";
import { api } from "../services/api";

interface ModalProps {
  trigger: ReactNode
  setValor: React.Dispatch<React.SetStateAction<number>>
  setDescricao: React.Dispatch<React.SetStateAction<string>>
  setDataLancamento: React.Dispatch<React.SetStateAction<string>>

}

export function ModalScanQRCode({ trigger, setValor, setDescricao, setDataLancamento }: ModalProps) {
  const [open, setOpen] = useState(false);
  const [, setResult] = useState<IDanfe>({} as IDanfe);
  const [, setData] = useState<string | null>(null);

  const [flashOn,] = useState(false);

  function toDatetimeLocal(value: string) {
    const date = toZonedTime(new Date(value), "America/Sao_Paulo");

    const pad = (n: number) => n.toString().padStart(2, "0");

    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  async function handleConsultaDanfe() {
    try {
      const { data } = await api.get("/danfe")

      setResult(data)

      console.log(data)

      if (data) {

        setValor(data.cabecalho.total)
        setDescricao(data.emitente.nome)
        setDataLancamento(toDatetimeLocal(data.cabecalho.dataEmissao))
      }

    } catch (error) {
      console.error(error)
      alert("Erro ao consultar nota fiscal")
      setOpen(false)
    }
  }

  return (
    <Dialog.Root open={open}>
      <Dialog.Trigger type="button" onClick={() => setOpen(true)}>
        {trigger}
      </Dialog.Trigger>

      <Dialog.Portal >
        <Dialog.Overlay className="bg-black/80 fixed top-0 left-0 w-full h-full flex items-center justify-center z-[100]" />

        <div className="fixed flex items-center justify-center w-screen top-0 left-0 h-screen z-[100] p-4">
          <Dialog.Content className="relative modal max-w-2xl w-full max-h-screen focus:shadow focus:outline-0 items-center justify-center overflow-hidden">
            <div className="flex flex-col items-center relative">
              <VisuallyHidden>
                <Dialog.Title>Scanner de QR Code</Dialog.Title>
              </VisuallyHidden>

              <VisuallyHidden>
                <Dialog.Description>Scanner de QR Code</Dialog.Description>
              </VisuallyHidden>
              {/* <QrReader
                constraints={{
                  facingMode: "environment"
                }}
                className="h-full w-full"
                onResult={(res, err) => {
                  if (!!res) {
                    setResult(res.getText());
                  }
                }}
                containerStyle={{
                  width: "100%",
                  height: "100%"
                }}
                videoStyle={{ width: "100%", height: "100%" }}
              /> */}
              <QrBarcodeScanner

                onUpdate={(_err, result) => {
                  if (result) {
                    console.log(result)
                    setData(result.getText());
                    setOpen(false); // desativa depois de ler
                    handleConsultaDanfe()
                  }
                }}
                facingMode="environment"
              />
              <div className="absolute bottom-4 flex gap-20">
                <div className="bg-white h-12 w-12 rounded-full flex items-center justify-center cursor-pointer" onClick={() => {

                  setOpen(false)

                }}>
                  <X size={32} />
                </div>


                <div className="bg-white h-12 w-12 rounded-full flex items-center justify-center cursor-pointer" onClick={() => {



                }}>
                  {flashOn ? <FlashlightOff size={32} /> : <Flashlight size={32} />}
                </div>

              </div>
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal >
    </Dialog.Root >
  );
}


interface IDanfe {
  cabecalho: {
    dataEmissao: string,
    numero: string,
    serie: string | null,
    total: number,
    dataEntradaSaida: Date | null,
    modelo: string | null
  },
  emitente: {
    "nome": string,
    "razaoSocial": string,
    "cnpj": string,
    "rua": string | null,
    "bairro": string | null,
    "cidade": string | null,
    "estado": string | null,
    "numero": string | null,
    "telefone": string | null,
    "cep": string | null,
    "ibge": string | null
  },
  "produtos": {
    "descricao": string,
    "quantidade": number,
    "unidade": string,
    "preco": number,
    "codigo": number,
    "NCM": string | null,
    "eanComercial": string | null
  }[]
}