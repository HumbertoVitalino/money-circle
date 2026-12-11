# Telas Refinadas — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- Etapas anteriores: `ideation/rough-mockups/wireframes.md` (W1–W9) e `ideation/rough-mockups/user-flow.md` (F1–F5).
- Histórias e requisitos: `inception/user-stories/stories.md` (US1.1–US6.3) e `inception/requirements-analysis/requirements.md`.
- Práticas da equipe: `inception/practices-discovery/team-practices.md`, com a interface em português e valores em BRL.
- Design system Orçabeto, em `design-system/Orçabeto/`.
- Respostas Q1–Q5 em `refined-mockups-questions.md`.

**Decisões desta etapa:**
- A edição acontece numa tela própria (Q1).
- O produto tem tema claro e escuro, seguindo o aparelho (Q2).
- No computador, o layout fica numa coluna central de até 480 px, e o registro rápido abre como janela (Q3).
- As abas ficam no topo (Q4).
- Os gráficos são de barras, com os valores escritos (Q5).

Os desenhos usam só caracteres ASCII, então os textos nas caixas aparecem sem acento. Os textos finais da interface têm acentuação completa, conforme as tabelas de cada tela. Tokens, componentes e contrastes estão em `design-system-mapping.md`, e o comportamento de cada componente está em `interaction-spec.md`.

## Regras visuais gerais

- **Superfície:** o fundo da página usa `background` (marfim no tema claro, verde-negro no escuro). Cartões, diálogos e linhas usam `card`.
- **Números:** o saldo usa `amount-xl` e as linhas usam `amount`, sempre com algarismos tabulares e alinhados à direita. Entrada é `+ R$` em `income`. Saída é `− R$` (sinal U+2212) em `expense`, nunca em vermelho. O formato é `R$ 1.234,56`.
- **Títulos:** o nome do organizador e o mês usam Fraunces (`display-lg` e `display-md`). O resto da interface usa Inter. Fraunces nunca aparece abaixo de 24 px.
- **Ações:** uma ação `primary` por tela, ocupando a largura toda no celular. Ações destrutivas usam o estilo `destructive` contornado e pedem confirmação.
- **Ouro:** no máximo um elemento dourado por tela. No MVP não há metas nem premium, então o ouro aparece só no símbolo.
- **Espaço:** margem lateral `space-6` no celular, `space-8` entre seções, cartões com `radius-lg`.
- **Ícones:** de traço (lucide) em `muted-foreground`. Nada de emoji.
- **Computador (a partir de 768 px):** a mesma coluna, centralizada, com até 480 px. O registro rápido abre como janela centrada em vez de subir de baixo. Não há uma segunda coluna (Q3).

## Navegação

- **Topo:** seletor de organizador à esquerda (W4) e Perfil à direita.
- **Dentro de um organizador:** as abas Lançamentos | Resumo | Divisão | Membros ficam logo abaixo do seletor (Q4). No espaço pessoal aparecem só Lançamentos e Resumo. A aba Divisão aparece apenas com 2 ou mais membros (FR8.9).
- **Botão flutuante (+):** aparece em todas as telas do organizador e abre o registro rápido (W3).
- **Tela de edição:** abre por cima da lista, com "< Voltar" no topo (Q1).

## Telas

### T1. Entrar e criar conta (W1 refinada) — US1.1, US1.2, US1.6

- Lockup do símbolo com o nome em Fraunces 600, seguido do slogan em `body`.
- "Entrar com Google" no estilo `outline` (secundária). "Entrar" é a ação `primary`.
- "Criar conta" leva aos mesmos campos, mais a caixa "Li e aceito a política de privacidade e os termos de uso". Os dois documentos abrem numa tela de leitura com "< Voltar", sem perder o que já foi digitado (AC1.6.1).
- **Validação:**
  - email malformado mostra "Digite um email válido";
  - senha com menos de 8 caracteres mostra "A senha precisa ter pelo menos 8 caracteres".

  As duas mensagens aparecem abaixo do campo quando a pessoa sai dele.
