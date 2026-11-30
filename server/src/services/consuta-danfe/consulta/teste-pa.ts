import axios, { AxiosRequestConfig } from "axios";
import https from "https";
import moment from "moment";
import { IProduto } from "../nfe-dados";

// Ignorar verificação SSL (apenas para desenvolvimento/testes)
const agent = new https.Agent({
  rejectUnauthorized: false,
});

export default class Consulta {
  private chaveNFe: string;

  constructor(qrCodeURL: URL) {
    // Extrair chave do parâmetro p
    let chave = qrCodeURL.searchParams.get("p") || "";

    // Limpar a chave - remover tudo que não for dígito
    this.chaveNFe = chave.replace(/\D/g, "");

    if (this.chaveNFe.length !== 44) {
      console.log(this.chaveNFe + " <- chave");
      throw new Error(
        `Chave NFC-e inválida. Deve ter 44 dígitos. Recebido: ${this.chaveNFe.length} dígitos`
      );
    }
  }

  /**
   * Retorna uma promise com os dados coletados
   */
  public async get(): Promise<any> {
    try {
      const data = await this.fetchData();
      return this.processJsonData(data);
    } catch (error: any) {
      console.error("Erro na consulta:", error.message);
      throw new Error(`Erro ao consultar NFC-e PA: ${error.message}`);
    }
  }

