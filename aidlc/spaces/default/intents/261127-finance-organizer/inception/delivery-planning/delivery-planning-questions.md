# Perguntas — Delivery Planning

**Entradas:**
- Requisitos e histórias: `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md` e `inception/refined-mockups/mockups.md`.
- Componentes: `inception/domain-design/components.md`.
- Unidades: `inception/units-generation/unit-of-work.md`, `unit-of-work-dependency.md` e `unit-of-work-story-map.md` (U1–U7).
- Contratos: `inception/contract-design/contract-summary.md`, com 7 perguntas em aberto.
- Práticas da equipe: `inception/practices-discovery/team-practices.md`:
  - fatia fina primeiro, seguindo a primeira entrega do escopo, "Controle pessoal";
  - projeto solo;
  - `develop` e `main` protegidas;
  - Vercel e Supabase em planos gratuitos.

**Bolt:** é uma passada de construção sobre um pedaço do trabalho (uma ou mais unidades), que termina em algo que roda, com testes e com a sua aprovação.

**Fatia fina (walking skeleton):** é o primeiro Bolt, a menor fatia de ponta a ponta que prova que as peças se conectam. Ela já está decidida: é a U1.

**Ordens possíveis:** as dependências do Units Generation permitem várias ordens depois da U1. Esta etapa escolhe uma delas e explica por quê.

**Como a Construção está configurada hoje:**
- uma unidade de cada vez, do desenho ao código;
- uma de cada vez, sem trabalho em paralelo;
- uma aprovação sua ao fim de cada unidade.

---

## Q1. [Produto] O que entregar logo depois da fatia fina

**Por que importa:** depois da U1 há duas linhas de trabalho.
- **Controle pessoal:** U2 Categorias, U4 Registro completo e U5 Resumo. É a primeira entrega do escopo, segundo as práticas da equipe.
- **Compartilhado:** U3 Organizadores e U6 Divisão. É onde estão os maiores riscos do produto: o isolamento entre membros e a privacidade da renda.

**Opções:**

A. Valor primeiro: fechar o Controle pessoal, depois o compartilhado e por fim a conta (U1, U2, U4, U5, U3, U6, U7), na ordem da sequência do escopo (recomendado: cada entrega já é usável sozinha por você)
B. Risco primeiro: logo após a fatia fina, organizadores e divisão, e depois o Controle pessoal (U1, U3, U4, U6, U2, U5, U7)
C. Uma pontuação formal (WSJF: valor, urgência e redução de risco divididos pelo tamanho) para cada unidade, com os pesos que você escolher
X. Other (please specify)

[Answer]: A

## Q2. [Entrega] Tamanho de cada Bolt

**Por que importa:** a Construção sempre roda unidade por unidade, então um Bolt com várias unidades só muda o que conta como "pronto" e o que você aprova junto. A U4 é a maior (XL, 13 histórias), e a revisão do Units Generation sugeriu dividi-la (R-02 daquela revisão). Dividi-la de fato exigiria voltar ao Units Generation.

**Opções:**

A. Um Bolt por unidade, sete ao todo (recomendado: cada Bolt termina com uma unidade verificada, e a U4 fica como está)
B. Juntar unidades pequenas e próximas no mesmo Bolt, como U2 com U5
C. Voltar ao Units Generation para dividir a U4 em duas ou três unidades antes de planejar
X. Other (please specify)

[Answer]: A

## Q3. [Entrega] Um Bolt de cada vez ou vários ao mesmo tempo

**Por que importa:** U2, U3 e U4 não dependem umas das outras, e U5 e U6 também não. Fazê-las ao mesmo tempo é possível, mas cada uma roda numa cópia própria do projeto. O ganho é pequeno num projeto solo, e os conflitos nos mesmos arquivos de tela crescem (R-06 do Units Generation).

**Opções:**

A. Um de cada vez, na ordem do plano, com a sua aprovação ao fim de cada unidade, como a Construção já está configurada (recomendado: um projeto solo revisa melhor uma coisa por vez)
B. Construir em paralelo as unidades independentes, juntando o trabalho delas em `develop` no fim de cada grupo
X. Other (please specify)

[Answer]: A

## Q4. [Produto] Quem escreve a política de privacidade e os termos de uso

**Por que importa:** a U7 precisa dos textos da política e dos termos para registrar o aceite com versão (FR9.3), e a tela "Privacidade e dados" mostra o email para pedidos e o prazo de resposta (FR9.4). Ninguém de fora cria conta antes da U7 (Q10 do Units Generation), então esses textos são o que libera o produto para outras pessoas.

**Opções:**

A. Você escreve os textos, que precisam estar prontos quando a U7 começar
B. A U7 usa um texto provisório marcado como rascunho, que vale só em homologação, e a troca pelo texto final é condição para publicar em produção
C. Você contrata uma revisão jurídica, cujo prazo vira uma dependência externa da U7
X. Other (please specify)