- **Email não confirmado:** "Confirme seu email para entrar." com o botão "Reenviar link" (AC1.1.2).
- **Convite:** acima dos botões aparece a faixa `accent` com "Rafa convidou você para Casa".

### T2. Recuperar senha — US1.3

```
+------------------------------------+
| < Voltar                Nova senha |
|                                    |
| Escolha uma nova senha para        |
| seu@email.com                      |
|                                    |
| Nova senha                         |
| [______________________________]   |
| Minimo de 8 caracteres             |
|                                    |
| [ Salvar senha ]                   |
+------------------------------------+
```

- Antes desta tela, "Esqueci a senha" pede o email e confirma com "Se este email tiver conta, você vai receber um link." A mensagem não revela se a conta existe.
- Quando o link já foi usado, aparece "Este link já foi usado. Peça outro." (AC1.3.2).

### T3. Início: espaço pessoal (W2 refinada) — US1.5, US3.1, US3.4

- O topo usa o componente BalanceCard: nome "Pessoal" em `display-lg`, saldo do mês em `amount-xl` e entradas e saídas em `amount`. O espaço pessoal não tem avatares.
- Abaixo vêm os últimos lançamentos, no componente TransactionRow, sem autor, porque o organizador é pessoal.
- O vazio mostra "Nenhum lançamento ainda. Toque em + para registrar o primeiro." (AC1.5.1).
- Enquanto carrega, o saldo e 3 linhas aparecem como blocos `muted` pulsando. Com `prefers-reduced-motion`, os blocos ficam sem pulsar.

### T4. Registro rápido (W3 refinada) — US2.1 a US2.4, US2.7, US2.9, US2.12, US5.3

- Usa o componente QuickAdd. No celular abre de baixo para cima; no computador, como janela centrada.
- **Ordem do foco:** valor, Saída/Entrada, chips de categoria, a linha "Hoje · Casa", "Mais opções" e por fim "Registrar".
- **"Mais opções":** descrição, até 140 caracteres com contador; "Repetir todo mês"; "Parcelar no cartão", com a escolha do cartão e de 2x a 24x; e "Dividida / Individual", só em organizador com 2 ou mais membros.
- **Prévia do parcelamento:** "10 parcelas de R$ 150,00, de nov/2026 a ago/2027" em `muted-foreground` (AC2.12.5).
- **Sem cartão cadastrado:** a opção "Parcelar no cartão" abre o cadastro de cartão (T9) por cima e depois volta com tudo preenchido (AC2.12.4).
- **Sucesso:** a janela fecha e aparece um toast "Gasto registrado." com "Desfazer", que dura 5 s (AC2.4.1).

### T5. Lançamentos do mês (aba Lançamentos) — US3.4, US2.5

```
+------------------------------------+
| [Casa v]                  [Perfil] |
| Lanc. | Resumo | Divisao | Membros |
| =====                              |
| Novembro 2026                  < > |
|                                    |
| Hoje                               |
| Mercado                - R$ 312,40 |
|   Alimentacao - Ana - dividida     |
| Ontem                              |
| Salario              + R$ 4.000,00 |
|   Salario - Ana                    |
| 01/11                              |
| Aluguel (recorrente) - R$ 2.100,00 |
|   Moradia - Rafa - dividida        |
| Geladeira 1/10         - R$ 150,00 |
|   Casa - Rafa - dividida           |
|                                    |
|                                (+) |
+------------------------------------+
```

- A lista é agrupada por dia ("Hoje", "Ontem", "01/11") e cada linha usa o componente TransactionRow.
- O metadado mostra categoria, autor (só em organizadores compartilhados) e as marcas "recorrente", "n/N" e "dividida/individual". As despesas mostram a marca; as receitas não.
- Tocar numa linha abre a Tela de edição (T6). Com até 3 lançamentos aparecem todos; com muitos, a lista carrega aos poucos ao rolar, 50 por vez.

### T6. Editar lançamento (tela própria, Q1) — US2.5, US5.3

