# Fluxos do Usuário — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `ideation/intent-capture/intent-statement.md`, `ideation/scope-definition/scope-document.md`, `ideation/scope-definition/intent-backlog.md`, `wireframes.md` e as respostas Q1–Q7 em `rough-mockups-questions.md`.

As telas citadas (W1–W9) estão em `wireframes.md`.

## Fluxo principal (caminho feliz)

```
[W1 Entrar] --Google ou email--> [W2 Espaco pessoal]
                                      |
                                      | toca (+)
                                      v
                                 [W3 Registro rapido]
                                      | valor + categoria + Registrar
                                      v
                                 [W2] "Gasto registrado." (Desfazer)
                                      |
                                      | seletor no topo
                                      v
                                 [W4 Organizadores] --Criar "Casa"-->
                                 [W8 Membros] --Convidar Ana-->
                                 Ana aceita o convite (F3)
                                      |
                                      v
                                 [W7 Informar renda] (cada um)
                                      |
                                      v
                                 [W6 Divisao] cota de cada um
```

<!-- Text fallback: A pessoa entra (W1) e cai no espaço pessoal (W2). Ela toca em + para abrir o registro rápido (W3), informa valor e categoria, registra e volta ao W2 com a confirmação. Pelo seletor no topo (W4) cria o organizador Casa, convida Ana na aba Membros (W8), Ana aceita, cada um informa a renda do mês (W7) e a aba Divisão (W6) mostra a cota de cada um. -->

## F1. Registrar um gasto em menos de 10 segundos

- **Pessoa:** qualquer usuário.
- **Gatilho:** acabou de gastar, por exemplo no mercado.
- **Passos:**
  1. Em qualquer tela, toca em (+). O registro rápido (W3) abre com o teclado numérico.
  2. Digita o valor. "Saída", "Hoje" e o último organizador usado já vêm preenchidos.
  3. Toca na categoria (as 5 mais usadas aparecem primeiro).
  4. Toca em Registrar. O painel fecha e aparece "Gasto registrado." com "Desfazer".
- **Resultado:** o lançamento aparece no topo da lista e o saldo do mês é atualizado.
- **Caminhos de erro:**
  - Valor zero: Registrar fica desabilitado, com a dica "Digite um valor".
  - Sem conexão: "Não foi possível salvar. Seu lançamento continua aqui." O botão "Tentar de novo" mantém tudo o que foi digitado.
  - Registrou errado: "Desfazer" no aviso; depois disso, a pessoa edita ou exclui o lançamento na lista.
- **Origem:** IB-02, meta de menos de 10 segundos (`intent-statement.md`).

## F2. Registrar uma compra parcelada ou um gasto recorrente

- **Pessoa:** qualquer usuário.
- **Passos:**
  1. No registro rápido (W3), toca em "Mais opções".
  2. Para parcelar, escolhe o número de parcelas (ex.: 10x). Aparece "10 parcelas de R$ 150,00, de nov/2026 a ago/2027".
  3. Para repetir todo mês, marca "Repetir todo mês" (ex.: aluguel).
  4. Toca em Registrar.
- **Resultado:** cada parcela aparece no seu mês como "3/10". O recorrente aparece em cada mês marcado como "recorrente".
- **Caminhos de erro:**
  - Valor que não divide em centavos iguais: a última parcela absorve a diferença, e a linha de prévia mostra isso.
  - A pessoa quer parar de repetir: em Perfil > Lançamentos recorrentes, encerra a partir de um mês.
- **Origem:** IB-04, IB-05.

## F3. Criar um organizador e convidar alguém

- **Pessoa:** quem cria o organizador (ex.: você).
- **Passos:**
  1. Toca no seletor no topo (W4) e em "Criar organizador". Digita "Casa".
  2. Na aba Membros (W8), toca em "Convidar alguém" e digita o email da Ana.
  3. Ana recebe um email com o link do convite.
  4. Ana abre o link e entra com Google ou cria conta com email e senha (W1, mostrando "Você convidou Ana para Casa").
  5. Ana passa a ver o organizador "Casa" no seletor dela.
- **Resultado:** a aba Membros mostra "Você e Ana organizam este espaço.", e a aba Divisão passa a aparecer.
- **Caminhos de erro:**
  - Email inválido: mensagem abaixo do campo.
  - O convite não chega: o convite pendente tem "Reenviar".
  - O link expirou ou foi cancelado: "Este convite não está mais válido. Peça um novo para quem convidou você."
  - Ana entra com outro email: o convite fica pendente, e a tela avisa para qual email ele foi enviado.
- **Origem:** IB-07, IB-08.

## F4. Dividir as despesas da casa pela renda

- **Pessoas:** você e Ana no organizador "Casa".
- **Passos:**
  1. Cada um abre a aba Divisão (W6). Sem renda informada, aparece W6b.
  2. Cada um toca em "Informar minha renda" (W7), digita a renda do mês e escolhe o que os outros veem (o padrão é "Só a proporção"). Com 2 membros, aparece o aviso de que o outro pode calcular sua renda a partir da proporção.
  3. Durante o mês, os gastos registrados na Casa entram como "Dividida" por padrão. Quem registra pode trocar para "Individual".
  4. Com as duas rendas do mês informadas, a aba Divisão mostra a proporção (ex.: 60% / 40%) e a cota de cada um nas despesas divididas.
- **Resultado:** vocês sabem quanto cada um deve pagar das despesas da casa no mês, sem planilha.
- **Caminhos de erro:**
  - Falta a renda de alguém: W6b avisa de quem é a renda que falta, sem mostrar a cota.
  - Renda de um mês passado alterada: aviso de que as cotas daquele mês vão mudar.
  - Nenhuma despesa dividida: "Nenhuma despesa dividida neste mês."
- **Métrica ligada:** vocês dois fecham as despesas da casa com a divisão por 2 meses seguidos (`scope-document.md`).
- **Origem:** IB-09 a IB-11.

## F5. Exportar meus dados ou excluir minha conta

- **Pessoa:** qualquer usuário.
- **Passos:**
  1. Perfil (W9) > "Exportar meus dados (CSV)" baixa um arquivo com os lançamentos dos organizadores de que a pessoa participa.
  2. Perfil > "Excluir minha conta" mostra o que será apagado e pede para digitar "EXCLUIR".
- **Resultado:** o arquivo é baixado, ou a conta é apagada e a pessoa sai do produto.
- **Caminhos de erro:**
  - Erro na exportação: "Não foi possível gerar o arquivo. Tentar de novo."
  - A pessoa é a única dona de um organizador compartilhado: antes de excluir, o produto pede para passar a posse a outro membro ou encerrar o organizador.
- **Origem:** IB-12, IB-13 (LGPD).

## Assumptions & Open Questions

- [assumption] Os gastos registrados num organizador compartilhado entram como "Dividida" por padrão, e quem registra pode trocar para "Individual".
- [assumption] Na compra parcelada, a última parcela absorve a diferença de centavos.
- [assumption] Antes de excluir a conta, a única dona de um organizador compartilhado precisa passar a posse a outro membro ou encerrar o organizador.
