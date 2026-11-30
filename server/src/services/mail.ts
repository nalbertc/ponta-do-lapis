import dayjs from "dayjs";
import { transporter } from "../configs/nodemailer";

interface user {
  id: string;
  nome: string;
  email: string;
  senha: string;
  sexo: string | null;
  tokenRecuperacaoSenha: string | null;
  dataExpiracaoToken: Date | null;
  dataCriacao: Date;
  dataAtualizacao: Date;
}

export function dateFarmater(date: Date) {
  const formater = dayjs(date).locale("pt-br").format("DD/MM/YYYY HH:mm");
  return formater;
}

export default {
  async emailRecoveryPass(user: user) {
    const mailOptions = {
      from: "Açaí Bênção <acaibencaooficial@gmail.com>",
      to: user.email,
      subject: "Recuperação de senha",
      html: `
     <!DOCTYPE html>
<html>

<head>
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: Ubuntu, sans-serif;
      width: 100%;
      display: flex;
      justify-content: center;
      font-size: 18px;
    }

    .container {
      width: 100%;
      margin: 0 auto;
      text-align: center;
    }

    header,
    footer {
      width: 100%;
      text-align: center;
      padding: 20px 0;
    }

    header img,
    footer img {
      height: 40px;
    }

    main {
      width: 100%;
      padding: 24px 16px;
      box-sizing: border-box;
    }

    h3 {
      color: #111;
    }

    p {
      color: #111;
      line-height: 1.6;
    }

    a.button {
      display: inline-block;
      padding: 12px 24px;
      margin: 20px 0;
      color: white;
      text-decoration: none;
      border-radius: 8px;
      font-weight: bold;
      font-size: 16px;
      background-color: #45125F;
    }

    .social-icons {
      display: flex;
      justify-content: center;
      gap: 16px;
      margin: 16px 0;
    }

    .social-icons img {
      width: 20px;
      height: 20px;
      margin: 0 8px 0 0;
    }

    .contact {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 8px;
    }

    .contact a {
      display: flex;
      align-items: center;
      text-decoration: none;
      color: white;
    }

    .faceInsta {
      width: 32px;
      height: 32px;
      border-radius: px;
    }

    footer {
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px;
      gap: 24px;
      border-top: 1px #45125F solid;
    }

    .footer-left {
      width: 100%;
      text-align: end;
    }

    .footer-rigth {
      align-items: start;
      width: 100%;
      text-align: start;
    }

    .footer-left div {
      margin-top: 8px;

    }

    .footer-rigth div {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 8px;
    }

    .footer-left div a {
      margin: 0 0 0 8px;
    }

    .footer-rigth div a {
      display: flex;
      margin: 0 8px 0 0;
    }

    .footer-rigth div a img {
      margin: 0 8px 0 0;
    }
  </style>
</head>

<body>
  <div class="container">
    <main>
      <img src="https://i.ibb.co/zsVJbLG/conceito-abstrato-de-sistema-de-controle-de-acesso-335657-3180.webp"
        style="width: 200px;">
      <h3>Esqueceu sua senha?</h3>
      <p>Olá, ${user.nome}</p>
      <p>Recebemos uma solicitação para redefinir a senha associada à sua conta. Se você não solicitou essa alteração,
        ignore este e-mail.</p>
      <p>Se você solicitou a redefinição da senha, clique no botão abaixo para criar uma nova senha:</p>
      <a href="http://localhost:5173/resetpass/${user.email}/${user.tokenRecuperacaoSenha}" class="button">Criar nova Senha</a>
      <p>Por motivos de segurança, o link de recuperação expirará em 60 minutos.</p>
      <p>Se você tiver alguma dúvida ou precisar de assistência adicional, entre em contato conosco.</p>
      <p>Atenciosamente,<br><a href="http://localhost:5173" style="font-weight: 700; text-decoration: none;">Açaí
          Benção</a></p>
    </main>
    <footer>
      <div class="footer-left">
        <span style="font-weight: 700;">Siga-nos:</span>

        <div>
          <a href="https://www.instagram.com/acaibencao_oficial?igsh=MWFtdnk2aGI2ZXU2ZQ==" target="_blank">
            <img class="faceInsta" src="https://i.ibb.co/nkcDmgF/1583142.webp" alt="Instagram">
          </a>
          <a href="https://www.facebook.com/profile.php?id=61558760078806" target="_blank">
            <img class="faceInsta" src="https://i.ibb.co/pnsFCQn/facebook-224-498412.webp" alt="Facebook">
          </a>
        </div>
      </div>
      <div style="width: 24px;"></div>

      <div class="footer-rigth">
        <span style="font-weight: 700;">Contate-nos:</span>
        <div>
          <a href="https://api.whatsapp.com/send?phone=5591991999996" target="_blank">
            <img class="faceInsta" src="https://i.ibb.co/bdnb9kn/189795.webp" alt="WhatsApp">
          </a>
        </div>
      </div>
    </footer>
  </div>
</body>

</html>
      `,
    };

    return transporter.sendMail(mailOptions, (err, info) => {
      if (err) {
        console.error(err);
      }
    });
  },
};
