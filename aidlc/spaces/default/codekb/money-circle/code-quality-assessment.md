# Avaliação de Qualidade — money-circle

## Resumo

O repositório está em estado pré-aplicação: não há código a testar, lintar ou implantar. A qualidade só pode ser avaliada no design system, que é bem documentado e consistente nos princípios, mas tem algumas divergências entre a fonte de tokens, o trecho sugerido para o `globals.css` e os assets, que convém resolver antes da Construção.

## Testes

| Item | Situação |
|---|---|
| Diretórios de teste | Nenhum |
| Framework de testes | Nenhum |
| Configuração de cobertura | Ausente |
| Cobertura atual | Não aplicável (sem código) |

O escopo `mvp` exige piso de 80% de cobertura de linhas e execução em CI antes do merge (regra da organização); tudo isso precisa ser criado do zero.

## Lint, formatação e tipos

Nenhum: sem ESLint, Prettier, Stylelint, `.editorconfig` nem `tsconfig.json`.

## CI/CD

Nenhum: sem `.github/workflows/`, sem `vercel.json`, sem configuração de ambientes.

## Documentação

| Documento | Qualidade |
|---|---|
| `README.md` (raiz) | Curto (2 linhas de conteúdo), em inglês; descreve a visão do produto, sem instruções de instalação ou execução |
| `design-system/Orçabeto/README.md` | Completo e em português: princípios, voz, cor com contrastes verificados, tipografia, espaço, logo, aplicação no shadcn e lista "Não faça" |
| READMEs dos componentes | Objetivos, com regras de composição e entradas do consumidor |
| `api/**` | Gerada; stubs sem props |
| `LICENSE` | Ausente |

## Dívida técnica e inconsistências

| # | Sinal | Evidência | Severidade | Recomendação |
|---|---|---|---|---|
| 1 | Seletor do tema escuro diverge | `tokens.css:39` usa `[data-theme="dark"]`; o trecho em `design-system/Orçabeto/README.md:88` usa `.dark` (convenção do shadcn) | Média | Escolher um mecanismo (o shadcn usa `.dark` por padrão) e alinhar o outro |
| 2 | Token `--gold` só existe no trecho do README | `README.md:85` e `:99` definem `--gold`; `tokens.css`/`tokens.json` têm `--gold-500`, `--gold-300` e `--gold-ink` | Média | Definir `--gold` em `tokens.json` ou trocar o trecho para `--gold-500` |
| 3 | Variante `gold` do Button com sintaxe do Tailwind v3 | `components/Button/README.md:8`: `bg-[--ink-900] text-[--gold-300] border border-[--gold-500]` | Média | No Tailwind v4, usar `bg-(--ink-900)` ou `bg-[var(--ink-900)]` |
| 4 | Cor do "c" no símbolo escuro diverge da documentação | `assets/Logos/README.md:8` diz `ink-900` (#0E1F1A); `orcabeto-mark-dark.svg:4` usa `#06110E` | Baixa | Corrigir o README ou o SVG |
| 5 | Componente `Cover` órfão | `components/Cover/preview.html` sem README e fora de `manifest.json` | Baixa | Documentar ou remover |
| 6 | Tamanho dos SVGs no manifesto difere do disco | `manifest.json` registra 509 bytes; arquivos têm 536 (tags autofechadas reescritas) | Baixa | Sem efeito visual; regenerar o manifesto se a ferramenta exigir integridade |
| 7 | `tokens.css` gerado sem script versionado | Comentário `generated from tokens.json` em `tokens.css:1` | Baixa | Versionar o gerador ou tratar o design system como somente leitura |
| 8 | Versão do shadcn sem fixação no MCP | `.mcp.json:5-7` (`shadcn@latest`) vs `package.json` (`^4.23.1`) | Média | Fixar `shadcn@4.23.1` no `.mcp.json` ou chamar o binário local |
| 9 | `package.json` incompleto | Sem `name`, `version`, `private`, `scripts`, `engines` | Baixa | Completar ao criar a aplicação; `private: true` evita publicação acidental |
| 10 | Fontes por CDN do Google | `<link>` nas prévias; `@import` em `README.md:71` | Média (LGPD) | Hospedar as fontes na aplicação (`next/font` ou arquivos locais) |
| 11 | Duplicata binária | `Orçabeto.zip` replica os 23 arquivos de `design-system/Orçabeto/` | Baixa | Remover ou adicionar ao `.gitignore`; manter uma fonte só |
| 12 | Trabalho não commitado | `.gitignore` modificado; `design-system/`, `package*.json`, `.mcp.json`, `Orçabeto.zip` não rastreados | Baixa | Commitar o que for fonte de verdade |
| 13 | Nome do repositório diferente da marca | `money-circle` vs `Orçabeto` | Informativa | Decidir o nome usado em código, domínio e documentação |
| 14 | Saída do graphify ausente | Nenhuma pasta `graphify-out/` na árvore de trabalho | Informativa | Se o grafo for usado pelos agentes, gerá-lo e decidir se entra no Git |

## Pontos fortes

- Princípios de UI claros e testáveis (uma ação `primary` por tela, no máximo um elemento dourado por tela, despesa sem vermelho, sinal sempre explícito).
- Contrastes de cor documentados nos dois temas (texto principal acima de 15:1, `input` acima de 3:1).
- Tokens com nomes do shadcn, o que reduz o trabalho de integração.
- Formatação monetária e voz do produto especificadas para pt-BR.
