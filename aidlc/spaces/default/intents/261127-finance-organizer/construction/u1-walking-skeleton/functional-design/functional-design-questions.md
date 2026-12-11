# Perguntas — Functional Design da U1 (fatia fina)

**Entradas:** a U1 em `inception/units-generation/unit-of-work.md`, as histórias US1.1, US1.5, US2.1, US3.4 e US4.8 em `inception/units-generation/unit-of-work-story-map.md` e `inception/user-stories/stories.md`, os requisitos em `inception/requirements-analysis/requirements.md`, os componentes em `inception/domain-design/components.md` e os contratos em `inception/contract-design/contract-summary.md`.

Quase tudo que a U1 faz já está decidido nas etapas anteriores. Estas perguntas cobrem só o que ainda não tem resposta. O que pode ter um padrão sensato fica como premissa no resumo, para você corrigir se quiser.

---

## Q1. [Produto] Quais são as categorias padrão

Todo organizador nasce com uma lista padrão de despesa e de receita (FR3.1), e o registro rápido mostra as 5 primeiras enquanto não há uso (AC2.7.3). As histórias citam Alimentação, Transporte, Moradia, Lazer e Saúde; as telas mostram também Mercado e Salário.

A. Despesa, nesta ordem: Alimentação, Mercado, Transporte, Moradia, Saúde, Lazer, Educação, Contas, Compras, Outras; Receita: Salário, Freelance, Rendimentos, Presentes, Outras (recomendado: cobre os exemplos das histórias e das telas, e "Outras" recebe o que não se encaixa)
B. Uma lista curta: Despesa: Alimentação, Transporte, Moradia, Saúde, Lazer, Outras; Receita: Salário, Outras
X. Other (please specify)

[Answer]: A

## Q2. [Produto] De onde vem o nome da pessoa

A pessoa tem um nome de exibição (no perfil e, mais tarde, nas listas de organizadores compartilhados), mas a tela de criar conta (T1) só pede email e senha.

A. Usar a parte do email antes do "@" como nome inicial, que a pessoa pode mudar depois no Perfil (recomendado: mantém o cadastro com dois campos)
B. Pedir "Como você quer ser chamado?" no cadastro, como terceiro campo
C. Pedir o nome no primeiro acesso, antes de mostrar o espaço pessoal
X. Other (please specify)

[Answer]: B

## Q3. [Arquitetura] A chave que evita lançamento duplicado já nasce na U1?

Tocar duas vezes em Registrar não pode criar dois lançamentos (FR2.7). A história que cuida disso (US2.6) é da U4, mas a chave de idempotência é uma coluna da tabela de lançamentos, que nasce na U1.

A. Sim: a U1 já grava cada lançamento com a chave gerada pelo formulário e recusa a repetição, e o botão fica desabilitado com "Salvando…" durante o envio; a mensagem "Não foi possível salvar" com "Tentar de novo" fica para a U4 (recomendado: a tabela não muda depois)
B. Não: a U1 só desabilita o botão durante o envio, e a chave entra com a U4
X. Other (please specify)

[Answer]: A

## Q4. [Segurança] Regra da senha

As telas assumiram "pelo menos 8 caracteres" (`mockups.md`, premissas), a confirmar.

A. Pelo menos 8 caracteres, sem outras exigências (recomendado: é o padrão comum e evita frustrar no cadastro)
B. Pelo menos 8 caracteres, com ao menos uma letra e um número
C. Pelo menos 12 caracteres
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Categorias padrão (Q1):** todo organizador nasce com estas categorias, nesta ordem:
  - **Despesa:** Alimentação, Mercado, Transporte, Moradia, Saúde, Lazer, Educação, Contas, Compras, Outras.
  - **Receita:** Salário, Freelance, Rendimentos, Presentes, Outras.

  Sem uso, o registro rápido mostra as 5 primeiras de despesa.
- **Nome (Q2):** o cadastro pede "Como você quer ser chamado?" como terceiro campo, de 1 a 60 caracteres, sem só espaços.
- **Duplicados (Q3):**
  - A U1 já grava cada lançamento com uma chave gerada pelo formulário. Um envio repetido com a mesma chave devolve o lançamento já gravado, sem criar outro.
  - O botão mostra "Salvando…" e fica desabilitado durante o envio.
  - "Tentar de novo" fica para a U4.
- **Senha (Q4):** pelo menos 8 caracteres, com ao menos uma letra e um número.
- **Premissas, para você corrigir se quiser:**
  - **Valor digitado:** "50" vira R$ 50,00. A vírgula separa os centavos. Um terceiro dígito depois da vírgula é ignorado, então 12,345 fica R$ 12,34.
  - **Limites do valor:** de R$ 0,01 a R$ 9.999.999,99. Com R$ 0,00, "Registrar" fica desabilitado com "Digite um valor".
  - **Data:** é hoje no fuso de Brasília. Na U1 não há outra data, descrição nem outro organizador.
  - **Email não confirmado:** entrar mostra "Confirme seu email para entrar." com "Reenviar link". O link e o seu prazo de validade seguem o padrão do provedor de autenticação.
  - **Erro de entrada:** um email ou uma senha errados mostram só "Email ou senha incorretos.", sem dizer qual dos dois.
  - **Espaço pessoal:** o espaço "Pessoal" é criado na primeira entrada depois da confirmação do email, tem um só membro (a pessoa, como dona) e não pode ser renomeado nem apagado na U1.
  - **Lista:** mostra o mês atual de Brasília, do mais recente ao mais antigo, agrupada por dia ("Hoje", "Ontem", "dd/mm"), 50 por vez. Cada linha traz a categoria e o valor com sinal.

- Looks correct
- Request changes

[Answer]: Looks correct
