# Resumo do código: U5, emails, kit e guia da marca

Fontes: `code-generation-plan.md` (passos 1 a 13, todos feitos), `unit-test-instructions.md`, `inception/units-generation/unit-of-work.md` (U5), `inception/requirements-analysis/requirements.md` (FR10.1, FR10.2, FR11.1, FR12.1, FR12.2, FR13.1, FR13.2, NFR1, NFR5, NFR6), `inception/refined-mockups/` (`design-system-mapping.md`, "Ativos fora dos componentes"; `mockups.md`, G10; `mockups-aconchego.html`, seção "Email e kit para redes"; `interaction-spec.md`) e os resumos da U1 a U3.

A unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna, variável de ambiente nova, dependência nova nem origem nova na política de segurança. O logotipo dos emails vem do próprio site.

## O que foi construído

| Parte | Arquivos |
|---|---|
| Logotipo dos emails (FR10.1, NFR5) | `src/app/email/logo.png/route.tsx` (novo): `GET` estático, gerado no build com o `ImageResponse` do `next/og`. Desenha o rosto de `mascotSvg("face")` e "orçabeto" na Shantell, em `ink-900`, sobre `paper-0` opaco, em 360 × 96 px (mostrado com 180 × 48). Responde `image/png` com `Cache-Control: public, max-age=2592000, no-transform` (30 dias). O `matcher` do `proxy` já ignora `.png` |
| Convite (FR10.1, FR10.2, FR13.1) | `src/organizers/infrastructure/invitation-mailer.ts`: `buildInvitationMessage` num desenho para clientes de email, com tabela simples, estilos em linha, fundo areia, card papel e botão damasco em pílula com texto escuro, nas cores de `BRAND_COLORS` e na fonte do sistema. O logotipo vem de `<origem do link>/email/logo.png`, com `alt="Orçabeto"` e 180 × 48; sem origem no link, o nome vai em texto (`emailLogoAddress`, nova). Textos do mockup: "Você recebeu um convite", "<pessoa> chamou você para organizar as contas de <organizador> junto no Orçabeto.", "Aceitar convite" e "Se você não esperava este email, pode ignorar. O convite vale por 7 dias.", no HTML e no texto puro. O `<title>` é o assunto, escapado. O assunto, o remetente, a escapada dos nomes e o envio não mudaram |
| Modelos do Auth (FR10.1, FR10.2, FR13.1, FR13.2) | `supabase/templates/confirmation.html` e `recovery.html`: o mesmo desenho, com o logotipo em `{{ .SiteURL }}/email/logo.png`. Confirmação: "Falta só confirmar seu email", "Confirmar email" e "Se você não criou uma conta no Orçabeto, pode ignorar este email.". Troca de senha: "Vamos criar uma nova senha", com as instruções do "Continuar", da validade de 1 hora e do uso único, "Criar nova senha" e "Se você não pediu uma nova senha, pode ignorar este email: sua senha continua a mesma.". Os dois links não mudaram um caractere |
| Kit (FR11.1) | `scripts/brand-kit.mjs` (novo), rodado com `node scripts/brand-kit.mjs`: gera `docs/marca/kit/avatar.png` (1080 × 1080, rosto sobre damasco), `docs/marca/kit/capa.png` (1500 × 500, creme, assinatura, "Seu dinheiro em ordem. Sozinho ou junto." e a gatinha deitadinha) e as seis poses em `docs/marca/kit/poses/<pose>.svg`, tudo do mesmo desenho. O `ImageResponse` do `next/og` rodou fora do Next, então o `sharp` não foi preciso |
| Guia da marca (FR12.1, FR13.1) | `docs/marca/README.md` (novo): conceito e posicionamento, tom de voz (fazer e não fazer), paleta (as 21 primitivas) e tokens semânticos dos dois temas, tipografia e licenças, a gatinha e as poses (com a regra de nunca escrever o nome dela, sem escrevê-lo), ícones, movimento, emails e kit, com as imagens de `kit/`. A imagem de compartilhamento é a da U1 (`opengraph-image.tsx`), e o guia só aponta para ela |
| Pasta antiga (FR12.2) | `design-system/Orçabeto/` (23 arquivos) retirada; fica só `design-system/README.md`, que marca a pasta como obsoleta e aponta para `docs/marca/`. As linhas que ignoram a pasta no Prettier, no ESLint e no TypeScript ficaram como estavam |

