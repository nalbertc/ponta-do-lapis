import { prisma } from "../src/database";
import { encriptPassword } from "../src/services/auth";

async function main() {
  const pass = await encriptPassword("1988652104nlc");

  await prisma.usuario.upsert({
    where: {
      email: "nalberthcastro1510@gmail.com",
    },
    create: {
      nome: "Nalberth Castro",
      email: "nalberthcastro1510@gmail.com",
      senha: pass,
      contas: {
        create: {
          nome: "Carteira",
          valor: 0,
          cor: "#8B4513",
          icone: "wallet",
          ehVisivel: true,
        },
      },
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "8804d42c-6f09-47ea-aabf-128e6aae1640",
    },
    create: {
      id: "8804d42c-6f09-47ea-aabf-128e6aae1640",
      nome: "Alimentação",
      tipo: "despesa",
      icone: "cake",
      cor: "#f00",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "4e0e3871-8a8c-40b9-adb6-e9e6a3ca3e6c",
    },
    create: {
      id: "4e0e3871-8a8c-40b9-adb6-e9e6a3ca3e6c",
      nome: "Moradia",
      icone: "home",
      tipo: "despesa",
      cor: "#5c8",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "12470513-b22e-4732-8900-13e01435e852",
    },
    create: {
      id: "12470513-b22e-4732-8900-13e01435e852",
      nome: "Saúde",
      icone: "stethoscope",
      tipo: "despesa",
      cor: "#f5f",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "f2988923-59f0-4cf2-ac29-99e9a20b99f5",
    },
    create: {
      id: "f2988923-59f0-4cf2-ac29-99e9a20b99f5",
      nome: "Lazer",
      icone: "film",
      tipo: "despesa",
      cor: "#890",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "b9d404c6-e16e-4ebf-82a9-83263ad5d8a2",
    },
    create: {
      id: "b9d404c6-e16e-4ebf-82a9-83263ad5d8a2",
      nome: "Transporte",
      icone: "bus",
      tipo: "despesa",
      cor: "#08e",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "ecb00cda-f1be-44ea-ba54-6b4db2d9f434",
    },
    create: {
      id: "ecb00cda-f1be-44ea-ba54-6b4db2d9f434",
      nome: "Supermercado",
      icone: "shopping-cart",
      tipo: "despesa",
      cor: "#5ef",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "5c3b4d89-6818-4397-88f2-29dd361379b6",
    },
    create: {
      id: "5c3b4d89-6818-4397-88f2-29dd361379b6",
      nome: "Salário",
      icone: "briefcase-business",
      tipo: "receita",
      cor: "#257",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "eab77160-9f05-40c9-b179-e1b242915137",
    },
    create: {
      id: "eab77160-9f05-40c9-b179-e1b242915137",
      nome: "Renda Extra",
      icone: "banknote",
      tipo: "receita",
      cor: "#654",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "ccc80133-c15f-47b9-8f33-d5494961da60",
    },
    create: {
      id: "ccc80133-c15f-47b9-8f33-d5494961da60",
      nome: "Despesas pessoais",
      icone: "wallet",
      tipo: "despesa",
      cor: "#684",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "8890fb60-d094-46fd-bce0-8d6df2a2d9ba",
    },
    create: {
      id: "8890fb60-d094-46fd-bce0-8d6df2a2d9ba",
      nome: "Celular/TV/Internet",
      icone: "smartphone",
      tipo: "despesa",
      cor: "#2984",
    },
    update: {},
  });

  await prisma.categoria.upsert({
    where: {
      id: "e6fef58d-e5ea-466e-8f53-7d09c31c694b",
    },
    create: {
      id: "e6fef58d-e5ea-466e-8f53-7d09c31c694b",
      nome: "Educação",
      icone: "graduation-cap",
      tipo: "despesa",
      cor: "#440ae6",
    },
    update: {},
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);

    await prisma.$disconnect();
    process.exit(1);
  });