```
+------------------------------------+
| < Voltar                    Editar |
|                                    |
| [ Saida ]  [ Entrada ]             |
|                                    |
| R$ 312,40                          |
| __________________________________ |
| Categoria          Alimentacao [v] |
| Data                27/11/2026 [v] |
| Organizador               Casa [v] |
| Descricao                  Mercado |
| ( ) Individual   (o) Dividida      |
|                                    |
| Registrado por Ana em 27/11        |
| ---------------------------------- |
| [ Salvar ]                         |
| [ Excluir lancamento ]             |
+------------------------------------+
```

- Qualquer membro edita e exclui qualquer lançamento (FR6.4). A linha "Registrado por" não muda com a edição.
- "Salvar" é `primary` e fica desabilitado enquanto nada mudou. "Excluir lançamento" usa `destructive` contornado e abre a confirmação "Excluir este lançamento? Esta ação não pode ser desfeita."
- Sair com alterações não salvas mostra "Descartar alterações?" com "Descartar" e "Continuar editando".
- **Recorrente:** antes de salvar, aparece a pergunta abaixo (AC2.10.1, AC2.10.2).

```
+------------------------------------+
| Alterar Aluguel de marco           |
|                                    |
| O que deve mudar?                  |
| (o) So este mes                    |
| ( ) Este e os proximos             |
|                                    |
| [ Continuar ]                      |
| [ Cancelar ]                       |
+------------------------------------+
```

- **Parcelada:** mostra um resumo da compra, e as mudanças valem para todas as parcelas (US2.13).

```
+------------------------------------+
| < Voltar                    Editar |
|                                    |
| Geladeira - 3/10                   |
| R$ 1.500,00 em 10x no Nubank       |
| 10 parcelas de R$ 150,00           |
| nov/2026 a ago/2027                |
|                                    |
| Alterar vale para as 10 parcelas   |
| ---------------------------------- |
| [ Salvar ]                         |
| [ Excluir compra (10 parcelas) ]   |
+------------------------------------+
```

### T7. Resumo (W5 refinada, Q5) — US3.1 a US3.3

- O topo usa o componente BalanceCard. Num organizador compartilhado, mostra até 3 avatares e "+N".
- **Por categoria:** barras horizontais em `chart-1` a `chart-5`, com o nome da categoria, o valor e o percentual escritos em cada linha. A cor nunca é a única informação (Q5).
- **Por mês, últimos 6:** barras lado a lado, entrada em `income` com padrão liso e saída em `chart-5` com padrão listrado. Abaixo do gráfico fica uma tabela com os mesmos números, que pode ser expandida em "Ver tabela".
- O mês muda pelas setas `<` e `>`. O nome do mês usa `display-md`. A seta `>` fica desabilitada no mês atual.

### T8. Divisão e Informar renda (W6, W6b e W7 refinadas) — US5.1 a US5.6

- O cartão "Sua renda de novembro" traz o valor ou "não informada" e o botão "Informar" ou "Editar". A visibilidade aparece como "Visível: só a proporção".
- Para cada membro há uma linha com avatar, nome, a proporção em `amount` e a cota em `amount-xl` para você ou `amount` para os outros. A renda de outro membro só aparece se ele escolheu mostrar; senão aparece "informada".
- **Aviso de renda pendente:** faixa `accent` com "Ana ainda não informou a renda de dezembro" (AC5.2.2). Quando falta renda, a tela W6b mostra só o aviso, sem cotas (AC5.5.1).
- **Informar renda:** diálogo com o valor sugerido do mês anterior já preenchido (AC5.2.1), a escolha de visibilidade em botões de rádio e o aviso de dedução quando há exatamente 2 membros.
- **Mês passado:** editar a renda de um mês já calculado mostra "As cotas de outubro vão mudar" antes de "Salvar" (AC5.6.1).

### T9. Cartões — US2.11

