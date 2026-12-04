# Dependências — money-circle

## Dependências diretas

| Pacote | Faixa declarada | Resolvida | Tipo | Licença | Fonte |
|---|---|---|---|---|---|
| `shadcn` | `^4.23.1` | 4.23.1 | devDependency | MIT | `package.json:3`, `package-lock.json:2577` |

Não há `dependencies` de execução. O `package.json` não declara `name`, `version`, `private`, `scripts` nem `engines`.

## Dependências transitivas

O lockfile (`lockfileVersion: 3`) registra 227 entradas `node_modules/*`, todas puxadas pelo `shadcn` e marcadas `"dev": true`. Dependências diretas do `shadcn` com versão resolvida conferida:

| Pacote | Versão resolvida | Para que o CLI usa |
|---|---|---|
| `@babel/core` | 7.29.13 | Transformar código de componentes |
| `ts-morph` | 28.0.0 | Editar arquivos TypeScript do projeto |
| `zod` | 4.6.7 | Validar o registro e a configuração |
| `commander` | 14.0.3 | Linha de comando |
| `execa` | 9.6.1 | Executar instaladores de pacotes |
| `postcss` | 8.5.33 | Editar CSS (`globals.css`) |
| `@dotenvx/dotenvx` | 1.75.1 | Ler variáveis de ambiente |
| `@modelcontextprotocol/server` | 2.4.0 | Servidor MCP (`shadcn mcp`) |
| `@shadcn/registry` | 0.2.2 | Cliente do registro de componentes |
| `undici` | 7.30.2 | Cliente HTTP |

O CLI exige Node `>=20.18.1`. A árvore transitiva só existe na máquina de desenvolvimento; nada dela vai para um build de produção, porque não há build.

## Dependências não gerenciadas pelo npm

| Dependência | Onde | Fixação | Risco |
|---|---|---|---|
| `shadcn@latest` via `npx` | `.mcp.json:5-7` | Nenhuma (`latest`) | Cada sessão pode baixar uma versão diferente da do `package.json`; risco de cadeia de suprimentos e de comportamento divergente |
| Google Fonts (Fraunces, Inter) | `<link>` nas prévias; `@import` no trecho de `design-system/Orçabeto/README.md:71` | URL sem versão | Dependência de CDN externo; envio do IP do visitante ao Google (LGPD) se usado na aplicação |

## Dependências internas

Não há pacotes internos nem workspaces. As relações internas são entre arquivos do design system:

| De | Para | Natureza |
|---|---|---|
| `tokens.css` | `tokens.json` | Gerado a partir dele (sem script no repositório) |
| `components/*/preview.html` | `tokens.css` | Consomem as variáveis CSS (injetadas pela ferramenta de prévia, sem `<link>`) |
| `api/**/*.md` | `manifest.json`, READMEs | Gerados pela ferramenta de design system |
| `manifest.json` | `assets/Logos/*.svg`, READMEs dos componentes | Lista e armazena |
| `Orçabeto.zip` | `design-system/Orçabeto/` | Cópia integral |

## Dependências previstas (não instaladas)

Segundo a pessoa e o design system: TypeScript, Supabase, Vercel, Tailwind CSS v4, componentes shadcn/ui (e seus primitivos), lucide, Sonner e, possivelmente, Next.js. Nenhuma está no `package.json`.
