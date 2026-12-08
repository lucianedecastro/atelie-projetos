# Ateliê de Projetos

Sistema pessoal para controlar clientes, projetos, etapas, entregas, agenda, notas fiscais, recebimentos e horas trabalhadas. Funciona no computador e no celular (dá para instalar como ícone na tela inicial).

Tudo roda em planos **gratuitos**: Supabase (banco de dados e login) e Cloudflare Workers (hospedagem de arquivos estáticos). Nenhum cartão de crédito é necessário.

## O que tem

- **Painel**: prazos atrasados e dos próximos 14 dias, a semana, financeiro do mês, NFs a emitir, horas do mês e andamento dos projetos.
- **Agenda**: calendário do mês. Prazos de etapas, entregas, emissão de NF e recebimentos entram sozinhos; reuniões e lembretes você cria à mão.
- **Clientes**: dados, contatos e projetos de cada cliente. Use o tipo "Interno" para projetos seus.
- **Projeto**: etapas e entregas, financeiro (parcelas com NF e recebimento), horas, agenda, links de arquivos e notas.
- **Entregas**: quadro por status, de todos os projetos.
- **Financeiro**: recebido e previsto mês a mês, NFs a emitir, pagamentos atrasados, recebido por tipo de trabalho.
- **Importar NFs**: no Financeiro, escolha os PDFs das notas: modelo da Prefeitura de São Paulo ou modelo nacional (DANFSe, usado por Florianópolis e outras cidades). O app lê os arquivos no próprio navegador, mostra uma prévia e cria clientes, projetos e parcelas na conta de quem está logada. Notas canceladas e já importadas ficam de fora.
- **Horas**: lançamento rápido, cronômetro e valor por hora de cada projeto e de cada tipo de trabalho.
- **Portfólio**: tipos de entrega e as etapas que cada um sugere ao criar um projeto. Já vem com Pesquisa, Curadoria, Produção de conteúdo para publicações, Desenvolvimento de sites, Palestras e bate-papos, e Formação, cursos e oficinas.

## Como colocar no ar (uma vez só)

### 1. Banco de dados no Supabase (grátis)

1. Crie uma conta em [supabase.com](https://supabase.com) e clique em **New project** (plano Free). Guarde a senha do banco.
2. No menu do projeto, abra **SQL Editor**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. Abra **Project Settings › API** e copie a **Project URL** e a chave **anon public**.

> No plano grátis o Supabase pausa o projeto depois de cerca de uma semana sem nenhum acesso. Usando o app no dia a dia isso não acontece; se acontecer, é só entrar no painel do Supabase e clicar em **Restore**.

### 2. Hospedagem no Cloudflare (grátis)

1. Crie uma conta em [dash.cloudflare.com](https://dash.cloudflare.com).
2. Vá em **Compute › Workers & Pages › Create application › From Git repository › Connect GitHub** e escolha este repositório (`atelie-projetos`).
3. Configure:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy` (o arquivo `wrangler.jsonc` já diz o que publicar)
   - Em **Advanced settings › Build variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com os valores do passo 1.3 (a chave pode ser a *publishable* `sb_publishable_…` ou a *anon*).
4. Clique em **Deploy**. O endereço fica algo como `atelie-projetos.<sua-conta>.workers.dev`.

### 3. Criar sua conta e fechar a porta

1. Abra o endereço do app, clique em **Primeiro acesso? Criar conta** e cadastre seu e-mail e senha. Confirme pelo link que chega no e-mail.
2. Depois, no Supabase, vá em **Authentication › Sign In / Providers** e desligue **Allow new users to sign up**. Assim só você consegue entrar.
3. No Supabase, em **Authentication › URL Configuration**, coloque o endereço do app em **Site URL** (para o link de confirmação apontar para o lugar certo).

### 4. No celular

Abra o endereço no navegador e use **Adicionar à tela de início** (Safari: botão de compartilhar; Chrome: menu ⋮).

## Rodar no computador (para desenvolvimento)

```bash
cp .env.example .env.local   # preencha com a URL e a chave do Supabase
npm install
npm run dev
```

## Estrutura

- `supabase/schema.sql`: tabelas e regras de segurança (cada linha só é visível para a dona).
- `src/lib/`: acesso ao banco, tipos e cálculos (agenda, situação da parcela, valor por hora).
- `src/pages/`: uma tela por arquivo.
- `src/components/`: formulários e peças reaproveitadas.
