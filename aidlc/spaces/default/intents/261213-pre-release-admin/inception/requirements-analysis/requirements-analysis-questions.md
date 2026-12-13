# Perguntas: ajustes antes da primeira subida e painel administrativo

O que já está decidido, sem pergunta:

- **(A)** `/cartoes` e `/investimentos` entram na lista de rotas protegidas do `proxy`, com o teste que o `/vr-va` já tem.
- **(D)** um link "Enviar sugestão ou relatar problema" no Perfil, que abre um email.
- Nenhum dado de uma pessoa sai do banco para o painel: só números agregados.

As perguntas cobrem o que o mapa do código deixou em aberto.

## Pergunta 1: quem é administrador e como o painel lê os números

Hoje não existe administrador. O app só lê o banco pela transação da pessoa, com Row Level Security, ou por uma lista fechada de funções, e nenhum dos dois lê dados de várias pessoas.

A. Uma tabela `private.admin` com quem é administrador, cadastrado à mão por SQL em cada ambiente. O painel chama uma função restrita do banco que confere se quem pede está nessa tabela e devolve só contagens. Quem não é administrador recebe "página não encontrada".
B. Uma variável de ambiente `ADMIN_EMAILS` na Vercel, conferida no servidor, mais a mesma função restrita que devolve só contagens. Trocar o administrador é trocar a variável e publicar de novo.
C. Sem tela no app: um relatório diário, rodado pelo GitHub Actions como os indicadores, que manda os números por email.
X. Other (please specify)

[Answer]: A

## Pergunta 2: o que o painel mostra

A. Funil, uso e saúde técnica:
   - **funil:** cadastros enviados, contas ativadas, aceites, organizadores compartilhados criados, convites enviados e aceitos, e pessoas com o primeiro gasto;
   - **uso:** pessoas ativas em 7 e 30 dias, gastos registrados por dia, e quantos usam cartões, caixinhas e VR/VA;
   - **saúde técnica:** erros inesperados e tempo de registro do dia anterior, e a última execução das tarefas agendadas.
B. Só o funil.
C. Funil e uso, sem a saúde técnica, que continua no `indicators.yml`.
X. Other (please specify)

[Answer]: A

## Pergunta 3: guardar a história dos números

O banco apaga parte do passado: convites aceitos somem, a exclusão de conta apaga aceites e perfil, e contas não ativadas somem em 7 dias. Contar nas tabelas de hoje mostra só o que sobrou.

A. Uma tarefa agendada do banco guarda, uma vez por dia, só os números do dia anterior numa tabela `private.*`, sem nenhuma pessoa. O painel mostra os totais de agora e a série dos últimos 30 e 90 dias. A série começa no dia em que a tarefa entrar no ar.
B. Só os totais de agora, contados na hora, sem série.
X. Other (please specify)

[Answer]: A

## Pergunta 4: os números do funil no `indicators.yml` (item B)

Hoje o `indicators.yml` só roda em produção e falha, mandando email, quando há alerta técnico.

A. Os números do funil ficam só no painel. O `indicators.yml` continua só técnico, e a falha dele continua querendo dizer "problema".
B. Além do painel, o `indicators.yml` escreve os números do dia no resumo da execução, sem nunca falhar por causa deles.
X. Other (please specify)

[Answer]: A

## Pergunta 5: a frase do preço (item C)

Hoje a página diz "Grátis. Sem cartão de crédito." e o "Quanto custa?" responde "Nada. O Orçabeto é grátis, como dizem os termos de uso em vigor". Os termos `2026-12-v1` dizem "sem custo".

A. Passa a dizer "Grátis durante o lançamento. Sem cartão de crédito." e o "Quanto custa?" responde que agora não custa nada e que, se um dia houver plano pago, você fica sabendo antes e nada muda sem o seu aceite. Os termos não mudam agora, porque "sem custo" continua verdade; uma cobrança futura exigirá termos novos de qualquer jeito.
B. Deixar "Grátis" como está.
C. Mudar a página e lançar já uma versão nova dos termos, que fala de um plano pago no futuro.
X. Other (please specify)

[Answer]: A

## Pergunta 6: a frase dos dados no Brasil (item C)

Hoje a página diz "Os dados ficam no Brasil" e "Grátis, sem anúncios e com os dados guardados no Brasil" (descrição e imagem de compartilhamento). A política v3 diz que o Brevo processa os emails na União Europeia.

A. Trocar por "Seus dados financeiros ficam guardados no Brasil, na região de São Paulo" na seção de privacidade e no FAQ. A descrição curta e a imagem passam a dizer "dados financeiros guardados no Brasil".
B. Deixar como está.
X. Other (please specify)

[Answer]: A

## Pergunta 7: o email do link "Enviar sugestão ou relatar problema" (item D)

Hoje o email de contato mostrado em "Privacidade e dados" vem da variável `PRIVACY_CONTACT_EMAIL`.

A. Usar `contato@orcabeto.com.br` fixo no código. Não é segredo, e o encaminhamento já está ativo. O assunto já vem preenchido ("Sugestão ou problema no Orçabeto").
B. Reaproveitar `PRIVACY_CONTACT_EMAIL`.
C. Uma variável nova, `FEEDBACK_EMAIL`, por ambiente.
X. Other (please specify)

[Answer]: A
