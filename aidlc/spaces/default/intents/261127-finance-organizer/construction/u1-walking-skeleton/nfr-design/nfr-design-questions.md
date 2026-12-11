# Perguntas — NFR Design da U1 (fatia fina)

**Entradas:**
- Os requisitos não funcionais da U1 em `construction/u1-walking-skeleton/nfr-requirements/` (performance, security, scalability, reliability, observability e tech-stack-decisions).
- O desenho funcional em `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- Os contratos em `inception/contract-design/contract-summary.md`.

**O que já está decidido:** quase todo o desenho segue direto do que foi decidido. Estas duas perguntas cobrem as escolhas que ainda são suas.

---

## Q1. [Segurança] Onde fica o limite de tentativas de entrada e cadastro

Como toda autenticação passa pelo servidor da aplicação (NFR14.1), o Supabase vê o endereço das funções da Vercel, não o de quem usa o produto. Um limite por endereço configurado só no Supabase contaria todas as pessoas juntas (revisão dos requisitos, R-07).

A. Um limite próprio no servidor da aplicação, por email e pelo endereço real de quem acessa (que a Vercel informa ao servidor), guardado numa tabela do próprio Postgres; o limite do Supabase fica como teto geral mais folgado (recomendado: sem serviço novo e com o endereço certo)
B. Um serviço externo de limites, com plano gratuito (um terceiro novo recebe o endereço e o email)
X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Como o código fala SQL com o Postgres

As tabelas e as políticas de Row Level Security nascem em arquivos SQL de migração (`tech-stack-decisions.md`). Os repositórios de cada componente precisam ler e gravar dentro da transação que aplica a identidade da pessoa.

A. Um driver Postgres simples, com as consultas escritas em SQL nos repositórios e o resultado validado em tipos TypeScript (recomendado: uma só fonte do esquema, as migrações SQL, e nada escondido entre o código e as políticas)
B. Um ORM com o esquema descrito também em TypeScript, que gera consultas tipadas (o esquema passa a existir em dois lugares)
C. Um construtor de consultas tipado, com os tipos gerados a partir do banco
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Limite de tentativas (Q1):** um limite próprio no servidor da aplicação, guardado numa tabela do Postgres, sem serviço externo.
  - **Entradas com erro:** até 5 por email a cada 15 minutos.
  - **Entradas e cadastros:** até 20 por endereço real de quem acessa a cada 15 minutos.
  - **Reenvio do link:** um a cada 60 segundos por email.
  - **Endereço real:** é o que a Vercel informa ao servidor.
  - **Supabase:** o limite do Supabase fica como teto geral mais folgado.
- **SQL (Q2):** um ORM, o Drizzle, com o esquema das tabelas descrito em TypeScript.
  - **Migrações das tabelas:** o Drizzle gera os arquivos de migração SQL, guardados na pasta que a CLI do Supabase aplica em cada ambiente.
  - **Migrações de segurança:** as políticas de Row Level Security, os papéis do banco e as funções ficam em migrações SQL escritas à mão, na mesma pasta, para serem revisadas linha a linha.
  - **Transação:** as consultas rodam dentro da transação que aplica a identidade da pessoa.
- **O que segue direto do que já foi decidido:**
  - **Identidade da pessoa:** o servidor confere a sessão no provedor de autenticação. Depois abre a transação, troca para o papel de usuário autenticado e aplica a identidade da pessoa só naquela transação.
  - **Papel de conexão:** o papel com que o servidor se conecta não ignora o Row Level Security e não é dono das tabelas.
  - **Link de confirmação:** o modelo do email aponta para uma rota da aplicação, que confirma o código no servidor (R-08).
  - **Espaço pessoal único:** o organizador guarda a pessoa dona do espaço pessoal num campo único, preenchido só no espaço pessoal. O banco garante um espaço por pessoa (achado da revisão do Functional Design).
  - **Chave contra duplicados:** compara o tipo, o valor, a categoria e o organizador. A data fica de fora, para uma nova tentativa depois da meia-noite não dar conflito.

- Looks correct
- Request changes

[Answer]: Looks correct
