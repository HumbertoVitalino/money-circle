# Resumo do código: teclado do iPhone, linha "Quando" e valor como app de banco

Intenção `261215-keyboard-and-date`, escopo express, sem unidades, profundidade Mínima e estratégia de testes Mínima. Construído na branch `feature/keyboard-date-amount`, criada a partir de `origin/develop` (commit `5171036`), seguindo os 19 passos do plano aprovado, na ordem test-after do time: cada camada implementada e, logo em seguida, com os seus testes escritos e rodados. Nenhum elemento de dados novo: sem migração, sem variável de ambiente, sem mudança nos cabeçalhos de segurança e sem dependência nova.

## O que foi construído

- **Folha acima do teclado do iPhone (FR1):**
  - `ViewportFit` passa a medir a parte da página que o teclado cobre (`innerHeight - visualViewport.height - visualViewport.offsetTop`) e a publicá-la em `--keyboard-inset`, ao lado de `--app-vh`, ouvindo `resize` e `scroll` da área visível;
  - a utilidade `sheet-fit` (`globals.css`) prende a base da folha em `bottom: var(--keyboard-inset, 0px)`, com a altura da área visível; a folha não rola mais inteira, só o corpo dela;
  - o campo em foco é trazido à vista rolando só a caixa rolável mais próxima dentro da folha, entre o topo dessa caixa e a borda do teclado, com 16 px de folga; `scrollIntoView` saiu, porque no iPhone ele rolava a página inteira;
  - no Chrome do Android a tela encolhe junto e a medida dá zero, então nada muda lá (FR1.4);
  - como a correção está na folha comum (`Sheet`), vale para todas as folhas (FR1.5).
- **"Novo gasto" abre sem teclado (FR2):** `Sheet` ganhou `initialFocus?: "field" | "sheet"` (padrão `"field"`, as outras folhas ficam como estavam). Com `"sheet"` o foco vai para a própria folha (`tabIndex={-1}`, anunciada pelo título) e nenhum campo recebe foco. O `QuickAdd` usa `"sheet"`; um toque no valor abre o teclado de números.
- **Campo de data comum (FR3, FR4):**
  - `src/ui-kit/DateField/date-shortcuts.ts`: funções puras sobre datas ISO em aritmética de calendário UTC (`isIsoDate`, `shiftIsoDate`, `isWithin`, `shortcutsFor`, `longDateLabel`);
  - `src/ui-kit/DateField/DateField.tsx`: grupo "Quando" (ou o rótulo do lugar) com "Hoje", "Ontem" (só quando a data cabe nos limites, FR4.3) e "Outra data", que é um `<input type="date">` transparente sobre a pílula, abrindo o calendário do próprio celular; a data escolhida aparece escrita ("seg., 14 de dez.") e o atalho escolhido fica marcado com `aria-pressed`;
  - os seis lugares usam o campo: novo gasto (`record-date`, até 12 meses à frente), editar gasto (`edit-date`, com o rótulo "Data" ou "Data da compra"), fatura (`invoice-<tipo>-date`), entrada avulsa, caixinhas (`savings-movement-date`) e recargas de VR/VA (`benefit-recharge-date`), cada um com os seus limites; o que cada tela salva não mudou (FR4.4);
  - em "Novo gasto" o organizador saiu do botão da data e ganhou um controle próprio, "Organizador: Casa", que só abre a escolha quando há mais de um organizador (FR3.5).
- **Valor como app de banco (FR5):**
  - `amountFromDigits` em `src/shared-kernel/amount-input.ts`: guarda só os dígitos, tira zeros à esquerda, aceita até 9 dígitos (R$ 9.999.999,99) e formata com a função que já existia; só inteiros e texto, sem ponto flutuante (NFR1);
  - `AmountField` abre o teclado só de números (`inputMode="numeric"`), passa cada mudança por essa regra e mantém o cursor no fim do número.

## Arquivos

### Criados

