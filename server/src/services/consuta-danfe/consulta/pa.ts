import axios, { AxiosRequestConfig } from "axios";
import * as cheerio from "cheerio";
import https from "https";
import moment from "moment";
import { ICabecalho, IEmitente, IProduto } from "../nfe-dados";

const agent = new https.Agent({ rejectUnauthorized: false });

export default class Consulta {
  private axiosConfig: AxiosRequestConfig = {
    method: "get",
    responseType: "document",
    httpsAgent: agent,
    params: {},
    timeout: 1000 * 60,
    url: "https://appnfc.sefa.pa.gov.br/portal/view/consultas/nfce/nfceForm.seam",
  };
  private html!: CheerioStatic;

  constructor(qrCodeURL: URL) {
    const chaveNFe: string = qrCodeURL.searchParams.get("p") || "";

    if (chaveNFe === "")
      throw new Error("Não foi possível detectar a chave do parâmetro");

    this.axiosConfig.params.p = chaveNFe;
    this.axiosConfig.params.HML = false;
  }

  /**
   * Retorna uma promise com os dados coletados
   */
  public async get(): Promise<any> {
    return this.fetchData()
      .then(cheerio.load)
      .then((html: CheerioStatic): any => {
        this.html = html;

        return {
          cabecalho: this.getCabecalho(),
          emitente: this.getEmitente(),
          produtos: this.getProdutos(),
        };
      });
  }

  /**
   * Dados do Cabeçalho
   */
  private getCabecalho(): ICabecalho {
    const $ = this.html;
    const format = "DD/MM/YYYY HH:mm:ss";

    const information: string = $(".NFCCabecalho_SubTitulo").eq(3).html() || "";
    let valorTotal: string = "";

    // Dividir as informações formatadas em partes
    const regex =
      /Número:\s*(\d+)\s*Série:\s*(\d+)\s*Data de Emissão:\s*(\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2})/;

    const matches = information.match(regex);

    $(".NFCDetalhe_Item_Left").each((_index, element) => {
      const texto = $(element).text().trim();
      if (texto === "Valor Total R$") {
        valorTotal = $(element).next(".NFCDetalhe_Item_Right").text().trim();
      }
    });