A lista completa está em `source-manifest.json`: 19 arquivos criados (6 deles SVG e 2 PNG gerados), 4 alterados e 23 apagados.

## Testes

| Comando | Resultado |
|---|---|
| `npx vitest run --project unit src/organizers/infrastructure/invitation-mailer.test.ts src/ui-kit/brand src/ui-kit/tokens.test.ts` | **7 arquivos, 152 testes, todos verdes** (linha de base antes da unidade: 4 arquivos, 117 testes) |
| `node --test scripts/apply-auth-config.test.mjs scripts/check-auth-config.test.mjs` | **25 testes, todos verdes**, sem mudança nos testes |
| `npx playwright test e2e/u5-emails` | **2 testes, os 2 verdes**, com o Supabase local de pé |
| `npx vitest run --project unit` (projeto de unidade inteiro) | **237 arquivos, 2607 testes, todos verdes** |

Testes novos ou atualizados:
- **`invitation-mailer.test.ts`** (12, eram 7): as cores de `BRAND_COLORS` com o fundo areia e o card papel; sem `<style>`, `<link>`, `@import`, `@font-face` nem `url(`, e todo `h1`, `p`, `a` e `td` com estilo próprio; o logotipo da mesma origem do link, com `alt` e tamanho; o nome em texto quando o link não tem origem; os textos novos no HTML e no texto puro com o assunto de hoje; "Alguém" para o nome vazio; os nomes escapados no corpo e no `<title>`. As asserções que ainda valiam ficaram; a do fundo creme passou para areia, que é o desenho novo.
- **`src/ui-kit/brand/email-templates.test.ts`** (14, novo): para cada modelo, o link de hoje caractere por caractere, o logotipo em `{{ .SiteURL }}/email/logo.png` com `alt`, só cores da paleta e todas em estilo em linha, nenhuma fonte de fora e `lang="pt-BR"`, o botão e o "pode ignorar este email", e o assunto de `supabase/config.jsonc` e de `apply-auth-config.mjs`; na troca de senha, o "Continuar", 1 hora e o uso único; e os três emails com a mesma paleta.
- **`src/ui-kit/brand/brand-kit.test.ts`** (6, novo): avatar e capa existem e são PNG do tamanho certo (lido do cabeçalho); cada SVG de pose é igual ao desenho de hoje, com uma pose para cada pose da `BrandMascot` e nenhuma a mais; e a prova de que a conferência acha a pose que falta, a que mudou e o arquivo a mais.
- **`src/ui-kit/brand/brand-guide.test.ts`** (10, novo): a paleta do guia igual a `BRAND_COLORS` (e a prova com uma cor que desviou), as seções da FR12.1, a regra do nome sem o nome, as seis poses e os 28 ícones, a duração de cada movimento igual à do token em `tokens.css`, todo arquivo citado existe (e a prova com um que não existe), e `design-system/` só com o aviso, sem nada da identidade anterior.
- **`src/app/email/logo.png/route.test.ts`** (2, novo, fora do plano): o `GET` desenha um PNG de 360 × 96, estático e com cache longo sem `immutable`.
- **`e2e/u5-emails/email-logo.spec.ts`** (2, novo): sem sessão, `/email/logo.png` responde 200, `image/png`, com cache, e o cabeçalho do PNG diz 360 × 96; o mesmo num contexto limpo, sem cookie nenhum.
- `scripts/apply-auth-config.test.mjs`, `src/ui-kit/tokens.test.ts` (cores antigas fora dos modelos) e `brand-rules.test.ts` (nome da gatinha e cor fixa, agora também sobre `docs/marca/README.md`, `docs/marca/kit/` e `src/app/email/`) passaram sem mudança.