- `src/ui-kit/DateField/date-shortcuts.ts`
- `src/ui-kit/DateField/date-shortcuts.test.ts`
- `src/ui-kit/DateField/DateField.tsx`
- `src/ui-kit/DateField/DateField.test.tsx`
- `e2e/support/ios-keyboard.ts`
- `e2e/keyboard-date/ios-keyboard.spec.ts`
- `e2e/keyboard-date/date-row.spec.ts`
- `e2e/keyboard-date/amount-cents.spec.ts`
- `e2e/keyboard-date/no-keyboard-on-open.spec.ts`

### Modificados

- Código: `src/shared-kernel/amount-input.ts`, `src/ui-kit/ViewportFit/ViewportFit.tsx`, `src/app/globals.css`, `src/ui-kit/Sheet/Sheet.tsx`, `src/ui-kit/AmountField/AmountField.tsx`, `src/ui-kit/QuickAdd/QuickAdd.tsx`, `src/app/(app)/lancamentos/[id]/EditScreen.tsx`, `src/ui-kit/InvoiceRecordForm/InvoiceRecordForm.tsx`, `src/ui-kit/OneOffIncomeForm/OneOffIncomeForm.tsx`, `src/app/(app)/investimentos/SavingsDialogs.tsx`, `src/app/(app)/vr-va/BenefitsDialogs.tsx`.
- Testes de unidade e de componentes: `amount-input.test.ts`, `ViewportFit.test.tsx`, `Sheet.test.tsx`, `AmountField.test.tsx`, `QuickAdd.test.tsx`, `PanelQuickAdd.test.tsx`, `HomeScreen.test.tsx`, `EditScreen.test.tsx`, `InvoiceScreen.test.tsx`, `OneOffIncomeForm.test.tsx`, `IncomeSourceForm.test.tsx`, `StartingWealthForm.test.tsx`, `PaidWithField.test.tsx`, `IncomeSourcesScreen.test.tsx`, `SavingsScreen.test.tsx`, `BenefitsScreen.test.tsx`.
- Ponta a ponta: `e2e/support/ledger.ts` (`openQuickAdd` confere o foco na folha e toca no valor) e 42 arquivos de `e2e/` que preenchem valores (agora com os centavos, por exemplo "50,00"), abriam a data por `quick-add-context` (agora a linha "Quando", à vista) ou esperavam o foco no valor ao abrir "Novo gasto" (agora o foco na folha e um toque ou Tab até o valor). Inclui `e2e/homologacao/entrega.spec.ts`, que a entrega roda em homologação.

## Como rodar

```
npx vitest run --project unit src/shared-kernel/amount-input.test.ts src/ui-kit/AmountField src/ui-kit/DateField src/ui-kit/Sheet src/ui-kit/ViewportFit src/ui-kit/QuickAdd src/ui-kit/InvoiceRecordForm src/ui-kit/OneOffIncomeForm "src/app/(app)/inicio" "src/app/(app)/painel" "src/app/(app)/lancamentos" "src/app/(app)/investimentos" "src/app/(app)/vr-va"
npx playwright test e2e/keyboard-date
```

## Resultados dos testes

- **Antes de mudar (Step 1):** o comando de unidade da instrução, com 25 arquivos e 328 testes, todos passando.
- **Unidade e componentes, depois:**
  - o comando da instrução, somado aos diretórios tocados no Step 15 (`IncomeSourceForm`, `StartingWealthForm`, `PaidWithField`, `cartoes`, `perfil`): 47 arquivos e 613 testes, todos passando;
  - o projeto `unit` inteiro, sem cobertura (`--maxWorkers=2`): 246 arquivos e 2.771 testes, todos passando.
- **Testes novos de unidade e de componentes:** `amount-input.test.ts` (7 novos, FR5), `date-shortcuts.test.ts` (9), `DateField.test.tsx` (8), `ViewportFit.test.tsx` (12, reescrito), `Sheet.test.tsx` (3 novos), `AmountField.test.tsx` (12, reescrito), `QuickAdd.test.tsx` (4 novos).
- **Ponta a ponta novos (`e2e/keyboard-date`):** 4 arquivos e 7 testes, todos passando, cada um com o axe sem violações.
- **Ponta a ponta existentes:** 28 dos 42 arquivos alterados rodaram localmente, com 60 testes, todos passando no fim (ver o desvio do campo de valor abaixo).
- **Tipos, lint e formatação:**
  - `npx tsc --noEmit`: sem erros;
  - `npx eslint . --max-warnings=0`: sem avisos;
  - `npx prettier --check .`: tudo formatado.

