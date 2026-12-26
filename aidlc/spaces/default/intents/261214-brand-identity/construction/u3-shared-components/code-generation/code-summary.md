# Resumo do código: U3, componentes comuns

Fontes: `code-generation-plan.md` (passos 1 a 13, todos feitos), `unit-test-instructions.md`, `inception/units-generation/unit-of-work.md` (U3), `inception/requirements-analysis/requirements.md` (FR4.3, FR6.5, FR7, FR8, FR9, FR13.1, NFR1, NFR2, NFR4 a NFR7), `inception/refined-mockups/` (`interaction-spec.md`, `design-system-mapping.md`, `mockups.md`) e os resumos da U1 e da U2.

A unidade não mexe no banco, em dados nem em regras: não há migração, tabela, coluna, variável de ambiente nova, dependência nova nem origem nova na política de segurança. Todo o movimento é só CSS (FR9.1).

## O que foi construído

| Parte | Arquivos |
|---|---|
| Movimento e camadas (FR9.1, FR9.2, NFR4) | `src/ui-kit/tokens.css`: durações (`--motion-notice` 200 ms, `--motion-settle` 220 ms, `--motion-settle-step` 40 ms, `--motion-theme` 200 ms), curvas `--motion-ease-enter`/`--motion-ease-exit`, camadas com nome (`--layer-bar` 30, `--layer-cookie-notice` 31, `--layer-fab` 32, `--layer-toast` 45, `--layer-sheet` 50) e `--text-sheet`. `src/app/globals.css`: utilitário `type-sheet`, transição de cor do fundo e do texto da raiz na troca de tema, oito animações só com `transform` e `opacity` (folha sobe e desce, sobreposição, aviso, cards que assentam), classes `motion-sheet`, `motion-overlay`, `motion-notice`, `motion-settle` (até 5 filhos, o primeiro só com `transform`) e `motion-press` (toque com escala 0,97), e a regra de "reduzir movimento" que desliga toda animação e transição |
| Folha (FR6.5, FR9.1) | `src/ui-kit/Sheet/Sheet.tsx` (novo): sobre o `Dialog` do Radix, com `title`, `open`, `onOpenChange`, `footer`, `stackLevel` (0 a 2, fora disso vai para o mais próximo) e `returnFocus`; de baixo no celular e centralizada a partir de 768 px, alça, título `type-sheet`, "Fechar", corpo que rola e rodapé fixo; foco no primeiro campo (ou no "Fechar") e de volta a quem abriu |
| Estados (FR7.1, FR7.2, FR13.1) | `src/ui-kit/States/States.tsx`: `EmptyState` com a gatinha cochilando (`sleeping`), título, texto e ação, e `mascot={false}` para os vazios dentro de blocos; `LoadingRows` com as formas novas e o pulso desligado com "reduzir movimento"; `ErrorState` em card, com a mesma API e os mesmos `data-testid` |
| Aviso (FR9.1) | `src/ui-kit/Toast/Toast.tsx`: entra e sai com `motion-notice` (200 ms), camada `--layer-toast`; o aviso que sai fica 200 ms com `inert` e `aria-hidden` (`toast-leaving`) e some na hora com "reduzir movimento" |
| Componentes comuns (FR9.1, FR13.1) | `Button.tsx` (`primary` vira contorno escuro, todos com `motion-press`), `TextField.tsx` e `AmountField.tsx` (caixa com borda de 1,5 px, cantos e foco dos campos), `OrganizerTabs.tsx` (sublinhado de 3 px em damasco, 44 px de altura), `ConfirmDialog.tsx` e `LegalDocumentDialog.tsx` (movimento e camadas da folha, card sem sombra), `CookieNotice.tsx` (camada própria, card sem sombra, texto `type-caption`) |
| Painel (FR7.1, FR9.1) | `src/app/(app)/painel/page.tsx`: `main` com `motion-settle`, com o card de saldo como primeiro filho, que assenta só com `transform` (o LCP nunca começa transparente). `blocks.tsx`: os dois "Nenhum gasto em …" sem a gatinha |
| Não encontrado (FR8.1, FR4.3, FR13.1) | `src/app/not-found.tsx` (novo): 404 com `noindex`, gatinha curiosa, "Essa página não existe.", volta ao Painel com sessão e ao início sem sessão (ou se ler a sessão falhar, com registro no log), botão de tema no canto superior direito |
| Erro geral (FR8.2, FR13.1) | `src/app/global-error.tsx` (novo): página própria com `<html>`, CSS próprio com as duas paletas vindas de `BRAND_COLORS` (claro e escuro pelo aparelho), gatinha, "Algo saiu do lugar.", código do erro (`digest`) sem a mensagem, "Tentar de novo" |

