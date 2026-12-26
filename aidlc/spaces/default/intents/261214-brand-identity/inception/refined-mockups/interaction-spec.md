# Especificação de interação

Fontes: `mockups.md` e a página visual (deste estágio), `inception/requirements-analysis/requirements.md` (FR4, FR6.5, FR8, FR9), `ideation/rough-mockups/user-flow.md` e `refined-mockups-questions.md`.

## Regras de movimento (FR9)

| Movimento | Duração | Curva | Propriedades |
|---|---|---|---|
| Folha ou diálogo entra | 240 ms | `cubic-bezier(.2,.8,.2,1)` | `transform` (sobe a partir de 100%), sobreposição em `opacity` |
| Folha ou diálogo sai | 180 ms | `ease-in` | as mesmas |
| Aviso (toast) aparece e some | 200 ms | `ease-out` | `transform` (8 px) e `opacity` |
| Cards assentam ao abrir uma tela | 220 ms, até 5 cards, 40 ms entre eles | `ease-out` | `transform` (8 px) e `opacity` |
| Troca de tema | 200 ms | `linear` | `background-color` e `color` na raiz |
| Toque em botão | 120 ms | `ease-out` | `transform: scale(.97)` |
| Gatinha pisca, mexe o rabo, respira, novelo rola | em ciclo, 2,4 s a 5 s | `ease-in-out` | `transform` e `opacity` |

- **Teto e propriedades:** nada na interface passa de 300 ms. Só se animam `transform`, `opacity` e, na troca de tema, as cores.
- **Movimento reduzido:** com `prefers-reduced-motion: reduce`, nenhuma animação roda e a troca de tema é instantânea (NFR4).
- **Testes:** um e2e confere o caso normal lendo o `animation-name` da folha aberta. Outro confere o caso reduzido: com o movimento reduzido emulado, o valor é `none`.

---

## ThemeToggle

| Field | Value |
|---|---|
| Component | `ThemeToggle` |
| Description | Botão de sol e lua que troca entre claro e escuro com um toque |
| Category | input |

### States

| State | Description | Trigger |
|---|---|---|
| default (claro) | mostra a lua; nome "Usar tema escuro" | tema efetivo claro |
| default (escuro) | mostra o sol; nome "Usar tema claro" | tema efetivo escuro |
| hover | fundo do botão vai para a superfície 2 | mouseover |
| focus | anel de 3 px na cor do texto, 2 px afastado | Tab |
| pending | troca já aplicada na tela; o servidor ainda guarda | ação em andamento |
| error | volta ao tema anterior e mostra o aviso "Não foi possível guardar o tema. Ele vale só nesta visita." | ação falhou ou cookie bloqueado |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| `theme` | `"light" \| "dark" \| "system"` | yes | — | escolha guardada no cookie |
| `onChange` | `(theme) => Promise<boolean>` | yes | — | grava pela ação do servidor; `false` desfaz |

### Comportamento
- **Tema efetivo:** com escolha "Automático", vem de `matchMedia('(prefers-color-scheme: dark)')`. Um toque grava o oposto do efetivo como escolha explícita (FR4.2).
- **Troca:** a classe de `<html>` muda na hora, o `themeColor` também (FR4.5), e o cookie é gravado em seguida (FR4.4).
- **Perfil aberto:** o seletor do Perfil e o botão leem a mesma escolha. Trocar num deles atualiza o outro sem recarregar a página (FR4.3, R-11).
- **Sem JavaScript:** o botão é um `<form>` com POST para a mesma ação, que recarrega a página no tema novo.

### Lugares exatos (FR4.3)

| Onde | Posição |
|---|---|
| Painel | topo à direita, antes do atalho do Perfil |
| Demais telas do grupo `(app)` | topo à direita, na mesma linha do título |
| `/lancamentos/[id]` | topo à direita, ao lado de "Voltar" |
| Apresentação | cabeçalho, antes de "Entrar" (no celular, ao lado da assinatura) |
| Entrar, criar conta, recuperar senha, nova senha | canto superior direito |
| Boas-vindas, antes de começar, convite, páginas legais | canto superior direito |
| Perfil | no topo como nas outras telas, mais o seletor completo no item Tema |
| Não encontrado | canto superior direito |
| Erro geral | não tem: segue o aparelho |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 40 px visíveis dentro de uma área de toque de 44 px |
| tablet (768–1024px) | igual |
| desktop (>1024px) | 44 px no cabeçalho da apresentação |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `button` nativo |
| Keyboard interaction | Tab para focar; Enter ou Espaço troca |
| Label / aria-label | `aria-label` com a ação: "Usar tema escuro" ou "Usar tema claro"; o desenho é `aria-hidden` |
| Contrast ratio | ícone na cor do texto sobre o card: mais de 14:1 no claro e 14,9:1 no escuro |
| Screen reader | o nome muda depois da troca; nenhum anúncio extra |
| Focus management | o foco fica no botão depois da troca |

### Usage Example

```
<ThemeToggle theme={themeFromCookie} onChange={saveTheme} />
```

---