### Não executados nesta etapa

- **A suíte inteira de ponta a ponta e a cobertura de 80%:** ficam para o Build and Test, no CI, pelo limite da máquina. O piso não foi mexido.
- **14 arquivos de ponta a ponta alterados que não rodaram aqui:**
  - `e2e/homologacao/entrega.spec.ts`, que só roda contra homologação (`deliver.yml`); passou em tipos e lint;
  - `e2e/screenshots/landing-screens.spec.ts`, que só roda por `npm run shots:landing`;
  - e mais 12, com a mesma troca mecânica de valores: `u1/a11y`, `u1/failure`, `u1/privacy`, `u1-income/split`, `u2-income/one-off`, `u3/members`, `u3/switch`, `u3-ownership/reconfirm`, `u3-ownership/record-member`, `u4-screens/sheets`, `u6/split` e `u7/session`.
- **NFR4:** a conferência num iPhone de verdade é sua, em homologação, depois da publicação.
- **NFR5:** os limites do Lighthouse rodam no `deliver.yml`, depois do merge em `develop`.

## Decisões e desvios do plano

- **Revelar o campo sem `scrollIntoView`:** `ViewportFit` rola só a caixa rolável mais próxima dentro da folha, porque no iPhone o `scrollIntoView` também rolava a página. A folha não tem mais `overflow-y: auto` em `sheet-fit`; só o corpo rola.
- **`bottom-0` saiu da folha:** quem dá a base agora é `sheet-fit`. No build, `md:bottom-auto` vem depois de `sheet-fit` no CSS, então a folha centralizada das telas largas continua igual.
- **Organizador em "Novo gasto":**
  - com mais de um organizador, é um botão "Organizador: Casa" que abre só a escolha do organizador;
  - com um só, é um texto, com "Organizador:" lido pelo leitor de tela.
- **"Outra data":**
  - é o `<input type="date">` do próprio celular, transparente sobre a pílula;
  - no computador, com mouse, o clique chama `showPicker()`;
  - apagar a data no calendário não esvazia o campo: a data escolhida antes fica.
- **Data escrita:** `longDateLabel` recebe o dia de hoje e acrescenta o ano quando ele é outro ("dom., 28 de fev. de 2027"). É uma pequena extensão do plano, para não confundir datas de anos diferentes.
- **Desvio (Step 8 e Step 15):** o teste do `QuickAdd` que mostrava o aviso de máximo acima de R$ 9.999.999,99 foi reescrito, porque esse valor não pode mais ser digitado (FR5.3 ignora o dígito a mais). Ele agora confere que os dígitos além do máximo são ignorados.
- **Desvio (Step 15):** no `InvoiceScreen.test.tsx`, a troca de data passou de "limpar e digitar" para `fireEvent.change`, porque limpar o campo novo não o esvazia mais.
- **Desvio (Step 16):** o teste `e2e/u1-income/sources.spec.ts`, que recusava R$ 10.000.000,00 no campo, passou a conferir que um dígito além do máximo é ignorado (o campo fica em "9.999.999,99"). A recusa de R$ 0,00 continua.
- **Desvio (Step 17):** o plano pedia "Novo gasto" e "editar gasto" no teste do teclado do iPhone. Editar gasto é uma página, não uma folha, e nela é a página que rola. A segunda folha do teste é "Nova caixinha", que também confere a área visível deslocada para baixo, como o Safari faz.
- **Correção achada no ponta a ponta (Step 16):**
  - ao editar um valor já preenchido, o Chromium selecionava o texto todo e o campo movia o cursor para o fim antes de a seleção valer, e o que se digitava era somado ao valor antigo ("2.000,00" mais "2100,00" dava "2.000.002,10");
  - agora o cursor vai para o fim no quadro seguinte ao foco;
  - um toque deixa o cursor no fim, e Tab, ou o texto todo selecionado, é trocado pelo que se digita;
  - o teste novo de componente cobre a seleção inteira mantida, mas o jsdom não reproduz a ordem do Chromium, então quem pega a falha é o `e2e/u4/recurring.spec.ts`.