## Decisões de implementação

- As camadas reproduzem os números de hoje (folhas 40/50, 60/70, 80/90, aviso 45), agora com nome; a barra e o (+) seguem com `z-30` nos próprios arquivos (U4).
- As curvas se chamam `--motion-ease-*` para não sobrescrever as variáveis `--ease-*` do Tailwind.
- A pose que o plano chama de `napping` é `sleeping` no código da U1.
- A `Sheet` guarda quem tinha o foco ao abrir, porque o Radix só devolve o foco a um `Dialog.Trigger`.
- O `Button` perde o `transition-colors`: só `transform`, `opacity` e as cores da raiz podem animar.
- Os cards que assentam usam `backwards`, para nenhum card ficar com `transform` preso depois da animação.

## Testes

Unidade (Vitest), comando de `unit-test-instructions.md`: **27 arquivos, 223 testes, todos verdes** (linha de base antes da unidade: 20 arquivos, 162 testes). Projeto de unidade inteiro (`npx vitest run --project unit`): **233 arquivos, 2570 testes, todos verdes**.

Testes novos: `src/ui-kit/motion/motion.test.ts` (7), `src/ui-kit/Sheet/Sheet.test.tsx` (10), `src/ui-kit/TextField/TextField.test.tsx` (6), `src/ui-kit/OrganizerTabs/OrganizerTabs.test.tsx` (5), `src/app/(app)/painel/empty-blocks.test.tsx` (3), `src/app/not-found.test.tsx` (6), `src/app/global-error.test.tsx` (6). Atualizados, sem apagar asserções que ainda valem: `States.test.tsx`, `Toast.test.tsx`, `Button.test.tsx` (o `bg-primary` virou o contorno novo), `AmountField.test.tsx`, `ConfirmDialog.test.tsx`, `CookieNotice.test.tsx`, `LegalDocumentDialog.test.tsx`.

Ponta a ponta (Playwright), comando de `unit-test-instructions.md` (`e2e/u3-shared`, `e2e/admin/admin.spec.ts`, `e2e/u1-brand`, `e2e/landing/cookie-notice.spec.ts`): **23 de 24 verdes** na rodada completa. A falha foi `e2e/admin/admin.spec.ts:51` (500 em `/admin`): a função `app.admin_overview()` estourou o tempo limite de comando no banco local (código 57014), sem relação com esta unidade. Rodado de novo sozinho, `e2e/admin/admin.spec.ts` passou inteiro (**3 de 3**). Novos: `e2e/u3-shared/not-found.spec.ts` (4: 404, volta com e sem sessão, botão de tema, axe nos dois temas) e `e2e/u3-shared/motion.spec.ts` (2: movimento normal e "reduzir movimento"), todos verdes.

Conferência final:

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | sem erro |
| `npx eslint . --max-warnings=0` | sem erro nem aviso |
| `npx prettier --check .` | todos os arquivos no estilo |
| `npm run build` | build concluído |
| `node scripts/check-font-budget.mjs` | 110,7 KB de 120,0 KB |
| `graphify update .` | grafo atualizado |

## Testes escritos e não executados nesta etapa

A suíte de ponta a ponta inteira, que confere que nenhuma tela quebrou com o novo `primary` de contorno e com os estados vazios, roda no CI do PR #20, como o plano prevê.

## Desvios do plano

- `src/app/(app)/painel/empty-blocks.test.tsx`, `--text-sheet` e `type-sheet` não estão nomeados no plano; vêm do que o passo 7 muda no Painel e do "título de folha" do `design-system-mapping.md`.
- `CategoryBars` não mudou (o Painel já mostra o próprio estado vazio antes das barras) e o `ThemeToggle`, que tem botão próprio, não ganhou o toque com escala.
- Na primeira rodada da ponta a ponta, a saída foi para um arquivo de rascunho (`coverage/u3-e2e-run.log`) em vez de ser lida no resultado da ferramenta; o arquivo foi apagado depois de lido.

## Pontos de atenção

- O tempo limite de `app.admin_overview()` no banco local apareceu uma vez; se voltar no CI, vale olhar a consulta (fora desta unidade).
- O erro geral não tem verificação do axe na ponta a ponta (decisão 8 do plano); a cobertura dele é dos testes de unidade.
- A aparência (movimento, folhas, estados, botão de contorno) precisa ser conferida por você em homologação.
- Nada foi commitado: as mudanças estão na `feature/brand-identity-rest`, prontas para o condutor.