## Sheet (folha comum, FR6.5)

| Field | Value |
|---|---|
| Component | `Sheet` |
| Description | Folha inferior comum para as 13 folhas com campos, no lugar das cópias de classes |
| Category | layout |

### States

| State | Description | Trigger |
|---|---|---|
| default | aberta, com alça, título, fechar e conteúdo rolável | abrir |
| entering | sobe em 240 ms | abrir |
| leaving | desce em 180 ms | fechar, Esc ou toque fora |
| stacked | sobre outra folha: camada calculada pelo componente, sem `z-index` escolhido à mão | abrir de dentro de outra |
| loading | ação principal com "Salvando…" e `aria-busy` | envio |
| error | mensagem acima da ação principal, ligada por `aria-describedby` | falha |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| `title` | string | yes | — | título na letra à mão, 22 px |
| `open` | boolean | yes | — | controlado |
| `onOpenChange` | function | yes | — | fechar |
| `footer` | ReactNode | no | — | ação principal fixa embaixo |
| `stackLevel` | number | no | 0 | 0, 1 ou 2; o componente calcula a camada |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | folha inferior, cantos de 28 px em cima, altura até a área visível (`sheet-fit`) |
| tablet (768–1024px) | diálogo centralizado de até 480 px, cantos de 28 px |
| desktop (>1024px) | igual ao tablet |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `dialog` do Radix, com `aria-labelledby` no título |
| Keyboard interaction | Esc fecha; o foco fica preso dentro da folha |
| Label / aria-label | título visível; o fechar tem "Fechar" |
| Contrast ratio | sobreposição `rgba(43,35,32,.35)` no claro e `rgba(0,0,0,.6)` no escuro; o conteúdo segue o NFR1 |
| Screen reader | anuncia o título ao abrir |
| Focus management | o primeiro campo recebe o foco ao abrir; ao fechar, o foco volta ao botão que abriu |

### Usage Example

```
<Sheet title="Novo gasto" open={open} onOpenChange={setOpen} footer={<Button block>Registrar</Button>}>…</Sheet>
```

---

## BrandMascot (desenhos da gatinha)

| Field | Value |
|---|---|
| Component | `BrandMascot` |
| Description | Os desenhos da gatinha a partir de um arquivo-fonte único |
| Category | display |

### Poses

| Pose | Uso | Animação |
|---|---|---|
| `face` | símbolo, assinatura, erro geral | pisca |
| `lying` | apresentação, capa, imagem de compartilhamento (a pose da foto) | pisca e mexe o rabo |
| `sitting` | boas-vindas e não encontrado (base das poses `playing` e `curious`) | pisca e mexe o rabo |
| `playing` | boas-vindas, primeiro registro | pisca, mexe o rabo, o novelo rola |
| `napping` | todos os estados vazios | respira, os "z" sobem |
| `curious` | não encontrado | pisca, cabeça inclinada |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| `pose` | `"face" \| "lying" \| "sitting" \| "playing" \| "napping" \| "curious"` | yes | — | qual desenho |
| `size` | number | no | por pose | largura em px |
| `animated` | boolean | no | true | desliga as animações em ciclo; o movimento reduzido também desliga |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | decorativo: `aria-hidden="true"` no SVG |
| Label / aria-label | nenhum; quando precisar de descrição, "a gatinha do Orçabeto", nunca o nome dela (FR3.2) |
| Contrast ratio | traço `#2B2320` sobre o rosto branco; no escuro, o rosto branco se destaca do fundo |
| Screen reader | não anunciado |

### Usage Example

```
<BrandMascot pose="napping" size={220} />
```

---

## EmptyState com a gatinha (FR7)

| Field | Value |
|---|---|
| Component | `EmptyState` (já existe em `States`) |
| Description | Ganha a gatinha cochilando, título, frase e uma ação |
| Category | feedback |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| `title` | string | yes | — | ex.: "Nada por aqui ainda." |
| `text` | string | no | — | ex.: "Que tal registrar o primeiro gasto?" |
| `action` | ReactNode | no | — | a ação principal daquele lugar |
| `mascot` | boolean | no | true | `false` dentro de blocos com valores (FR3.3) |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | região comum; o título é um `h2` |
| Focus management | não move o foco |

---

## Valores em dinheiro (FR2.3, R-08)

- **Fonte:** todo valor usa a Atkinson Hyperlegible Next com `font-variant-numeric: tabular-nums`.
- **Plano B:** se a fonte servida não tiver algarismos tabulares, os valores de lista ficam alinhados à direita, que basta para as colunas. A fonte não muda.
- **Cores:** saída na cor do texto; entrada em sálvia com "+ " antes; valor negativo de saldo com "−" e a cor de erro. A cor nunca é o único sinal.

## Aviso de cookies e camadas fixas

- **Visual novo:** o aviso de cookies, a barra inferior, o (+) e o aviso (toast) ganham a identidade nova.
- **Ordem:** de baixo para cima, como hoje: barra, aviso de cookies, (+), toast, folhas. A folha comum (`Sheet`) assume a ordem das folhas.