  /**
   * Buscar dados via API oficial da SEFAZ-PA
   */
  private async fetchData(): Promise<any> {
    // URL base da API conforme documentação
    const apiUrl = `https://app.sefa.pa.gov.br/consulta-nfce/api/consulta/${this.chaveNFe}`;

    console.log(`Consultando NFC-e PA: ${this.chaveNFe.substring(0, 10)}...`);

    const config: AxiosRequestConfig = {
      method: "get",
      url: apiUrl,
      httpsAgent: agent,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/json, text/plain, */*",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
        Referer: "https://app.sefa.pa.gov.br/consulta-nfce/",
        Origin: "https://app.sefa.pa.gov.br",
        Connection: "keep-alive",
        "Sec-Fetch-Dest": "empty",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Site": "same-origin",
      },
      timeout: 45000,
    };

    try {
      console.log(`Fazendo requisição para: ${apiUrl}`);
      const response = await axios(config);

      console.log(`Status da resposta: ${response.status}`);

      if (!response.data) {
        throw new Error("API retornou resposta vazia");
      }

      return response.data;
    } catch (error: any) {
      console.error("Erro na requisição API:");

      if (error.response) {
        // Erro com resposta do servidor
        console.error(`Status: ${error.response.status}`);
        console.error(`Data: ${JSON.stringify(error.response.data)}`);

        if (error.response.status === 404) {
          throw new Error("NFC-e não encontrada ou chave inválida");
        } else if (error.response.status === 403) {
          throw new Error("Acesso negado à API");
        } else if (error.response.status === 500) {
          throw new Error("Erro interno do servidor da SEFAZ");
        }
      } else if (error.request) {
        // Erro sem resposta
        console.error("Sem resposta do servidor");
        throw new Error("Não foi possível conectar ao servidor da SEFAZ-PA");
      }

      throw error;
    }
  }

  /**
   * Processar dados da API conforme documentação
   */
  private processJsonData(apiData: any): any {
    // Verificar se a API retornou erro
    if (apiData.error || apiData.mensagem?.includes("erro")) {
      throw new Error(apiData.mensagem || "Erro na resposta da API");
    }

    // Dados do consumidor (se disponível)
    const consumidor = apiData.consumidor || {};

    // Dados do emitente
    const emitente = apiData.emitente || {};
    const endereco = emitente.endereco || {};

    // Informações da nota
    const infoNota = apiData.informacoes_nota || {};

    // Produtos
    const produtos = apiData.produtos || [];

    // Formas de pagamento
    const formasPagamento = apiData.formas_pagamento || [];

    // Valores - usar valores normalizados se disponíveis
    const valores = {
      total: apiData.normalizado_valor_total || apiData.valor_total || 0,
      aPagar: apiData.normalizado_valor_a_pagar || apiData.valor_a_pagar || 0,
      desconto:
        apiData.normalizado_valor_desconto || apiData.valor_desconto || 0,
      tributos:
        apiData.normalizado_tributos_totais || apiData.tributos_totais || 0,
    };

    // Processar data e hora
    let dataEmissao = null;
    if (infoNota.data_emissao && infoNota.hora_emissao) {
      try {
        const dataStr = `${infoNota.data_emissao} ${infoNota.hora_emissao}`;
        dataEmissao = moment(dataStr, "DD/MM/YYYY HH:mm:ss").toDate();
      } catch (e) {
        console.warn(
          "Não foi possível parsear data de emissão:",
          infoNota.data_emissao,
          infoNota.hora_emissao
        );
      }
    }

    // Se não conseguiu com hora_emissao, tentar data_autorizacao
    if (
      !dataEmissao &&
      infoNota.data_autorizacao &&
      infoNota.hora_autorizacao
    ) {
      try {
        const dataStr = `${infoNota.data_autorizacao} ${infoNota.hora_autorizacao}`;
        dataEmissao = moment(dataStr, "DD/MM/YYYY HH:mm:ss").toDate();
      } catch (e) {
        console.warn("Não foi possível parsear data de autorização");
      }
    }

    // Mapear produtos
    const produtosMapeados: IProduto[] = produtos.map(
      (produto: any, index: number) => {
        // Usar valores normalizados quando disponíveis
        const quantidade =
          produto.normalizado_quantidade !== undefined
            ? produto.normalizado_quantidade
            : this.parseQuantidade(produto.quantidade) || 1;

        const valorUnitario =
          produto.normalizado_valor_unitario !== undefined
            ? produto.normalizado_valor_unitario
            : this.parseValor(produto.valor_unitario) || 0;

        const valorTotalProduto =
          produto.normalizado_valor_total_produto !== undefined
            ? produto.normalizado_valor_total_produto
            : this.parseValor(produto.valor_total_produto) ||
              quantidade * valorUnitario;

        return {
          descricao:
            produto.nome || produto.descricao || `Produto ${index + 1}`,
          quantidade: quantidade,
          unidade: produto.unidade || "UN",
          preco: valorUnitario,
          valor_total: valorTotalProduto,
          codigo: produto.codigo ? parseInt(produto.codigo) : null,
          NCM: null, // API não retorna NCM
          eanComercial: null, // API não retorna EAN
        };
      }
    );

    // Processar formas de pagamento
    const formasPagamentoProcessadas = formasPagamento.map(
      (pagamento: any) => ({
        forma: pagamento.forma_pagamento || "Não informado",
        valor:
          pagamento.normalizado_valor_pago !== undefined
            ? pagamento.normalizado_valor_pago
            : this.parseValor(pagamento.valor_pago),
      })
    );

    return {
      cabecalho: {
        modelo: "NFCe",
        numero: infoNota.numero || "",
        serie: infoNota.serie || "",
        dataEmissao: dataEmissao,
        total: this.parseValor(valores.total),
        dataEntradaSaida: null,
      },
      emitente: {
        nome: emitente.nome_razao_social || emitente.nome || "Não identificado",
        razaoSocial: emitente.nome_razao_social || null,
        cnpj: emitente.cnpj ? emitente.cnpj.replace(/\D/g, "") : "",
        rua: endereco.logradouro || endereco.rua || endereco.endereco || null,
        bairro: endereco.bairro || null,
        numero: endereco.numero || null,
        cidade:
          endereco.cidade || endereco.municipio || endereco.localidade || null,
        estado: "PA",
        cep: endereco.cep ? parseInt(endereco.cep.replace(/\D/g, "")) : null,
        ibge: endereco.codigo_ibge || endereco.ibge || null,
        telefone: emitente.telefone || null,
      },
      produtos: produtosMapeados,
      // Dados adicionais da API
      informacoes_adicionais: {
        consumidor: {
          cpf: consumidor.cpf ? consumidor.cpf.replace(/\D/g, "") : null,
          nome: consumidor.nome || null,
        },
        chave_acesso: infoNota.chave_acesso || this.chaveNFe,
        protocolo: infoNota.protocolo_autorizacao,
        ambiente: infoNota.ambiente,
        formas_pagamento: formasPagamentoProcessadas,
        mensagem: apiData.mensagem,
        quantidade_total_items:
          apiData.normalizado_quantidade_total_items ||
          apiData.quantidade_total_items ||
          produtosMapeados.length,
        tributos_totais: this.parseValor(valores.tributos),
        valor_a_pagar: this.parseValor(valores.aPagar),
        valor_desconto: this.parseValor(valores.desconto),
      },
    };
  }

  /**
   * Helper: Parse quantidade (trata vírgula como decimal)
   */
  private parseQuantidade(str: any): number {
    if (str === null || str === undefined) return 1;

    if (typeof str === "number") return str;

    const strVal = String(str).trim();
    if (!strVal) return 1;

    // Remove pontos de milhar, mantém apenas uma vírgula como decimal
    const clean = strVal.replace(/\./g, "").replace(",", ".");

    const result = parseFloat(clean);
    return isNaN(result) ? 1 : result;
  }

  /**
   * Helper: Parse valor monetário
   */
  private parseValor(str: any): number {
    if (str === null || str === undefined) return 0;

    if (typeof str === "number") return str;

    const strVal = String(str).trim();
    if (!strVal) return 0;

    // Remove R$, espaços e converte formato brasileiro
    const clean = strVal
      .replace(/R\$/gi, "")
      .replace(/[^\d,.-]/g, "")
      .replace(/\./g, "") // Remove pontos de milhar
      .replace(",", ".") // Converte vírgula decimal para ponto
      .trim();

    const result = parseFloat(clean);
    return isNaN(result) ? 0 : result;
  }
}
