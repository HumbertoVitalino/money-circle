# Visão de negócio

## Propósito

O money-circle (nome do produto: **Orçabeto**) é um organizador financeiro pessoal e de casal que torna registrar um gasto tão simples quanto anotar um lembrete. Cada pessoa tem um espaço pessoal ("Pessoal") e pode criar organizadores compartilhados, convidar outras pessoas por email e controlar o dinheiro em conjunto. A interface é em português do Brasil, os valores são em reais (BRL) e os dados dos usuários ficam no Brasil (Supabase em `sa-east-1`, funções da Vercel em `gru1`).

A primeira entrega (intenção anterior, sete unidades U1 a U7) está publicada em homologação desde 2026-12-05; a produção ainda depende dos passos listados em `docs/operacao/ambientes.md`, seção 8.

## Conceitos do domínio

| Conceito | O que é hoje no código |
| --- | --- |
| Pessoa / conta | `app.user_profile` (nome de exibição e email verificado), com a credencial no Supabase Auth. Ativada na primeira entrada, depois do aceite da política de privacidade e dos termos de uso. |
| Organizador | Espaço de lançamentos. `kind = 'personal'` (um por pessoa, "Pessoal", nunca compartilhado) ou `kind = 'shared'` (criado pela pessoa, com convidados). |
| Vínculo (membership) | Liga uma pessoa a um organizador com papel `owner` ou `member` e estado `active` ou `ended`. É a base de todo o isolamento de dados e o autor dos lançamentos. Ao terminar, perde a pessoa e o nome (aparece como "ex-membro"). |
| Convite | Convite pendente por email para um organizador compartilhado, válido 7 dias, com o código guardado só como SHA-256. |
| Categoria | Por organizador e por tipo (gasto ou entrada). Lista padrão: 10 de gasto (Alimentação, Mercado, Transporte, Moradia, Saúde, Lazer, Educação, Contas, Compras, Outras) e 5 de entrada (Salário, Freelance, Rendimentos, Presentes, Outras). |
| Lançamento | Gasto ou entrada de um organizador, em centavos inteiros, com data, categoria, descrição opcional e autor (o vínculo de quem registrou). |
| Série recorrente | Lançamento repetido todo mês no mesmo dia; as ocorrências são escritas pelo banco quando o mês é aberto ("garantir o mês"). |
| Compra parcelada | Gasto no cartão em 2 a 24 parcelas; o mês da primeira parcela depende do dia de fechamento do cartão. |
| Cartão | Cartão de crédito **da pessoa** (só ela o vê), com nome e dia de fechamento. Serve apenas para decidir o mês das parcelas; não existe fatura, vencimento, pagamento ou repasse. |
| Marca de divisão | Em gasto de organizador compartilhado: `split` ("dividida", padrão) ou `individual`. Entradas e o Pessoal não têm marca. |
| Renda mensal | Renda de **um vínculo** em **um organizador compartilhado** e **um mês** (`app.monthly_income`), informada à parte, só para a Divisão. Não é um lançamento. |
| Preferência de renda | Consentimento e visibilidade (`proportion`, padrão, ou `amount`) de um vínculo (`app.income_sharing_settings`). |
| Divisão do mês | Cotas dos gastos "divididos" do mês proporcionais às rendas dos membros ativos, calculadas pelo banco. Estados: `frozen`, `missing`, `no-split`, `complete`. |
| Mês congelado | Divisão guardada (`app.split_snapshot` e `app.split_snapshot_share`) quando um membro sai, é removido, exclui a conta ou retira o consentimento. |
| Saldo do mês | Entradas menos gastos de um organizador num mês (BalanceCard), a partir dos lançamentos. |

## Funcionalidades existentes (por unidade da entrega anterior)

- **U1, acesso e registro mínimo**: criar conta com email e senha, confirmar por link, entrar, ativação com espaço "Pessoal" e categorias padrão, registro rápido de um gasto, lista do mês paginada.
- **U2, categorias**: criar, renomear, arquivar e restaurar categorias; ordem do registro rápido pelas mais usadas.
- **U3, organizadores compartilhados**: criar organizador, trocar de organizador (com saldos), convidar por email (cotas diárias), aceitar convite, sair, remover membro, excluir organizador, passagem de dono para o membro mais antigo.
- **U4, lançamentos completos**: entrada ou gasto, data, descrição, desfazer em 5 s, edição e exclusão, séries recorrentes ("só este mês" ou "este e os próximos"), compras parceladas, cartões (criar, renomear, mudar dia de fechamento, arquivar).
- **U5, visão do mês**: BalanceCard na Início, navegação de mês compartilhada, aba Resumo (totais, barras por categoria, últimos 6 meses), saldos no seletor de organizador, exportação CSV dos lançamentos.
- **U6, divisão por renda**: aba Divisão (só em organizador compartilhado com 2 ou mais membros ativos), informar renda do mês com sugestão do mês anterior, consentimento, escolha de visibilidade, faixa de renda pendente na Início, marca "dividida"/"individual", congelamento na saída, "Parar de usar minha renda".
- **U7, conta e privacidade**: aceite versionado de política e termos (tela "Antes de começar"), entrar com Google, recuperação de senha, sessão com expiração por 30 dias de inatividade, tema, "Privacidade e dados", sair, excluir conta (tudo ou nada), tarefas agendadas de limpeza.

## Regras de negócio que moldam a próxima evolução

- Dinheiro é sempre centavo inteiro (ou decimal exato), nunca ponto flutuante; limite de R$ 9.999.999,99 por valor.
- Cada tabela do banco isola os dados por Row Level Security; quem não é membro ativo recebe "não encontrado", nunca uma pista de que o organizador existe.
- A renda escondida de um membro nunca sai do banco para outro membro (ADR-005, BR20.12); só a função `app.month_split` lê as rendas dos outros.
- O consentimento de uso da renda é dado por organizador ("Concordo em usar minha renda só para calcular a divisão deste organizador").
- O CSV de exportação nunca leva dados de renda (FR9.1).
- Eventos de domínio carregam só identificadores, nunca nome, email ou valor.

## Lacunas em relação à intenção 261206-account-income-evolution

A intenção leva renda, patrimônio, saldo, investimentos e VR/VA para o nível da pessoa, cria um painel geral, cartões compartilhados com pagamento de fatura e repasse, e "de quem é o gasto" (dividido, só meu, só da outra pessoa, com confirmação). No código atual:

- não há renda por pessoa: a renda é por vínculo e organizador, e só existe em organizador compartilhado com 2 ou mais membros ativos;
- não há patrimônio, saldo de conta, investimentos nem benefício VR/VA (nenhuma tabela, tipo ou tela);
- não há painel que junte os organizadores da pessoa: a Início mostra sempre um organizador (o último usado);
- não há fatura, pagamento de fatura nem repasse: o cartão é privado da pessoa e só posiciona parcelas;
- a marca de divisão não diz de quem é o gasto nem pede confirmação: só `split` ou `individual`.

Ver `architecture.md` (seção de interações) e `code-quality-assessment.md` (riscos) para o que cada mudança toca.
