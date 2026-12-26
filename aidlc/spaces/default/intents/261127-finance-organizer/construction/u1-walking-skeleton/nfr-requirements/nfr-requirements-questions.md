# Perguntas — NFR Requirements da U1 (fatia fina)

**Entradas:**
- O desenho funcional da U1: `construction/u1-walking-skeleton/functional-design/functional-spec.md` e `rules.md`.
- Os requisitos NFR1–NFR14 de `inception/requirements-analysis/requirements.md`.
- Os contratos de `inception/contract-design/contract-summary.md`, inclusive a pergunta em aberto sobre a transação com a sessão da pessoa.
- A stack conhecida em `codekb/money-circle/technology-stack.md`: Node.js com TypeScript, Supabase e Vercel informados por você; shadcn/ui e Tailwind v4 citados pelo design system; nenhum código ainda.

**Ferramentas nesta máquina:** Node.js 24, npm 11, git e Docker 29 estão instalados.

**Por que a U1 decide a stack:** a U1 é a primeira unidade, então a stack escolhida aqui vale para as outras.

---

## Q1. [Arquitetura] Framework da aplicação web

Os casos de uso rodam no servidor com a sessão da pessoa (ADR-001), a interface usa shadcn/ui e Tailwind v4 (design system Orçabeto), e tudo é uma aplicação só na Vercel.

A. Next.js, com as telas e os casos de uso no mesmo projeto e os casos de uso rodando só no servidor (recomendado: é o framework de referência da Vercel e do shadcn/ui, e o design system já cita `next/font`)
B. React Router (antigo Remix), também com servidor e React
C. SvelteKit (exigiria trocar o shadcn/ui por outra biblioteca de componentes)
X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Como o servidor fala com o banco numa transação com a sessão da pessoa

O cliente HTTP do Supabase não abre uma transação com várias operações. Os eventos rodam na mesma transação da ação (contrato 5), e o Row Level Security precisa valer para a pessoa que pediu. Esta é a pergunta em aberto do Contract Design que bloqueia a U1.

A. Conexão direta ao Postgres do Supabase pelo pooler, só no servidor. Cada caso de uso abre uma transação, assume o papel de usuário autenticado e aplica a identidade da pessoa só dentro daquela transação, e assim o Row Level Security vale do mesmo jeito que pelo cliente do Supabase (recomendado: mantém as regras no domínio em TypeScript e dá transações de verdade)
B. Funções no banco chamadas com a sessão da pessoa, cada uma fazendo a ação e as reações numa transação (as regras passariam a ficar em parte em SQL, contra o ADR-001)
C. O cliente HTTP do Supabase, sem transação, desfazendo à mão o que já foi feito quando uma reação falha
X. Other (please specify)

[Answer]: A

## Q3. [Qualidade] Ferramentas de teste

O comando `npm run verify` precisa rodar testes de unidade, de integração com o banco (inclusive os de não membro em cada tabela) e de ponta a ponta no navegador, com o piso de 80% de cobertura de linhas.

A. Vitest para unidade e integração, com cobertura; o Supabase local (no Docker, já instalado) para os testes de integração e de Row Level Security; Playwright para ponta a ponta (recomendado: rápidos, com TypeScript direto e cobertura embutida)
B. Jest para unidade e integração, com o mesmo Supabase local e Playwright
X. Other (please specify)

[Answer]: A

## Q4. [Operação] Região das funções do servidor na Vercel

O banco de produção fica em São Paulo (`sa-east-1`, NFR6). As funções do servidor da Vercel rodam numa região padrão nos Estados Unidos, a menos que outra seja escolhida. Cada consulta faria então a viagem de ida e volta ao Brasil, e os dados pessoais passariam por lá.

A. Fixar as funções em São Paulo (`gru1`), perto do banco, e o B1 confere se o plano gratuito permite (recomendado: menos tempo de resposta para NFR1 e dados processados no Brasil)
B. Deixar a região padrão da Vercel
X. Other (please specify)

[Answer]: A

## Q5. [Segurança] Onde ficam as fontes

As fontes Fraunces e Inter vêm do Google Fonts nas prévias do design system. Carregá-las de lá envia o endereço IP de quem acessa ao Google (NFR7, pergunta em aberto dos requisitos).

A. Hospedar as fontes junto com a aplicação, baixadas no build, para que nenhum terceiro receba o acesso (recomendado)
B. Continuar carregando do Google Fonts
X. Other (please specify)

[Answer]: A

## Q6. [Operação] Onde ficam os registros de erro

Erros do servidor são registrados com hora, tipo e um identificador, sem dados pessoais nem valores (NFR13). Um serviço externo de erros recebe esses registros fora do Brasil.

A. Só os registros da própria Vercel, em formato estruturado, sem serviço externo no MVP (recomendado: nenhum terceiro novo recebe dados, NFR7)
B. Um serviço de rastreio de erros no plano gratuito, com remoção de dados pessoais antes do envio
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Framework (Q1):** Next.js, com as telas e os casos de uso no mesmo projeto. Os casos de uso rodam só no servidor, e a interface usa shadcn/ui e Tailwind v4 com os tokens do Orçabeto.
- **Banco (Q2):** conexão direta ao Postgres do Supabase pelo pooler, só no servidor.
  - Cada caso de uso abre uma transação, assume o papel de usuário autenticado e aplica a identidade da pessoa só dentro dela, e assim o Row Level Security vale para quem pediu.
  - O cliente do Supabase fica para a autenticação.
  - A credencial de conexão fica só no ambiente do servidor.
- **Testes (Q3):** Vitest para unidade e integração, com cobertura; o Supabase local no Docker para os testes de integração e de Row Level Security; Playwright para ponta a ponta. O `npm run verify` roda tipos, lint, Prettier, os três níveis de teste e o piso de 80% de cobertura de linhas.
- **Região (Q4):** as funções da Vercel ficam fixas em São Paulo (`gru1`), e o B1 confere se o plano gratuito permite. Se não permitir, você decide antes de seguir.
- **Fontes (Q5):** Fraunces e Inter hospedadas com a aplicação, baixadas no build.
- **Erros (Q6):** só os registros da Vercel, em formato estruturado, sem serviço externo.
- **Premissas, para você corrigir se quiser:**
  - **NFR1 (3 segundos):** é medido como o maior conteúdo visível em até 3 segundos no celular, com a rede 4G simulada do Lighthouse, no início e no registro rápido, em homologação.
  - **Tempo do registro:** gravar um gasto responde em até 1 segundo em 95% das vezes, medido no servidor.
  - **Sessão:** guardada em cookie seguro, só por HTTPS e inacessível ao JavaScript da página. A regra dos 30 dias sem uso chega com a U7.
  - **Versões:** Node.js 24 (a versão desta máquina) e as versões das dependências fixadas no `package-lock.json`.

- Looks correct
- Request changes

[Answer]: Looks correct
