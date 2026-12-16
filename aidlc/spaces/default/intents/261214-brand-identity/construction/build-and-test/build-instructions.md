# Instruções de build: identidade visual Aconchego

Esta intenção muda só a camada visual: tokens, fontes, marca, apresentação, telas, emails e o kit. Ela não traz migração, tabela, variável de ambiente nem origem nova na política de segurança de conteúdo. As fontes Shantell Sans e Atkinson Hyperlegible Next vêm do `next/font/google`, que as baixa na hora do build e as serve pelo próprio site; as licenças OFL ficam em `docs/marca/fontes/`. A única mudança de pacote é a saída do `lucide-react` do `package.json`, na U4.

O `next build` precisa de acesso à internet para baixar as fontes.

Fora do código, mudam os modelos de email do Auth em `supabase/templates/` (`confirmation.html` e `recovery.html`), que vão para cada ambiente pelo `scripts/apply-auth-config.mjs` (ver `docs/operacao/ambientes.md`).

## Pré-requisitos

- Node na versão do `package.json` e o npm. O gerenciador de pacotes do projeto é o npm.
- Docker, para o Supabase local, que a integração, a ponta a ponta e as capturas usam.
- Supabase CLI: `npx supabase`.
- Para o Lighthouse: `npx --yes @lhci/cli@0.16.1`. Nunca `npx lhci`, que é outro pacote do npm.

## Instalação e ambiente

```bash
npm ci
npm run db:start      # sobe o Supabase local e gera o .env.local (scripts/local-env.mjs)
```

O `.env.local` é gerado. Não copie segredos de homologação nem de produção para ele. Esta intenção não pede `npm run db:reset`, porque não há migração nova.

## Build

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # eslint . --max-warnings=0
npm run format:check  # prettier --check .
npm run build         # next build
node scripts/check-font-budget.mjs   # fontes pré-carregadas: até 120 KB (NFR3)
```

## Como conferir o build

- O `next build` termina sem erro. O aviso de que falta a fonte de reserva da Atkinson Hyperlegible Next é conhecido e não quebra nada: o `next/font` usa a fonte do sistema como reserva.
- `node scripts/check-font-budget.mjs` passa e mostra o total das fontes pré-carregadas abaixo de 120 KB.
- Depois de `npm run start`:
  - `/` mostra a apresentação nova, com o botão de tema no topo;
  - `/entrar` mostra o rosto da gatinha, o nome e a frase da marca;
  - um endereço que não existe mostra a página de "não encontrado" com a gatinha;
  - `/icon.svg` e `/opengraph-image` respondem com o símbolo novo.

## Problemas comuns

- **`format:check` acusa `.ux-review/*`:** são arquivos seus, fora do git. O CI não os vê.
- **`e2e/admin/admin.spec.ts` recebe 500 em `/admin`:** o banco local acumulou muitos dados de execuções antigas e `app.admin_overview()` passa perto do limite de 5 s. Rode o arquivo de novo; se repetir, `npm run db:reset` limpa o banco local (apaga também os dados de demonstração que você tiver criado nele).
- **A integração para com erro de memória:** feche servidores `next dev` e `next start` abertos e rode `npm run test:coverage` sozinho.
- **As capturas da apresentação saem diferentes:** `npm run shots:landing` precisa do Supabase local de pé e do build atual; as imagens vão para `src/app/_landing/screens/`.