## Conferência final

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | sem erro |
| `npx eslint . --max-warnings=0` | sem erro nem aviso |
| `npx prettier --check .` | todos os arquivos no estilo |
| `npm run build` | build concluído, com o mesmo aviso de fonte da U1; `/email/logo.png` saiu estático |
| `node scripts/check-font-budget.mjs` | 110,7 KB de 120,0 KB |
| `graphify update .` | grafo atualizado |

## Como aplicar os modelos do Auth em cada ambiente

O convite é publicado com o app. Os dois modelos do Auth só chegam a um ambiente quando você roda `scripts/apply-auth-config.mjs`, que precisa do seu token da Supabase (ele não fica no repositório). Rode da raiz do repositório, no Git Bash, **depois** que a publicação com a rota `/email/logo.png` estiver no ar no ambiente, senão o logotipo aparece quebrado nos emails:

Homologação, depois do merge do PR #21 em `develop` e da entrega verde:

```bash
SUPABASE_ACCESS_TOKEN='<seu token>' SUPABASE_PROJECT_REF='<ref do projeto de homologação>' APP_ORIGIN='https://orcabeto-homologacao.vercel.app' node scripts/apply-auth-config.mjs
```

Produção, na liberação (`docs/operacao/liberacao.md`), com o `APP_ORIGIN` de produção da vez (hoje `https://orcabeto.vercel.app`, depois o domínio):

```bash
SUPABASE_ACCESS_TOKEN='<seu token>' SUPABASE_PROJECT_REF='<ref do projeto de produção>' APP_ORIGIN='https://orcabeto.vercel.app' node scripts/apply-auth-config.mjs
```

- O script só envia os modelos quando o projeto já tem SMTP próprio (exigência do plano gratuito da Supabase). Sem SMTP, ele avisa "Pendente: modelos de email"; nesse caso, acrescente as variáveis `AUTH_SMTP_*` descritas em `docs/operacao/ambientes.md`, seção 2.
- O script aplica de novo toda a configuração do Auth do ambiente e termina com a mesma conferência do `deliver.yml`; ele pode ser rodado mais de uma vez.
- Depois, confira os três emails no Gmail da web e do celular, nos temas claro e escuro do cliente (confirmação de conta, troca de senha e convite).

## Desvios do plano

- **`src/app/email/logo.png/route.test.ts` (novo, fora da lista).** Um teste de unidade da rota, para ela não ficar só na ponta a ponta e para não pesar no piso de cobertura.
- **ESLint.** O `<img>` que o `next/og` exige na rota recebeu um `eslint-disable-next-line @next/next/no-img-element` com a justificativa, em vez de entrar na lista de `eslint.config.mjs`, que é um arquivo que já existia. A regra vale para essa rota em qualquer sistema, então o aviso nunca fica "sem uso" no CI.
- **`emailLogoAddress` (nova, exportada) e a assinatura em texto.** Quando o link do convite não tem origem, o email mostra "orçabeto" em texto em vez de uma imagem quebrada.
- **Número do PR.** O plano fala do PR #20, que já entrou com a U2; esta unidade vai no PR #21, em rascunho.
- **Formatação.** `npx prettier --write` rodou só nos arquivos desta unidade. O `README.md` de `docs/marca/` e o de `design-system/` ficam fora do Prettier pelo `.prettierignore` do projeto.
- **Remoção da pasta antiga.** Os 23 arquivos de `design-system/Orçabeto/` foram apagados do disco e não estão em stage; o commit é do condutor.

## Pontos de atenção

- **Passo seu:** aplicar os modelos do Auth em homologação e em produção, com os comandos acima, e conferir os emails no Gmail (decisão 5 do plano).
- **Aparência:** nenhum teste olha a imagem. O logotipo, o avatar e a capa foram conferidos à vista nesta etapa; o email renderizado precisa da sua conferência.
- **Fonte da capa:** a frase da capa saiu na Shantell, porque a única fonte em arquivo que o `next/og` lê no repositório é a `ShantellSans-ExtraBold.ttf`.
- **`next start` na porta 3100:** o processo que já estava lá continua rodando. O servidor que a ponta a ponta subiu na porta 3000 foi parado pelo próprio Playwright.
- Nada foi commitado: as mudanças estão na `feature/brand-identity-rest`, prontas para o condutor.
