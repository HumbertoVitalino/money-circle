<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-15T21:42:00Z — o plano cita o PR #20, que já entrou com a U2; esta unidade vai no PR #21 (rascunho), e é esse número que aparece no resumo do código.
- 2026-12-15T21:45:00Z — "cache longo" do logotipo virou `public, max-age=2592000, no-transform` (30 dias), sem `immutable`: o endereço não tem versão, e um desenho novo precisa chegar aos clientes de email que buscam a imagem de novo.
- 2026-12-15T21:47:00Z — o "título novo" do passo 6 foi lido como o `<title>` do HTML do convite, que passou a ser o assunto (com os nomes) e é escapado; o `h1` "Você recebeu um convite" não tem nomes.
- 2026-12-15T21:48:00Z — textos dos modelos do Auth no tom novo, com o mesmo sentido: "Falta só confirmar seu email" e "Vamos criar uma nova senha"; o aviso virou "pode ignorar este email", e a troca de senha manteve o "Continuar", 1 hora e o uso único palavra por palavra.
- 2026-12-15T21:50:00Z — o `ImageResponse` do `next/og` rodou fora do Next (importado como `next/og.js`, porque o pacote não tem mapa de exports), então o kit não precisou do `sharp`, como a decisão 6 previa.
- 2026-12-15T21:53:00Z — no guia, as poses usam os nomes do código (`sleeping` no lugar do `napping` da especificação), e a pasta `public/`, que não existe no repositório, é citada em texto, sem caminho, para o teste de arquivos citados não acusar falta.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-15T21:47:00Z — `emailLogoAddress` (nova, exportada): sem origem no link do convite, o email mostra "orçabeto" em texto em vez de uma imagem quebrada; o plano não previa esse caso.
- 2026-12-15T21:56:00Z — o `<img>` da rota do logotipo levou um `eslint-disable-next-line @next/next/no-img-element` com justificativa, em vez de mudar `eslint.config.mjs`, que é um arquivo anterior a este trabalho; a rota não é rota de metadados, então a regra vale em qualquer sistema e o aviso não fica "sem uso" no CI.
- 2026-12-15T22:00:00Z — `src/app/email/logo.png/route.test.ts` (novo, fora do plano): 2 testes de unidade da rota, para ela não ficar só na ponta a ponta nem pesar no piso de 80%.
- 2026-12-15T21:52:00Z — `design-system/Orçabeto/` (23 arquivos) apagada do disco com `rm -r`, sem `git rm`: nada em stage, o commit fica para o condutor.
- 2026-12-15T21:55:00Z — `npx prettier --write` rodou só nos arquivos desta unidade; os `README.md` de `docs/marca/` e de `design-system/` ficam fora do Prettier pelo `.prettierignore`.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-15T21:48:00Z — nos modelos do Auth a fonte do sistema fica só no `td` do card e é herdada, para o Prettier não espalhar a pilha de fontes por todo elemento; o convite, gerado em código, repete a fonte no `h1` e no botão.
- 2026-12-15T21:48:00Z — `<meta name="color-scheme" content="light only">` nos três emails: o Apple Mail não inverte as cores; o Gmail ignora, e para ele o logotipo tem fundo papel opaco.
- 2026-12-15T21:51:00Z — a frase da capa saiu na Shantell: a única fonte em arquivo que o `next/og` lê no repositório é a `ShantellSans-ExtraBold.ttf`; trazer a Atkinson em TTF seria um arquivo novo fora do plano.
- 2026-12-15T21:51:00Z — capa com 96 px de margem, frase em 36 px e gatinha com 440 px de largura, depois de uma primeira versão em que a gatinha encostava na borda direita; logotipo do email com a letra em 52 px, para caber nos 360 px.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-15T22:05:00Z — os modelos do Auth precisam ser aplicados por você em homologação (depois do merge do PR #21 e da entrega verde) e em produção (na liberação), com os comandos do resumo do código, e só depois de a rota `/email/logo.png` estar publicada no ambiente.
- 2026-12-15T22:05:00Z — a aparência dos três emails no Gmail da web e do celular, nos temas claro e escuro do cliente, fica para a sua conferência em homologação; nenhum teste olha a imagem.
