# Viabilidade e Restrições — Perguntas

Contexto já conhecido (não perguntado de novo): stack Node.js + TypeScript, Supabase (Postgres, Auth, Row Level Security) e Vercel; LGPD e moeda BRL; ~100 usuários no lançamento; sem integração bancária no MVP; você é o único decisor e o controlador dos dados como pessoa física.

## Q1. [Produto] Até onde vai a divisão de despesas proporcional à renda no MVP?

É o recurso que mais muda o tamanho do MVP. Antes, "quem deve quanto a quem" tinha ficado para depois, mas a divisão por renda entrou no núcleo.

A. Só calcula a cota de cada membro (ex.: você paga 60% e sua esposa 40% das despesas do mês)
B. Calcula a cota e mostra o saldo do mês: quem pagou a mais ou a menos e quanto falta acertar
C. Tudo de B, mais registrar o acerto feito entre os membros (ex.: "paguei R$ 350 para ela")
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Qual é a sua experiência com a stack escolhida?

Define o risco técnico e quanto tempo de aprendizado entra no prazo.

A. Já trabalho com Node.js/TypeScript e já usei Supabase e Vercel
B. Trabalho com Node.js/TypeScript, mas Supabase e/ou Vercel são novos para mim
C. A stack é nova para mim de forma geral
D. Not applicable
X. Other (please specify)

[Answer]: A

## Q3. [Arquitetura] Como as pessoas entram no produto no MVP?

Você quer um login fácil, com conta Google. Mas convidados por email podem não usar Google, então vale definir as alternativas.

A. Só conta Google
B. Conta Google, ou link de acesso enviado por email (sem senha)
C. Conta Google, ou email e senha
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q4. [Negócio] Quando o MVP precisa estar usável?

Você vai se mudar em breve e quer usar a divisão de despesas com sua esposa.

A. Em até 1 mês
B. Entre 1 e 3 meses
C. Entre 3 e 6 meses
D. Sem prazo fixo
X. Other (please specify)

[Answer]: B

## Q5. [Negócio] Quanto você aceita gastar por mês com hospedagem e serviços?

Os planos gratuitos têm limites: o gratuito do Supabase pausa projetos sem uso por uma semana, e o gratuito da Vercel (Hobby) não permite uso comercial, o que pesa quando o freemium entrar. Os planos pagos de entrada somam cerca de US$ 45/mês (Supabase Pro + Vercel Pro).

A. Só planos gratuitos até validar o produto
B. Até cerca de R$ 300/mês (planos pagos de entrada)
C. Mais do que isso, se for preciso
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q6. [Jurídico] Quem pode ver a renda informada por cada membro de um organizador?

Renda é dado pessoal sensível para os usuários, e a divisão proporcional precisa dela. Isso afeta a LGPD e a confiança dos convidados.

A. Só a própria pessoa vê o valor; os outros membros veem apenas a proporção (ex.: 60% / 40%)
B. Todos os membros do organizador veem os valores de renda
C. Cada membro escolhe se mostra o valor ou só a proporção
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Q7. [Jurídico] Onde os dados dos usuários devem ficar hospedados?

A LGPD permite guardar dados fora do Brasil desde que com salvaguardas adequadas, mas hospedar no Brasil simplifica a explicação na política de privacidade. O Supabase oferece região em São Paulo.

A. No Brasil (região de São Paulo)
B. Em qualquer região, com as salvaguardas que a LGPD exige
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q8. [Negócio] Como proteger os dados contra perda enquanto o produto roda só em planos gratuitos?

Você escolheu só planos gratuitos (Q5). O plano gratuito do Supabase não inclui backups automáticos diários (eles começam no plano Pro, cerca de US$ 25/mês). Com dados financeiros de ~100 pessoas reais, uma falha ou exclusão acidental pode apagar o histórico de todos.

A. Fico no gratuito e faço exportação/backup manual periódico (ex.: semanal) até validar
B. Uso o gratuito enquanto só eu e minha esposa usamos, e passo para o plano pago do banco de dados antes de abrir para a rede próxima
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Divisão proporcional no MVP: só calcula a cota de cada membro (ex.: 60% / 40% das despesas do mês); saldo e acerto entre membros ficam fora. [Q1]
- Experiência: você já trabalha com Node.js/TypeScript e já usou Supabase e Vercel. [Q2]
- Login: conta Google, ou email e senha. [Q3]
- Prazo: MVP usável entre 1 e 3 meses. [Q4]
- Custo: só planos gratuitos até validar o produto. [Q5]
- Renda: cada membro escolhe se mostra o valor da renda ou só a proporção. [Q6]
- Hospedagem dos dados: no Brasil (região de São Paulo). [Q7]
- Proteção contra perda: ficar no gratuito com exportação/backup manual periódico (ex.: semanal) até validar. [Q8]

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
