# Descoberta de Práticas — Perguntas

Rascunho base: `team-practices.md`, `discovered-rules.md` e `evidence.md` nesta pasta. Ainda não há código de aplicação, testes, lint nem CI, então quase tudo abaixo é escolha sua, e não algo observado no repositório.

## Q1. [Desenvolvimento] Como o código entra na branch `main`?

Hoje existe só `main`, com commits feitos direto nela.

A. Por pull request no GitHub, para os testes e o preview da Vercel rodarem antes; o merge junta os commits em um só (squash)
B. Commits direto em `main`, sem pull request
C. Not yet defined
X. Other (please specify)

[Answer]: X — "devemos ter uma branch develop protegida, proteger a main, e devemos ter o fluxo feature/tarefa -> develop -> main"

## Q2. [Desenvolvimento] Construir primeiro uma fatia fina de ponta a ponta?

Um walking skeleton é uma versão mínima que funciona do começo ao fim, construída primeiro para provar que as peças se conectam antes de as funcionalidades de verdade entrarem.

A. Sim: entrar com email, registrar um gasto e vê-lo na lista, com o isolamento de dados ativo, publicado na Vercel e com o banco em São Paulo
B. Sim, e a fatia já inclui entrar com Google
C. Não: construir direto as funcionalidades, na ordem das entregas
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q3. [Desenvolvimento] Em que idioma ficam o código, os comentários e as mensagens de commit?

A interface é em português em qualquer caso.

A. Código, comentários e commits em inglês
B. Tudo em português
C. Código em inglês; comentários e commits em português
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. [Desenvolvimento] Como cuidar da formatação e do estilo do código?

A. Prettier para formatar, ESLint para regras e TypeScript em modo estrito, com o CI bloqueando o merge se falhar
B. Só o Prettier, sem bloquear o merge
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. [Qualidade] Quando os testes são escritos?

Os testes das regras de acesso (quem vê os dados de cada organizador) são os mais críticos, segundo a avaliação de viabilidade.

A. Depois de implementar cada parte, testando em seguida
B. Os testes das regras de acesso antes das regras; o resto testado depois de implementar
C. Sempre antes do código (TDD), em tudo
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q6. [Qualidade] Qual piso de cobertura de testes vale para o MVP?

O padrão para um MVP é 80% das linhas cobertas, com os testes rodando no CI antes do merge.

A. 80%, com o CI bloqueando o merge abaixo disso
B. Um piso menor, por exemplo 60%
C. Sem piso no MVP
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q7. [Operação] Quais ambientes existem, com o fluxo feature/tarefa -> develop -> main?

O plano gratuito do Supabase permite dois projetos ativos.

A. `develop` publica numa homologação com o próprio banco Supabase, e `main` publica em produção com outro banco (os dois projetos gratuitos)
B. `develop` usa só os previews da Vercel ligados a um banco local de testes; existe um único banco Supabase, o de produção
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q8. [Operação] Como uma versão chega à produção?

A. Automaticamente, a cada merge de `develop` em `main`; esse merge é a sua aprovação
B. Por uma promoção manual que você dispara depois do merge em `main`
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q9. [Segurança] Quais destas regras são inegociáveis para o projeto? (select all that apply)

As regras escolhidas passam a valer em todas as etapas. As de São Paulo e do isolamento vieram de você; as outras duas foram propostas no rascunho.

A. SEMPRE hospedar os dados dos usuários no Brasil (região de São Paulo)
B. SEMPRE isolar os dados de cada organizador por regras de acesso no banco (Row Level Security) em toda tabela
C. SEMPRE guardar dinheiro em centavos inteiros (ou decimal exato), NUNCA em ponto flutuante
D. NUNCA colocar senhas, chaves ou segredos no código ou no repositório
E. Nenhuma delas
X. Other (please specify)

[Answer]: A, B, C, D — "todas"

## Consolidated Summary Confirmation

- Fluxo de branches: `develop` e `main` protegidas; o trabalho segue feature/tarefa -> `develop` -> `main`. A branch de integração é `develop`. [Q1]
- Fatia fina primeiro: sim. Entrar com email, registrar um gasto e vê-lo na lista, com o isolamento de dados ativo, publicado na Vercel e com o banco em São Paulo. [Q2]
- Idioma: código, comentários e commits em inglês; a interface continua em português. [Q3]
- Estilo: Prettier, ESLint e TypeScript em modo estrito, com o CI bloqueando o merge se falhar. [Q4]
- Testes: escritos depois de implementar cada parte. [Q5]
- Cobertura: piso de 80%, com o CI bloqueando o merge abaixo disso. [Q6]
- Ambientes: `develop` publica numa homologação com banco Supabase próprio; `main` publica em produção com outro banco. [Q7]
- Produção: automática a cada merge de `develop` em `main`, e esse merge é a sua aprovação. [Q8]
- Regras inegociáveis: dados no Brasil (São Paulo); isolamento por Row Level Security em toda tabela; dinheiro em centavos inteiros, nunca em ponto flutuante; nunca segredos no código ou no repositório. [Q9]

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
