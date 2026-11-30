import axios from "axios";
import { Request, Response } from "express";
import https from "https";
import ConsultaNFE from "../services/consuta-danfe";

const httpsAgent = new https.Agent({ rejectUnauthorized: false });

export default {
  async recuperarInfoDanfe(req: Request, res: Response) {
    try {
      // paraná
      // const QRCodeURL =
      //   "http://www.fazenda.pr.gov.br/nfce/qrcode?p=41201079846275000109650110000985371113877398|2|1|1|2E703474FAE1A27B91E9AA4130D2534514A1422C";

      // rio grande do norte
      // const QRCodeURL =
      //   "http://nfce.set.rn.gov.br/consultarNFCe.aspx?p=24200816233389003251650130000188671000191710|2|1|1|6DDB7D66348E3378E1E97C774BA00770207EB504";

      // ceara
      // const QRCodeURL =
      //   "http://nfce.sefaz.ce.gov.br/pages/ShowNFCe.html?p=23200508874974000106650010000003651751286686|2|1|2|7F56AE16EFD96E35452F6DAD1F59F74BE730E182";

      // rio grande do sul
      // const QRCodeURL =
      // "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=43181012384687000438651020003078229003078222|2|1|20|179.63|446342616D41346459566D56364653522B5A47672B35334F376E343D|4|7521734A467A8901756BCD80BB3A4BF8AAFD56E5";

      // pará
      // const QRCodeURL =
      //   "https://appnfc.sefa.pa.gov.br/portal/view/consultas/nfce/nfceForm.seam?p=15231100776574180464653080000169991313752488|2|1|1|9f88b408a25f20d05a84f62d78da85b2ab861f26";

      // pará
      // const QRCodeURL =
      //   "appnfc.sefa.pa.gov.br/portal/view/consultas/nfce/nfceForm.seam?p=15240305473396000108650040004276709444419403|2|1|27|24.90|3632554e30547a2f5931614a477236396d2b7558524356634263303d|1|2AF5E36CC29861964D9D43BFF1E6C6DDD4059804";

      const QRCodeURL =
        "https://app.sefa.pa.gov.br/consulta-nfce/#/consulta?p=15181234567890123456789012345678901234567890";

      // amazonas
      // const QRCodeURL =
      //   "https://sistemas.sefaz.am.gov.br/nfceweb/consultarNFCe.jsp?p=13201103483863000155651040001328551106523742|2|1|0|cc70cd5ed40e06233a3ef0a364d82db208bc52db";

      var QueryNFE = new ConsultaNFE(QRCodeURL);

      const data = await QueryNFE.get();

      return res.status(200).json(data);
    } catch (error) {
      console.error(error);
      return res.status(500).json("Problema ao procura DANFE");
    }
  },

  async recuperaDanfe(req: Request, res: Response) {
    try {
      const qrcode =
        "https://appnfc.sefa.pa.gov.br/portal/view/consultas/nfce/nfceForm.seam?p=15231100776574180464653080000169991313752488|2|1|1|9f88b408a25f20d05a84f62d78da85b2ab861f26";

      if (!qrcode) {
        return res.status(400).json({ error: "QRCode necessário" });
      }

      const resultado = await testarQRCodeSimples(qrcode);

      return res.json({
        success: true,
        ...resultado,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  },
};

export async function testarQRCodeSimples(qrcode: string) {
  console.log("=== INICIANDO TESTE ===");
  console.log("QRCode:", qrcode);

  // Adicionar https:// se não tiver
  if (!qrcode.startsWith("http")) {
    qrcode = "https://" + qrcode;
  }

  // Parsear URL
  const url = new URL(qrcode);
  const parametroP = url.searchParams.get("p");

  if (!parametroP) {
    throw new Error("Parâmetro p não encontrado");
  }

  // Extrair chave (primeira parte antes do |)
  const chave = parametroP.split("|")[0];
  console.log("Chave extraída:", chave);

  // Testar API nova
  const apiUrl = `https://app.sefa.pa.gov.br/consulta-nfce/api/consulta/${chave}`;
  console.log("Consultando API:", apiUrl);

  try {
    const response = await axios.get(apiUrl, {
      httpsAgent,
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "application/json",
      },
    });

    console.log("Status:", response.status);
    console.log("Tipo de dados:", typeof response.data);

    // Retornar tudo para análise
    return {
      chave: chave,
      api_url: apiUrl,
      status: response.status,
      headers: response.headers,
      data: response.data,
    };
  } catch (error: any) {
    console.error("Erro:", error.message);

    return {
      chave: chave,
      api_url: apiUrl,
      error: error.message,
      response_status: error.response?.status,
      response_data: error.response?.data,
    };
  }
}
