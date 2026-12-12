# Guia de execução local — Ponta do Lápis

> **Escopo:** este guia descreve como preparar e executar localmente os três componentes do projeto: frontend React/Vite, backend Node.js/Express e serviço analítico Python/FastAPI. Foi elaborado a partir da estrutura e dos arquivos de configuração existentes na branch `feat/relatorio-contrato-node`.
>
> **Importante:** os comandos abaixo são orientações de desenvolvimento local. A implantação em produção (Render, Vercel ou outro provedor) exige configurar as mesmas variáveis no painel do respectivo serviço e revisar segurança, CORS, banco e segredos.

## 1. Arquitetura local

O projeto é dividido em três aplicações independentes:

| Componente | Diretório | Tecnologia | Porta local sugerida |
|---|---|---|---:|
| Frontend | `web/` | React, TypeScript e Vite | 5173 |
| Backend | `server/` | Node.js, Express, Prisma | 3000 |
| Serviço analítico | `intelligence/` | Python 3.11, FastAPI, Uvicorn | 8000 |
| Banco de dados | externo/local | PostgreSQL | 5432 (padrão) |

O frontend consome a API Node por meio de `VITE_API_URL`. O backend utiliza Prisma para acessar PostgreSQL. O serviço Python também configura uma conexão PostgreSQL por meio de `DATABASE_URL`.

O endpoint analítico `POST /relatorio-analitico` permanece disponível diretamente no FastAPI e exige o cabeçalho `X-Internal-Token`. **No momento, ele está desconectado do fluxo normal da aplicação:** `GET /relatorios` atende somente ao relatório tradicional e não chama o serviço Python. O cliente HTTP Node e o contrato analítico permanecem no repositório, mas não são acionados por essa tela. A regressão linear também não deve ser considerada parte do carregamento do relatório tradicional; seus endpoints/serviços permanecem preservados para uso explícito e integração futura.

## 2. Pré-requisitos

Instale na máquina:

- Git.
- Node.js e npm.
- Python 3.11.
- PostgreSQL.
- Um terminal com suporte aos comandos abaixo.

O Dockerfile do serviço Python utiliza a imagem `python:3.11-slim`, portanto Python 3.11 é a referência confirmada para esse componente. O repositório consultado não define uma versão de Node por `.nvmrc` ou pelo campo `engines`; mantenha a mesma versão de Node entre as máquinas e registre essa decisão no projeto.

Confira as instalações:

```bash
git --version
node --version
npm --version
python3 --version
psql --version
```

## 3. Obter o projeto

Clone o repositório e entre na pasta:

```bash
git clone <URL_DO_REPOSITORIO>
cd ponta-do-lapis
```

Para trabalhar com a implementação atual do relatório, use a branch de desenvolvimento correspondente:

```bash
git switch feat/relatorio-contrato-node
git pull
```

Antes de começar a trabalhar, confira a branch e se há alterações locais:

```bash
git status
git branch --show-current
```

Não copie pastas `node_modules` ou `venv` de uma máquina para outra. Esses diretórios devem ser recriados localmente.

## 4. Configurar o PostgreSQL

Crie um banco local para desenvolvimento. Exemplo usando `createdb`:

```bash
createdb ponta_do_lapis
```

Se necessário, crie um usuário próprio para desenvolvimento e conceda acesso ao banco. Evite utilizar credenciais de produção.

A URL de conexão segue este formato:

```text
postgresql://USUARIO:SENHA@localhost:5432/ponta_do_lapis?schema=public
```

Substitua usuário, senha, host e nome do banco pelos valores da sua instalação. Se a senha tiver caracteres especiais, codifique-os corretamente para uso em uma URL.

> **Atenção:** `prisma db push` sincroniza o schema Prisma com o banco indicado. Antes de executá-lo em um banco que já contenha dados importantes, faça backup e confirme que a URL aponta para o ambiente correto.

## 5. Configurar as variáveis de ambiente

Cada aplicação possui seu próprio arquivo de ambiente. Os arquivos `.env` não devem ser enviados ao Git.

### 5.1 Backend Node

Dentro de `server/`, copie o modelo:

```bash
cd server
cp .env.example .env
```

Edite `server/.env`:

```dotenv
SERVER_HOST=localhost
SERVER_PORT=3000

DATABASE_URL="postgresql://USUARIO:SENHA@localhost:5432/ponta_do_lapis?schema=public"

API_SECRET=SUBSTITUA_POR_UM_SEGREDO_FORTE

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

MAIL_USER=
MAIL_PASS=

# Serviço analítico Python (server-to-server)
INTELLIGENCE_API_URL=http://localhost:8000
RELATORIO_API_TOKEN=USE_O_MESMO_TOKEN_CONFIGURADO_NO_PYTHON
```

