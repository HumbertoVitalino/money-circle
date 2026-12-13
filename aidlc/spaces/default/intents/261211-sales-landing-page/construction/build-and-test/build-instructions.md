# Instruções de build: página de apresentação e aviso de cookies

Esta entrega não acrescenta dependência, variável de ambiente nem migração. O build é o mesmo do projeto.

## Pré-requisitos

- Node na versão do `package.json` e o npm. O gerenciador de pacotes do projeto é o npm.
- Docker, para o Supabase local, que a integração, a ponta a ponta e as capturas usam.
- Supabase CLI: `npx supabase`.

## Instalação e ambiente

```bash
npm ci
npm run db:start      # sobe o Supabase local e gera o .env.local (scripts/local-env.mjs)
```

- O `.env.local` é gerado. Não copie segredos de homologação nem de produção para ele.
- Variáveis que esta entrega lê, todas já existentes:
  - `APP_ORIGIN`, para o `metadataBase`, o `sitemap.xml` e o canonical;
  - `PRIVACY_CONTACT_EMAIL`, para o link de "Ainda com dúvidas?". Quando ela está vazia, o link some;
  - `VERCEL_ENV`, que a própria Vercel define. Só com `production` o `robots.txt` libera a indexação; localmente ela fica indefinida e o `robots.txt` bloqueia tudo.

## Build

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # eslint . --max-warnings=0
npm run format:check  # prettier --check .
npm run build         # next build
```

## Como conferir o build

O `next build` termina sem erro e lista estas rotas novas:

- `○ /icon.svg` e `○ /opengraph-image`, estáticas;
- `ƒ /robots.txt` e `ƒ /sitemap.xml`, dinâmicas, porque leem o ambiente a cada pedido;
- `ƒ /`, que mostra a página ao visitante e manda quem tem sessão para `/painel`.

Depois de `npm run start`:

- `/` responde 200 sem sessão;
- `/robots.txt` traz `Disallow: /` (local);
- `/sitemap.xml` lista as cinco páginas públicas.

## Capturas da página

As capturas não fazem parte do build. Só geram de novo os PNG de `src/app/_landing/screens/`.

```bash
npm run shots:landing   # contra o app local (next build + start) e o Supabase local
```

O `next build` exige que os quatro PNG existam, porque eles são importados de forma estática. Não apague esses arquivos.

## Problemas comuns

- **`format:check` acusa `.ux-review/*.spec.ts`:** são arquivos seus, fora do git. O CI não os vê.
- **A integração para com erro de memória:** feche servidores `next dev` e `next start` que estejam abertos e rode `npm run test:coverage` sozinho. Se a interrupção pegou a reaplicação das migrações no meio, rode `npm run db:reset` antes.
- **O `next build` falha com módulo `.png` não encontrado:** faltam os PNG de `src/app/_landing/screens/`. Rode `npm run shots:landing` ou recupere os arquivos do git.