[Answer]: A

## Q5. [Entrega] O que mais preocupa você nesta construção (select all that apply)

**Por que importa:** o que preocupa mais ganha uma conferência cedo, dentro do primeiro Bolt em que aparece.

**Opções:**

A. Abrir uma transação no banco com a sessão da pessoa, que o cliente HTTP do Supabase não oferece e que bloqueia a U1 (pergunta em aberto do Contract Design)
B. O isolamento entre membros de um organizador compartilhado (U3)
C. A privacidade da renda e o único acesso restrito a ela (U6)
D. Os limites dos planos gratuitos: pausa por inatividade, envio de email, região das funções e tempo máximo de execução
X. Other (please specify)

[Answer]: A, B, C, D

## Q6. [Qualidade] Como a fatia fina prova que funciona

**Por que importa:** a fatia fina só é aprovada depois de uma demonstração e de uma conferência integrada de verdade, não só de uma revisão de documentos.

**Opções:**

A. Demonstração em homologação na Vercel: criar conta com email, confirmar o email, ver o espaço "Pessoal" vazio, registrar R$ 50,00 em Alimentação e vê-lo no topo da lista. A conferência roda os testes automatizados (de unidade, de integração com um banco Supabase local e de não membro) e um teste de ponta a ponta no navegador (recomendado)
B. Só a demonstração manual em homologação
X. Other (please specify)

[Answer]: A

## Q7. [Qualidade] O comando que confere cada unidade pronta

**Por que importa:** ao fim de cada unidade, um comando do projeto roda as conferências (tipos, lint, testes com o piso de 80% de cobertura e o teste de ponta a ponta). O projeto ainda não tem código nem scripts; o `package.json` de hoje só traz o `shadcn`.

**Opções:**

A. Fixar já o comando `npm run verify`, que a U1 cria como um script que roda tipos, lint, testes com cobertura e o teste de ponta a ponta; a sua aprovação do comando vem numa pergunta separada (recomendado: todas as unidades usam a mesma conferência desde a primeira)
B. Deixar para decidir no primeiro checkpoint, quando a U1 terminar
X. Other (please specify)

[Answer]: A

## Q8. [Produto] Corrigir a ordem "valor primeiro" escolhida em Q1

**O que está errado:** a ordem da opção A de Q1 (U1, U2, U4, U5, U3, U6, U7) não respeita as dependências. A U5 (Resumo e exportação) depende da U3 (Organizadores), por causa do saldo de cada organizador no seletor e da exportação de vários organizadores (`unit-of-work-dependency.md`). Por isso, o Resumo não pode vir antes dos organizadores compartilhados.

**Opções:**

A. U1, U2, U4, U3, U5, U6, U7: os organizadores entram antes do Resumo, e o Controle pessoal só fica completo, com o Resumo, depois da U3 (recomendado: mantém as unidades aprovadas e o valor pessoal o mais cedo possível)
B. Voltar ao Units Generation para tirar da U5 a dependência da U3, levando o saldo no seletor e a exportação de vários organizadores para outra unidade, e então seguir U1, U2, U4, U5, U3, U6, U7
C. U1, U2, U4, U3, U6, U5, U7: o Resumo fica depois da divisão
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Ordem (Q1, Q8):** valor primeiro, respeitando as dependências: U1, U2, U4, U3, U5, U6, U7. O Controle pessoal fica completo, com o Resumo, depois da U3.
- **Tamanho (Q2):** um Bolt por unidade, sete ao todo. A U4 continua inteira.
- **Execução (Q3):** um Bolt de cada vez, na ordem do plano, com a sua aprovação ao fim de cada unidade. Fica como está configurado: unidade por unidade, em série, com checkpoints.
- **Política e termos (Q4):** você escreve os textos, que precisam estar prontos quando a U7 começar.
- **Riscos que ganham conferência cedo (Q5):**
  - **Transação com a sessão da pessoa:** conferida na U1, antes de qualquer outra parte.
  - **Limites dos planos gratuitos:** conferidos na U1, para o banco, a região e o tempo de execução, e na U3, para o envio de email.
  - **Isolamento entre membros:** conferido na U3.
  - **Privacidade da renda:** conferida na U6.
- **Prova da fatia fina (Q6):**
  - **Demonstração em homologação:** criar conta com email, confirmar, ver o "Pessoal" vazio, registrar R$ 50,00 em Alimentação e vê-lo no topo da lista.
  - **Conferência:** testes de unidade, de integração com um banco Supabase local, de não membro e de ponta a ponta no navegador.
- **Comando de conferência (Q7):** `npm run verify`, que a U1 cria. A aprovação do comando vem numa pergunta separada, depois deste resumo.

- Looks correct
- Request changes

[Answer]: Looks correct