- `SERVER_PORT`: porta em que o Express será iniciado.
- `SERVER_HOST`: atualmente é utilizado na mensagem de inicialização; o servidor chama `listen` com a porta configurada.
- `DATABASE_URL`: conexão usada pelo Prisma.
- `API_SECRET`: segredo usado pela aplicação para operações relacionadas a JWT.
- Credenciais Google e de e-mail devem ser preenchidas somente se os respectivos fluxos forem utilizados.

Gere um segredo forte para `API_SECRET`; não reutilize o exemplo nem compartilhe o valor entre ambientes sem necessidade.

### 5.2 Frontend

Dentro de `web/`, copie o modelo:

```bash
cd ../web
cp .env.example .env
```

O conteúdo local esperado para o backend na porta 3000 é:

```dotenv
VITE_API_URL=http://localhost:3000
```

Se o backend estiver em outra porta ou host, atualize essa URL. Variáveis com prefixo `VITE_` são incorporadas ao bundle do frontend; **não coloque segredos nelas**.

### 5.3 Serviço Python

Não há `.env.example` versionado no diretório `intelligence/`. Crie manualmente `intelligence/.env`:

```dotenv
DATABASE_URL=postgresql://USUARIO:SENHA@localhost:5432/ponta_do_lapis
RELATORIO_API_TOKEN=SUBSTITUA_POR_UM_TOKEN_INTERNO_FORTE
```

Use a mesma base PostgreSQL de desenvolvimento, se essa for a intenção, mas mantenha o arquivo e as credenciais protegidos. O serviço Python carrega o arquivo `.env` quando ele existe no diretório de trabalho. Por isso, execute os comandos Python a partir de `intelligence/`.

O token `RELATORIO_API_TOKEN` deve ter exatamente o mesmo valor em `server/.env` e `intelligence/.env`. Ele protege o endpoint `POST /relatorio-analitico`; o Node o envia no cabeçalho `X-Internal-Token`. Não coloque esse token no frontend. `INTELLIGENCE_API_URL` no Node deve apontar para a URL-base do FastAPI, por exemplo `http://localhost:8000`.

## 6. Instalar dependências e preparar o banco

Faça a instalação separadamente em cada diretório. Não há arquivos `package-lock.json` identificados nos diretórios Node consultados; por isso, a instalação com `npm install` pode resolver versões compatíveis diferentes em máquinas distintas. A inclusão e o versionamento de lockfiles é uma melhoria recomendada para tornar as instalações reproduzíveis.

### 6.1 Backend Node

```bash
cd server
npm install
npx prisma generate
```

Depois de confirmar que `DATABASE_URL` aponta para o banco local correto:

```bash
npx prisma db push
```

O comando acima aplica a estrutura definida em `server/prisma/schema.prisma` ao banco. Não execute em produção sem um procedimento de migração e backup adequado.

**Não execute automaticamente `npx prisma db seed` neste momento.** O arquivo de seed atual contém dados de usuário predefinidos e precisa ser revisado e saneado antes de ser usado em outras máquinas ou ambientes. O script `vercel-build` também chama o seed; revise esse comportamento antes de utilizar esse script em implantação.

### 6.2 Frontend

```bash
cd ../web
npm install
```

### 6.3 Serviço Python

```bash
cd ../intelligence
python3.11 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

No Windows PowerShell, a ativação do ambiente virtual é:

```powershell
.\venv\Scripts\Activate.ps1
```

Se o terminal informar que o ambiente virtual aponta para um interpretador inexistente (por exemplo, após copiar a pasta de outra máquina), remova e recrie o ambiente virtual localmente. Não copie o diretório `venv` entre sistemas.

## 7. Iniciar o sistema

Mantenha cada aplicação em um terminal separado. Inicie o PostgreSQL antes dos serviços.

### Terminal 1 — FastAPI

```bash
cd intelligence
source venv/bin/activate
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Verifique no navegador ou com curl:

```bash
curl http://127.0.0.1:8000/health
```

A rota de saúde deve retornar um JSON com status `healthy`.

Documentação interativa da API:

- Swagger: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc

### Terminal 2 — Express

```bash
cd server
npm run dev
```

Com `SERVER_PORT=3000`, a rota raiz pode ser verificada em:

```bash
curl http://localhost:3000/
```

Ela deve responder com `Hello World!`.

### Terminal 3 — Frontend

```bash
cd web
npm run dev
```

Abra o endereço exibido pelo Vite, normalmente http://localhost:5173.

## 8. Executar os testes e verificações

Execute os testes a partir do diretório de cada aplicação.

### Python

```bash
cd intelligence
source venv/bin/activate
python -m pytest -q
```

### Node

```bash
cd server
npm test
npx tsc --noEmit
```

### Serviços analíticos (execução explícita)

A tela tradicional de relatório não depende do FastAPI: acesse-a com o Express e o PostgreSQL em execução, mesmo que o serviço Python esteja parado. O `GET /relatorios` não deve disparar regressão linear nem a análise Python.

