# Regras de negócio — U7 (VR/VA e textos legais)

**Entradas:** as mesmas de `entities.md`; as respostas Q1 a Q8 de `functional-design-questions.md` (A em todas, escolhidas por mim no seu lugar e registradas para você conferir).

```yaml
rules:
  # BR1 — Benefícios e recargas
  - id: BR1.1
    statement: A pessoa cadastra no máximo um benefício ativo de cada tipo (VR, VA); o nome vem do tipo e pode ser trocado.
    category: validation
    applies_to: Benefit
    trigger: cadastrar ou restaurar um benefício
    logic: SE já existe benefício não arquivado do mesmo tipo da pessoa ENTÃO recusa; o nome tem de 1 a 40 caracteres sem espaços nas pontas
    violation: "conflito: 'Você já tem um VR.' / 'Você já tem um VA.'; nome inválido: 'Informe um nome de até 40 caracteres.'"
    source: FR15.1 (Q1)
  - id: BR1.2
    statement: O saldo do benefício é a soma das recargas até hoje menos a soma dos gastos pagos com ele até hoje, em todos os organizadores, também nos que a pessoa deixou.
    category: calculation
    applies_to: Benefit
    trigger: toda leitura do benefício (R14, painel, Pago com)
    logic: saldo = Σ recargas com data até hoje − Σ gastos com paidWithBenefitId = benefício e data até hoje; a soma dos gastos sai de uma leitura restrita do banco que só devolve totais dos benefícios da própria pessoa, sem depender de ela ainda ser membro do organizador (o mesmo caminho de app.my_share_inputs em U4); a navegação por mês não muda o saldo
    violation: não se aplica
    source: FR15.1, FR15.4 (Q2)
  - id: BR1.3
    statement: Uma recarga tem valor de R$ 0,01 a R$ 99.999.999,99 e data até hoje.
    category: validation
    applies_to: BenefitRecharge
    trigger: lançar recarga
    logic: SE valor < 1 centavo ou > 9.999.999.999 centavos, ou data no futuro, ou benefício arquivado ENTÃO recusa e nada muda
    violation: "'Informe um valor maior que zero.' / 'A data não pode ser no futuro.' / 'Este benefício está arquivado.'"
    source: FR15.1 (Q3)
  - id: BR1.4
    statement: O saldo do benefício pode ficar negativo e aparece em destaque, com o sinal e um texto, sem bloquear nada.
    category: policy
    applies_to: Benefit
    trigger: saldo abaixo de zero
    logic: SE saldo < 0 ENTÃO mostra "−R$ 50,00 (negativo)" com o token de destaque; nenhum gasto ou recarga é recusado por isso
    violation: não se aplica
    source: FR15.4
  - id: BR1.5
    statement: Cada benefício mostra o histórico das recargas, e cada uma pode ser apagada; para corrigir, apaga-se e lança-se de novo.
    category: policy
    applies_to: BenefitRecharge
    trigger: apagar recarga
    logic: a recarga some e o saldo recalcula; recarga de outra pessoa ou inexistente é recusada como não encontrada
    violation: "'Recarga não encontrada.'"
    source: FR15.1 (Q4)
  - id: BR1.6
    statement: Arquivar vale com qualquer saldo; o benefício arquivado some do Pago com e do painel, os gastos dele continuam marcados, e ele pode ser restaurado se não houver outro ativo do mesmo tipo.
    category: policy
    applies_to: Benefit
    trigger: arquivar ou restaurar
    logic: arquivar preenche archivedAt e, no mesmo comando, tira a marca das séries recorrentes da pessoa pagas com ele, que passam a "Conta ou cartão" daqui em diante; os gastos já lançados mantêm a marca; restaurar limpa archivedAt, SE não há outro ativo do mesmo tipo (BR1.1), e não devolve a marca às séries
    violation: "restaurar com outro ativo do mesmo tipo: 'Você já tem um VR.'"
    source: FR15.1 (Q5)
  - id: BR1.7
    statement: '"Onde gastei" mostra, no mês escolhido, o valor por organizador e por categoria dos gastos pagos com o benefício, e quantas vezes ele foi usado.'
    category: calculation
    applies_to: Benefit
    trigger: abrir R14 num mês
    logic: agrupa os gastos com paidWithBenefitId = benefício e data no mês por (organizador, categoria), com o total e a contagem, pela mesma leitura restrita de BR1.2; "Com que frequência" é a contagem do mês; num organizador que a pessoa deixou, a linha vem sem nome de organizador nem categoria e aparece como "Organizador que você deixou"
    violation: não se aplica
    source: FR15.3
  - id: BR1.8
    statement: O painel tem o bloco "VR/VA" com o saldo de cada benefício ativo, ou o convite para cadastrar quando não há nenhum.
    category: policy
    applies_to: Benefit
    trigger: abrir o painel
    logic: SE há benefício ativo ENTÃO mostra cada um com o saldo (BR1.2, BR1.4) e leva a R14; SENÃO mostra "Cadastre seu VR ou VA para acompanhar o saldo."
    violation: não se aplica
    source: FR8.8

  # BR2 — Gasto pago com VR/VA
  - id: BR2.1
    statement: Um gasto só pode ser pago com o benefício ativo da própria pessoa da autoria, em Só minha num organizador compartilhado ou no Pessoal, e sem cartão.
    category: authorization
    applies_to: Transaction, RecurringSeries
    trigger: lançar ou editar um gasto ou uma série com paidWithBenefitId
    logic: SE o benefício não existe, está arquivado, é de outra pessoa, o gasto não é Só minha num organizador compartilhado, ou tem cartão ENTÃO recusa e nada muda (conferido no servidor e no banco, ADR-015)
    violation: "'Escolha um benefício seu e ativo.' (validação)"
    source: FR15.2 (contrato 14)
  - id: BR2.2
    statement: Ao escolher VR ou VA num organizador compartilhado, "De quem é" trava em Só minha e o campo Cartão some; no Pessoal, só o campo Cartão some.
    category: policy
    applies_to: Transaction
    trigger: escolher o benefício no Pago com
    logic: SE organizador compartilhado ENTÃO ownership = Só minha, travado, com a frase "Gasto pago com VR/VA é só seu e fica fora da Divisão."; o cartão escolhido é limpo; voltar para "Conta ou cartão" destrava
    violation: não se aplica
    source: FR15.2 (R9)
  - id: BR2.3
    statement: O gasto pago com VR/VA conta zero no saldo da pessoa, fica fora da Divisão e de qualquer fatura, e desconta do benefício.
    category: calculation
    applies_to: Transaction
    trigger: todo cálculo de saldo, Divisão, fatura e benefício
    logic: paidWithBenefitId preenchido ENTÃO parte da pessoa = 0, fora dos totais da Divisão e das faturas; entra em BR1.2 e BR1.7
    violation: não se aplica
    source: FR15.2, FR7.3
  - id: BR2.4
    statement: Um gasto recorrente pode ser pago com o benefício, e cada lançamento da série leva a marca; uma compra parcelada nunca pode; editar pode trocar o Pago com nos dois sentidos.
    category: policy
    applies_to: Transaction, RecurringSeries
    trigger: lançar ou editar
    logic: série com paidWithBenefitId gera lançamentos com a mesma marca; uma série nunca fica marcada com benefício arquivado (BR1.6), então a geração do mês nunca esbarra na conferência do banco; compra parcelada (sempre com cartão) não oferece o Pago com; trocar o Pago com na edição aplica BR2.1 e BR2.2; num gasto antigo pago com um benefício já arquivado, mudar o "De quem é" ou o cartão exige trocar o Pago com antes, e mudar valor, data, descrição ou categoria continua valendo
    violation: as mesmas de BR2.1
    source: FR15.2 (Q6)
  - id: BR2.5
    statement: Um gasto pago com VR/VA aparece com a marca em texto e sem sinal de menos; quem lançou vê "VR" ou "VA", e os outros membros veem só "VR/VA", sem acesso ao benefício.
    category: policy
    applies_to: Transaction
    trigger: listar gastos
    logic: para quem lançou, a leitura traz o tipo e o identificador do benefício (o identificador serve para a edição); para os outros membros, traz só que o gasto foi pago com benefício, sem tipo nem identificador; a exportação CSV não leva nenhuma das duas coisas; o valor aparece sem "−", porque não desconta do saldo
    violation: não se aplica
    source: FR15.2
  - id: BR2.6
    statement: Lançar, editar ou apagar um gasto pago com o benefício, ou trocar o Pago com, recalcula o saldo da pessoa a partir do mês do gasto.
    category: calculation
    applies_to: Transaction
    trigger: mudança de paidWithBenefitId, valor ou data
    logic: invalida o saldo da pessoa da autoria a partir do menor mês afetado (o mesmo caminho de U4)
    violation: não se aplica
    source: FR7.5

  # BR3 — Textos legais
  - id: BR3.1
    statement: A política de privacidade ganha a versão 2026-12-v2, que trata de rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado; os termos de uso não mudam.
    category: policy
    applies_to: LegalDocumentVersion
    trigger: publicação de U7
    logic: o catálogo recebe privacy-policy 2026-12-v2 com início em 2026-12-10 (fixo no catálogo; a homologação passa a pedir o aceite assim que o código for publicado lá, e a produção, na liberação); a semente da conta de teste de homologação registra o aceite das versões atuais, de forma idempotente, para a conferência da entrega não parar na tela de aceite; o texto é revisado por você antes da promoção para produção
    violation: não se aplica
    source: FR16.1 (Q8)
  - id: BR3.2
    statement: Quem ainda não aceitou as versões atuais vê o aceite antes das boas-vindas e de qualquer outra tela, e não usa o produto sem aceitar.
    category: authorization
    applies_to: PolicyAcceptance
    trigger: qualquer navegação de quem não aceitou as versões atuais
    logic: SE o último aceite não cita as versões atuais ENTÃO leva a "Antes de continuar" (R2); só depois do aceite vêm as boas-vindas e o resto
    violation: "sem marcar o aceite: 'Marque o aceite para continuar.'"
    source: FR16.2, FR3.3
  - id: BR3.3
    statement: O aceite fica registrado com a data e as versões, e não volta a aparecer enquanto as versões atuais não mudarem.
    category: policy
    applies_to: PolicyAcceptance
    trigger: aceitar
    logic: grava pessoa, versões e data; aceitar as mesmas versões de novo não grava outra linha
    violation: "erro ao gravar: [Tentar de novo]"
    source: FR16.2

  # BR4 — Dados da pessoa
  - id: BR4.1
    statement: Só a própria pessoa lê e muda os seus benefícios e recargas; ninguém mais, nem os membros dos organizadores dela.
    category: authorization
    applies_to: Benefit, BenefitRecharge
    trigger: toda leitura e escrita
    logic: isolamento por dono no banco; tentativa de outra pessoa falha ou não encontra nada
    violation: "não encontrado"
    source: FR17.1
  - id: BR4.2
    statement: Logs, eventos e métricas de benefícios e recargas levam só identificadores, nunca nome, email ou valores.
    category: policy
    applies_to: Benefit, BenefitRecharge
    trigger: registrar qualquer ação de benefício
    logic: as rotas benefits.* levam benefitId e rechargeId, sem nome do benefício nem valores
    violation: não se aplica
    source: FR17.1, NFR7
  - id: BR4.3
    statement: Excluir a conta apaga recargas e benefícios da pessoa, tudo ou nada; os gastos que apontavam para eles perdem o vínculo e continuam Só minha de quem os lançou.
    category: policy
    applies_to: Benefit, BenefitRecharge, Transaction
    trigger: AccountDeleted
    logic: na ordem do ADR-018, Benefits depois de Savings; apaga recargas, depois benefícios; o vínculo dos gastos e séries com o benefício é solto pelo próprio banco ao apagar o benefício (a referência é "vazio ao apagar"), sem a função de Benefits escrever nas tabelas do Ledger; uma falha desfaz a exclusão inteira
    violation: a exclusão inteira é desfeita
    source: FR17.3 (Q7)
```

## Resumo

| Grupo | Regras | Assunto |
|---|---|---|
| BR1 | BR1.1 a BR1.8 | Benefícios, recargas, saldo, arquivar, "Onde gastei" e o bloco do painel |
| BR2 | BR2.1 a BR2.6 | Gasto pago com VR/VA: conferência, trava, saldo, recorrentes, marca e recálculo |
| BR3 | BR3.1 a BR3.3 | Versão nova da política e aceite |
| BR4 | BR4.1 a BR4.3 | Privacidade, logs e exclusão de conta |
