# Decisões de Stack — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- A stack conhecida: `codekb/money-circle/technology-stack.md`, que não tem código ainda e cita shadcn/ui, Tailwind v4 e `next/font`.
- As restrições de `inception/requirements-analysis/requirements.md`: Node.js com TypeScript, Supabase e Vercel, em planos gratuitos.
- As decisões de `inception/domain-design/components.md` (ADR-001: regras no domínio em TypeScript, casos de uso no servidor).
- Os contratos de `inception/contract-design/contract-summary.md`: portas TypeScript, eventos na mesma transação.
- O desenho funcional da U1 em `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- As práticas da equipe (`team.md`): Prettier, ESLint, TypeScript estrito, npm, 80% de cobertura.
- As respostas Q1–Q6 de `nfr-requirements-questions.md`.

**Validade:** a stack decidida aqui vale para todas as unidades, porque elas formam uma aplicação só.

**Versões:** cada dependência entra na versão estável mais recente no começo do B1, fixada no `package-lock.json`. As versões não são escritas aqui para não envelhecerem.

## Decisões

| Camada | Escolha | Por quê | Alternativas rejeitadas |
|---|---|---|---|
| Linguagem | TypeScript em modo estrito, em todo o código | Prática da equipe; os tipos são o que quebra o CI quando um contrato muda (contrato, regras de mudança) | JavaScript sem tipos |
| Runtime | Node.js 24 local, e o runtime Node.js da Vercel para as funções | É a versão desta máquina; as funções da Vercel suportam Node.js | Edge runtime, que não abre conexão direta ao Postgres |
| Framework web | Next.js, com as telas em React e os casos de uso em código só do servidor (Q1) | Referência da Vercel e do shadcn/ui; telas e servidor num projeto só, como o Units Generation decidiu | React Router; SvelteKit, que trocaria o shadcn/ui |
| Interface | shadcn/ui sobre Tailwind CSS v4, com os tokens do Orçabeto; ícones lucide | Design system Orçabeto (`components.md`, UiKit) | Biblioteca de componentes pronta, que não segue o Orçabeto |
| Fontes | Fraunces e Inter servidas pela aplicação, baixadas no build (Q5) | Nenhum terceiro recebe o acesso (NFR7.3) | Google Fonts por CDN |
| Autenticação | Supabase Auth com email e senha, usado só no servidor pelo pacote oficial do Supabase para renderização no servidor. Cadastro, entrada, confirmação e renovação da sessão rodam em código do servidor, que grava os cookies como só HTTP; o navegador não usa cliente de autenticação (NFR14.1) | Requisito do projeto; o servidor no controle dos cookies garante que o JavaScript da página não lê a sessão | Autenticação própria; cliente de autenticação no navegador, que grava cookies legíveis pelo JavaScript |
| Envio de email | Um provedor de envio próprio, configurado como servidor de email do Supabase Auth, escolhido por você no B1 e reaproveitado pela U3 (NFR7.5) | O envio embutido do Supabase no plano gratuito não comporta os cadastros do lançamento | Envio embutido do Supabase |
| Acesso a dados | Driver Postgres no servidor, ligado ao pooler do Supabase em modo de transação. Cada caso de uso abre uma transação, assume o papel `authenticated` e aplica a identidade da pessoa só nela (Q2) | Transações de verdade para as reações (contrato 5) com o Row Level Security valendo para a pessoa | Funções no banco (regras em SQL, contra o ADR-001); cliente HTTP sem transação |
| Migrações | Arquivos SQL de migração versionados no repositório e aplicados pela CLI do Supabase, no banco local, em homologação e em produção | Os mesmos arquivos criam as tabelas e as políticas de Row Level Security em todos os ambientes | Mudanças feitas à mão no painel |
| Validação de entrada | Esquemas de validação nos limites do servidor (dados vindos do navegador), antes do domínio | Guarda da Construção: validar toda entrada nos limites | Confiar só na validação da tela |
| Testes de unidade e integração | Vitest com cobertura de linhas (Q3) | Roda TypeScript direto e tem cobertura embutida | Jest |
| Banco nos testes | Supabase local na CLI, rodando no Docker (instalado nesta máquina) | Os testes de Row Level Security e de não membro rodam contra o mesmo Postgres e as mesmas políticas | Banco em memória, que não tem Row Level Security |
| Ponta a ponta | Playwright, com a verificação automática de acessibilidade do axe | Roda a demonstração da fatia fina no navegador e confere WCAG AA (NFR8.1) | Cypress |
| Registro de erros | Registrador próprio que escreve JSON estruturado na saída padrão, lido pelos registros da Vercel (Q6) | Nenhum terceiro novo; os campos permitidos ficam fixos (NFR13.1) | Serviço externo de erros |
| Qualidade | Prettier, ESLint (com as regras de TypeScript e do Next.js) e a verificação de tipos | Prática da equipe | — |
| Publicação | Vercel, com funções em `gru1`: homologação a partir de `develop` e produção a partir de `main` (Q4) | Prática da equipe e NFR6 | — |
| Pacotes | npm | Prática da equipe | — |

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR8.1 | As telas da U1 atendem WCAG 2.1 AA: campos com rótulo, erros ligados ao campo, foco visível, uso completo por teclado, contraste conferido e sinal "−" além da cor. | A verificação do axe no Playwright não acha violação AA nas telas da U1; um teste percorre o cadastro, a entrada e o registro só com o teclado. | NFR8 |
| NFR11.1 | Cobertura de pelo menos 80% das linhas, com formatação, lint e verificação de tipos sem erro. O CI bloqueia o merge quando algum falha, e o piso nunca é reduzido. | O `npm run verify` falha abaixo de 80% ou com qualquer erro. | NFR11, `team.md` |
| NFR11.2 | O `npm run verify` roda, nesta ordem: verificação de tipos, lint, conferência de formatação, testes de unidade, testes de integração contra o Supabase local, testes ponta a ponta e o limite de cobertura. | O comando existe no `package.json` e passa num repositório recém-clonado com o Docker ligado. | NFR11, `delivery-planning` Q7 |
| NFR11.4 | Existe uma pipeline de CI que roda o `npm run verify` em todo pull request para `develop` e `main`. O desenho da pipeline é da etapa de CI. | Fora da U1; registrado aqui para o `npm run verify` caber nela. | NFR11 |

## Consequências

- **Docker obrigatório:** é preciso o Docker ligado para rodar o `npm run verify` completo, por causa do Supabase local. Isso vale nesta máquina e no CI.
- **Duas conexões ao banco:** o Supabase Auth continua usando o cliente do Supabase, e os dados usam a conexão direta. O NFR Design define como a identidade da sessão chega à transação.
- **Região das funções:** se a Vercel do plano gratuito não aceitar `gru1`, as metas de NFR1.3 são medidas de novo (`performance-requirements.md`).