O endpoint `POST /relatorio-analitico` pode ser testado diretamente no FastAPI, com payload conforme o schema e o cabeçalho `X-Internal-Token`. Isso é um teste isolado do serviço, não uma validação de integração com o fluxo da interface. Não há, neste momento, acionamento analítico sob demanda conectado à tela.

### Frontend

```bash
cd web
npm run build
```

Registre a saída dos testes e a versão das ferramentas ao validar uma nova máquina. Não considere o projeto validado apenas porque os servidores iniciaram.

## 9. Ordem recomendada para iniciar em uma nova máquina

Use esta lista sempre que preparar outro computador:

1. [ ] Instalar Git, Node/npm, Python 3.11 e PostgreSQL.
2. [ ] Clonar o repositório e selecionar a branch correta.
3. [ ] Criar o banco PostgreSQL local.
4. [ ] Criar `server/.env`, `web/.env` e `intelligence/.env`.
5. [ ] Instalar dependências Node em `server/` e `web/`.
6. [ ] Criar o ambiente virtual e instalar dependências Python em `intelligence/`.
7. [ ] Executar `npx prisma generate` e, após conferir a URL, `npx prisma db push`.
8. [ ] Executar os testes de cada componente.
9. [ ] Iniciar PostgreSQL, FastAPI, Express e Vite em terminais separados.
10. [ ] Verificar as rotas de saúde e abrir o frontend.

## 10. Problemas comuns

### Ambiente virtual Python com caminho inválido

Sintoma: `bad interpreter`, caminho antigo para `python` ou `pip`.

Causa comum: a pasta `venv` foi copiada de outra máquina ou o Python de origem não existe no novo ambiente.

Solução: recrie o ambiente virtual dentro de `intelligence/` e reinstale `requirements.txt`.

### Erro de conexão com PostgreSQL

Confira:

- Se o serviço PostgreSQL está ativo.
- Se o banco existe.
- Se usuário e senha estão corretos.
- Se host e porta estão corretos.
- Se `DATABASE_URL` está configurada nos dois serviços.
- Se o arquivo `.env` está no diretório correto e o comando foi executado a partir dele.

### Prisma não encontra o banco ou o schema

Dentro de `server/`, confira `DATABASE_URL`, depois execute:

```bash
npx prisma generate
npx prisma db push
```

Não use `db push` contra um banco com dados importantes sem backup e revisão.

### Frontend não consegue acessar o backend

Confira se:

- O Express está em execução.
- `SERVER_PORT` corresponde à porta usada pelo backend.
- `web/.env` contém a URL correta em `VITE_API_URL`.
- O Vite foi reiniciado depois de alterar o arquivo `.env`.

### Endpoint analítico Python retorna erro de autenticação ou configuração

Para testar diretamente `POST /relatorio-analitico`, confira se `RELATORIO_API_TOKEN` está configurado em `intelligence/.env` e se o cabeçalho `X-Internal-Token` contém o mesmo valor. A ausência de configuração ou token inválido impede a execução.

A tela tradicional não deve retornar 502/503/504 por indisponibilidade do serviço Python, pois o `GET /relatorios` não o chama.

### Dependências diferentes entre máquinas

Os diretórios Node consultados não possuem lockfiles. Até que sejam adicionados e versionados, registre as versões de Node/npm e evite atualizar dependências sem necessidade. Para Python, instale usando o `requirements.txt` versionado.

## 11. Cuidados com segredos e dados

- Nunca versione arquivos `.env`, tokens, senhas ou URLs de banco com credenciais.
- Não utilize dados reais de usuários em máquinas compartilhadas ou ambientes de teste sem autorização e proteção apropriadas.
- Não exponha `RELATORIO_API_TOKEN` no frontend.
- Use banco separado para desenvolvimento e produção.
- Faça backup antes de alterações de schema.
- Revise e saneie o seed antes de executá-lo.
- Não exponha o serviço analítico publicamente sem autenticação, configuração adequada de CORS e controles de rede.

## 12. Limitações e pontos a consolidar no repositório

Este guia documenta o estado encontrado na branch consultada. Para melhorar a reprodutibilidade entre máquinas, recomenda-se como trabalho posterior:

1. Definir e documentar uma versão de Node (por exemplo, via `.nvmrc` ou `engines`).
2. Gerar e versionar lockfiles npm para `server/` e `web/`.
3. Criar um `intelligence/.env.example` sem valores secretos.
4. Revisar o seed e remover dados de acesso predefinidos.
5. Executar e registrar a validação ponta a ponta Node–Python em uma instalação local limpa.
6. Avaliar um ambiente Docker Compose para desenvolvimento, depois de definir e testar a configuração completa do PostgreSQL e dos três serviços.

**Este documento não afirma que uma instalação limpa ou a integração ponta a ponta foram executadas em outra máquina.** Os comandos foram organizados a partir dos scripts e configurações disponíveis; a primeira execução em uma máquina nova deve ser acompanhada pelas verificações e testes descritos acima.