```
+------------------------------------+
| < Perfil                   Cartoes |
|                                    |
| Nubank                 fecha dia 5 |
| Inter                 fecha dia 20 |
|                                    |
| [ + Cadastrar cartao ]             |
| ---------------------------------- |
| Novo cartao                        |
| Nome                               |
| [______________________________]   |
| Dia de fechamento (1 a 31)         |
| [ 5 ]                              |
| [ Salvar ]                         |
+------------------------------------+
```

- Um dia fora de 1 a 31 mostra "Informe um dia entre 1 e 31" (AC2.11.2). Os cartões são da pessoa e não aparecem para os outros membros. Na linha de uma parcela, os outros membros veem "parcela 3/10", sem o nome do cartão.

### T10. Categorias do organizador — US2.8

```
+------------------------------------+
| < Casa                  Categorias |
|                                    |
| Despesas                           |
| Alimentacao                  [...] |
| Moradia                      [...] |
| Pet                          [...] |
| Arquivadas (1)                 [v] |
| ---------------------------------- |
| Receitas                           |
| Salario                      [...] |
|                                    |
| [ + Nova categoria ]               |
+------------------------------------+
```

- O menu `[...]` tem "Renomear" e "Arquivar". As categorias arquivadas ficam numa seção recolhida, com a opção "Restaurar".
- Um nome repetido mostra "Essa categoria já existe" (AC2.8.3). A comparação ignora maiúsculas e acentos.

### T11. Lançamentos recorrentes — US2.10

```
+------------------------------------+
| < Perfil               Recorrentes |
|                                    |
| Aluguel - Casa         R$ 2.100,00 |
|   todo dia 10, desde jan/2026      |
| Streaming - Pessoal       R$ 39,90 |
|   todo dia 15, desde mar/2026      |
|                                    |
| Tocar num item para alterar ou     |
| encerrar a partir de um mes.       |
+------------------------------------+
```

- Tocar num item abre a Tela de edição do recorrente, com a opção "Encerrar a partir de…" e um seletor de mês (AC2.10.3).

### T12. Membros (W8 refinada) — US4.2, US4.3, US4.5 a US4.7

- A frase de abertura segue a voz do design system: "Você e Ana organizam este espaço."
- Qualquer membro vê "Convidar alguém" (FR6.2). Só o dono vê "Remover" ao lado de cada membro e "Apagar organizador" no fim da tela (FR6.4). Um membro vê "Sair deste organizador".
- Um convite pendente mostra o email, "convite enviado em 20/11, expira em 27/11" e as opções "Reenviar" e "Cancelar".

### T13. Perfil (W9 refinada) — US1.4, US6.1 a US6.3

- **Itens:** Exportar meus dados (CSV), Cartões, Categorias (do organizador atual), Lançamentos recorrentes, Tema (Automático, Claro, Escuro; Q2), Privacidade e dados, Sair, Excluir minha conta.
- **Privacidade e dados:** a política, os termos, o email para pedidos de titulares e o prazo de resposta (AC6.3.1).
- **Excluir minha conta:** a confirmação lista o que será apagado e exige digitar "EXCLUIR" (AC6.2.1).

## Tema escuro (Q2)

- Os tokens da coluna `dark` do design system se aplicam a todas as telas. Por padrão o tema segue a preferência do aparelho, e o Perfil permite fixar Claro ou Escuro.
- No escuro, a separação vem da superfície `card` e não da sombra. Entrada usa `income` (#5BD19A), saída e texto usam `foreground` (#EFEBE2).
- O design system declara o tema escuro de dois jeitos (`[data-theme="dark"]` e `.dark`). A aplicação precisa adotar um só (`design-system-mapping.md`).

## Assumptions & Open Questions

- [assumption] A senha mínima de 8 caracteres é o padrão comum de autenticação. Ela será confirmada nos requisitos não funcionais (NFR Requirements).
- [assumption] Na linha de uma parcela, os outros membros não veem o nome do cartão; aparece só "parcela n/N". O objetivo é preservar a privacidade do cartão pessoal.
- [assumption] A lista de lançamentos carrega 50 itens por vez.
