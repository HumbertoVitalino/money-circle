# Stack Tecnológica — money-circle

## Presente no repositório

| Tecnologia | Versão | Onde | Papel |
|---|---|---|---|
| npm (lockfile) | `lockfileVersion: 3` | `package-lock.json` | Gerenciador de pacotes; indica npm 7 ou superior |
| Node.js | `>=20.18.1` (exigência do `shadcn`) | `package-lock.json` (`engines` do pacote `shadcn`) | Runtime do ferramental; não há `.nvmrc` nem `engines` no `package.json` |
| shadcn (CLI) | 4.23.1 (`^4.23.1`) | `package.json`, `package-lock.json` | Iniciar o projeto shadcn/ui e adicionar componentes |
| Servidor MCP do shadcn | `shadcn@latest` (sem versão fixa) | `.mcp.json` | Dar a assistentes de IA acesso ao registro do shadcn |
| CSS (variáveis customizadas) | — | `design-system/Orçabeto/tokens.css`, `components/*/preview.html` | Tokens e prévias |
| JSON | — | `tokens.json`, `manifest.json` | Fonte dos tokens e manifesto |
| HTML estático | — | `components/*/preview.html` | Prévias dos componentes, sem JavaScript |
| SVG | — | `assets/Logos/*.svg` | Símbolo da marca |
| Markdown | — | READMEs e `api/` | Documentação |

Linguagens de programação escritas pela pessoa: **nenhuma** (não há `.ts`, `.tsx`, `.js`, `.sql`).

## Fontes

| Família | Fonte | Uso | Carregamento atual |
|---|---|---|---|
| `display` | Fraunces 500–600 | Títulos, nomes de organizador | Google Fonts por `<link>` nas prévias |
| `sans` | Inter 400–600 | Interface e todos os valores | Google Fonts por `<link>` nas prévias |
| `mono` | JetBrains Mono | Código e IDs técnicos | Só na pilha de fontes (não carregada) |

## Referenciado na documentação, ainda não instalado

| Tecnologia | Fonte da referência | Observação |
|---|---|---|
| shadcn/ui (componentes `Button`, `Card`, `Avatar`, `Drawer`, `Dialog`, `Tabs`, `ToggleGroup`, `Sheet`, `AlertDialog`, `Sonner`) | READMEs dos componentes | Nenhum `components.json` nem componente instalado |
| Tailwind CSS v4 | `design-system/Orçabeto/README.md:5`, `@theme inline` em `:102` | Não instalado |
| lucide (ícones) | `README.md:126`, `components/TransactionRow/README.md:5` | Não instalado |
| Next.js (`next/font/google`) | `README.md:112` ("Em projetos Next.js...") | Citado como possibilidade, não como decisão |

## Informado pela pessoa, sem evidência no código

Node.js + TypeScript, Supabase e Vercel. Nenhum `tsconfig.json`, cliente ou migração do Supabase, nem `vercel.json` existe ainda.

## Ferramentas de qualidade

Nenhuma: sem TypeScript, ESLint, Prettier, framework de testes, cobertura ou CI (ver `code-quality-assessment.md`).
