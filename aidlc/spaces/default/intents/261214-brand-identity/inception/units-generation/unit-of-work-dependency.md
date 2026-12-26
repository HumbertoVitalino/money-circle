# Dependências entre as unidades

Fontes: `unit-of-work.md` (desta etapa), `inception/requirements-analysis/requirements.md` e `inception/refined-mockups/design-system-mapping.md`.

## Grafo

```mermaid
graph TD
  U2[U2 u2-landing] --> U1[U1 u1-brand-foundation]
  U3[U3 u3-shared-components] --> U1
  U5[U5 u5-emails-kit-guide] --> U1
  U4[U4 u4-app-screens] --> U3
```

Em texto (a seta quer dizer "depende de"):
- U2 depende de U1;
- U3 depende de U1;
- U5 depende de U1;
- U4 depende de U3, e de U1 através dela.

```yaml
units:
  - name: u1-brand-foundation
    kind: ui
    depends_on: []
  - name: u2-landing
    kind: ui
    depends_on: [u1-brand-foundation]
  - name: u3-shared-components
    kind: ui
    depends_on: [u1-brand-foundation]
  - name: u4-app-screens
    kind: ui
    depends_on: [u3-shared-components]
  - name: u5-emails-kit-guide
    kind: ui
    depends_on: [u1-brand-foundation]
```

## Por que cada dependência existe

| Unidade | Depende de | O que ela usa da outra |
|---|---|---|
| U2 | U1 | tokens, fontes, `BrandMascot`, `Icon`, `BrandLockup`, `ThemeToggle` |
| U3 | U1 | tokens, escala, `--overlay`, `BrandMascot` (vazio e erros), `Icon`, arquivo de cores da marca (`global-error`) |
| U4 | U3 | `Sheet`, `States`, `Button`, campos, `Toast`, `TransactionRow`, abas; e, através da U3, tudo da U1 |
| U5 | U1 | paleta e arquivo de cores (emails), `BrandMascot` (kit), a varredura do nome |

## Pontos de integração

- **Tokens e arquivo de cores da marca** (`src/ui-kit/tokens.css` e o arquivo de cores que a U1 cria): são lidos por todas as unidades. Uma mudança de valor depois da U1 passa pelo `tokens.test.ts`.
- **Contratos dos componentes do UiKit:** a U3 muda a aparência sem mudar as props de hoje, então as telas antigas continuam compilando entre a U3 e a U4. Componentes novos (`Sheet`, `ThemeToggle`, `BrandMascot`, `Icon`) são acrescentados, nunca trocados por baixo.
- **Escolha de tema** (cookie `theme` e `setThemeAction`): a U1 é dona dela. As outras unidades só montam o `ThemeToggle`.
- **Contrato de pontos de extensão** (`ProfileItemV1` e os outros): não muda. O item Tema do Perfil continua registrado pela U7 de 261206, agora com o seletor novo da U1.
- **Variantes do `Button`:** a U1 troca `cta` por `accent` e retira `gold`, junto com todos os usos, porque os tokens antigos saem ali. A U3 muda só a forma.
- **Ícones:** a U1 entrega o conjunto inteiro. O `lucide-react` fica instalado até a U4 trocar as últimas telas.
- **Capturas da apresentação:** a U4 roda de novo `npm run shots:landing`, que já existe no projeto. Ela só regrava os arquivos de imagem e não usa código da U2, por isso não há dependência entre as duas.
- **Emails do Auth:** a U5 muda os modelos e usa `scripts/apply-auth-config.mjs`, sem mudar o `deliver.yml`.

## Trabalho em paralelo

Depois da U1, a U2, a U3 e a U5 não têm dependência entre si. Qualquer ordem entre elas é válida, e elas podem ser feitas ao mesmo tempo. A U4 espera a U3. Cada unidade passa com o próprio código, o das unidades de que depende e o projeto como está.

A ordem de construção entre as unidades independentes não é decidida aqui.

## Fatia fina

A U1 é a primeira unidade da ordem do grafo e é a fatia fina da regra do time. Ela integra de ponta a ponta sem nenhuma outra unidade:
- tokens e fontes valem para todas as telas;
- o botão de tema grava o cookie pelo servidor;
- o Painel aparece inteiro no desenho novo;
- a entrega publica tudo em homologação, onde o e2e da conta de teste e o Lighthouse conferem.

Ela roda sozinha porque as outras telas herdam os tokens e mantêm a composição atual.