    if (matches && matches.length === 4) {
      const numero = matches[1];
      const serie = matches[2];
      const dataEmissaoString = matches[3];

      // Formata a data utilizando moment.js
      const dataEmissao = moment(dataEmissaoString, format).toDate();

      console.log(valorTotal);
      return {
        modelo: valorTotal,
        numero,
        serie,
        dataEmissao,
        total: parseFloat(valorTotal.replace(",", ".")),
        dataEntradaSaida: null,
      };
    } else {
      throw new Error("Não foi possível encontrar as informações desejadas.");
    }
  }

  /**
   *  Recupera Informação como
   *  Total de itens comprados, valor a pagar,
   *  valor pago, se foi a dinheiro ou cartão
   *  e retorna um array de dados
   */
  private getInfo(): any {
    const $ = this.html;

    const totalNota: string[] =
      $("#totalNota").text().trim()?.split("\n\n\n") || [];

    const aux: string[] = [];

    totalNota.forEach((element) => {
      element
        .trim()
        .toLowerCase()
        .split(":")
        .filter((e) => {
          let str = "";
          if (
            !(e.includes("forma de pagamento") || e.includes("valor pago r$"))
          ) {
            str = e;
          }
          if (
            e.includes("cartão de crédito") ||
            e.includes("dinheiro") ||
            e.includes("troco")
          ) {
            str = e
              .replace("cartão de crédito", "cartão de crédito:")
              .replace("troco", "troco:")
              .replace("dinheiro", "dinheiro:");
          }
          if (str !== "") {
            str.split(":").forEach((e2) => {
              const newAux = e2
                .trim()
                .replace(/[ ]/g, "_")
                .replace(/[/\n /\t]/g, "")
                .replace(".", "")
                .replace("_r$", "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(",", "");

              aux.push(newAux);
            });
          }
        });
    });

    // FORMAT
    const data: any = [];
    for (let a = 0; a < aux.length; a += 2) {
      data[aux[a]] = aux[a].includes("qtd")
        ? parseInt(aux[a + 1], 10)
        : parseInt(aux[a + 1], 10) / 100;
    }

    // NUMERO E SERIE
    const info = $("#infos").text();
    const startNumero = info.indexOf("Número:");
    const startSerie = info.indexOf("Série:");
    const startEmissao = info.indexOf("Emissão:");

    // ADD NUMERO E SERIE AO ARRAY DE DADOS
    data.numero = info
      .substring(startNumero, startSerie)
      .trim()
      .replace(/\D/g, "");
    data.serie = info
      .substring(startSerie, startEmissao)
      .trim()
      .replace(/\D/g, "");

    // DATA EMISSAO
    const infoData = $("#infos").find("li").not("strong").text();
    const start = infoData.indexOf("Emissão:") + "Emissão:".length;
    const end = infoData.substring(start).indexOf("-");
    const dataStr = infoData.substring(start, start + end).trim();

    // ADD DATA NO ARRAY DE DADOS
    data.data_emissao = dataStr;

    // CHAVE
    const chave: string = $(".chave").text();
    data.chave = chave;

    return data;
  }

  /**
   * Dados do Emitente
   */
  private getEmitente(): IEmitente {
    const $ = this.html;

    //  Extraí os dados
    const nome: string = $(".NFCCabecalho_SubTitulo1").html() || "";
    const cnpj: string = $(".NFCCabecalho_SubTitulo1").eq(2).html() || "";
    const endereco: string = $(".NFCCabecalho_SubTitulo1").eq(4).html() || "";

    const enderecoFormatado = endereco.replace(/\n|\t|\s{2,}/g, " ");

    const partesEndereco = enderecoFormatado
      .split(",")
      .map((parte) => parte.trim());

    return {
      nome,
      cnpj: cnpj.toString().replace(/[/\n /\t /\D]/g, ""),
      estado: "PA",
      rua: partesEndereco[0],
      numero: partesEndereco[1],
      bairro: partesEndereco[3],
      cidade: partesEndereco[4],
      cep: null,
      ibge: null,
      razaoSocial: null,
      telefone: null,
    };
  }

  /**
   * Dados dos Produtos
   */
  private getProdutos(): IProduto[] {
    const $ = this.html;
    const index = this.getInfo().qtd_total_de_itens;
    const lista = [];
    const MIL = 1000;

    for (let a = 1; a <= index; a++) {
      const descricao: string = $(".txtTit", `#item_${a}`).html()?.trim() || "";
      let quantidadeStr: string = $(".Rqtd", `#item_${a}`)
        .text()
        .trim()
        .replace(/\D/g, "");
      const unidade: string = $(".RUN", `#item_${a}`)
        .text()
        .split(":")[1]
        .trim();
      const precoStr = $(".RvlUnit", `#item_${a}`)
        .text()
        .trim()
        .replace(/\t/g, "")
        .replace(/\n/g, "")
        .replace(" ", "")
        .replace("Vl.Unit.:", "");
      const valorStr: string =
        $(".valor", `#item_${a}`)
          .html()
          ?.trim()
          .replace(/\t/g, "")
          .replace(/\n/g, "")
          .replace(" ", "") || "";

      // conversao
      quantidadeStr = unidade.includes("UN")
        ? quantidadeStr
        : quantidadeStr.concat("0".repeat(4 - quantidadeStr.length));

      const preco: number = Number(precoStr.replace(",", "."));
      const valorTotal: number | null =
        Number(valorStr.replace(",", ".")) || null;
      const quantidade: number = unidade.includes("UN")
        ? Number(quantidadeStr)
        : Number(quantidadeStr) / MIL;

      lista.push({
        descricao,
        quantidade,
        unidade,
        preco,
        valor_total: valorTotal,
      });
    }

    return lista;
  }

  /**
   * Consulta no NFE
   */
  private fetchData(): any {
    return axios(this.axiosConfig)
      .then((res) => {
        return res.data;
      })
      .catch((err) => {
        console.error(err);

        throw new Error("Não foi possível efetuar o download da NFE");
      });
  }
}
