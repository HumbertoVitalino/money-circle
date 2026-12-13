# Incidentes

O que fazer quando um alerta chega ou alguém avisa que algo não funciona. O projeto é solo: quem responde é o dono do produto, e o contato público é `contato@orcabeto.com.br`. Os procedimentos técnicos estão em `volta-atras.md`, `backup.md` e `segredos.md`; este arquivo diz a ordem e o que comunicar.

## Metas de recuperação

Escolhidas na intenção 261206 (Incident Response, Q1), para o plano gratuito:

| Meta                                   | Valor   | De onde vem                                                                                                               |
| -------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| **RPO** (quanto dado se aceita perder) | 7 dias  | Backup manual semanal (`backup.md`), mais o backup antes de cada merge com migração em `main`                             |
| **RTO** (em quanto tempo voltar)       | 4 horas | Voltar o código pela Vercel leva minutos; restaurar o backup leva cerca de 1 hora; o resto é a folga de quem está sozinho |

Rever quando a produção passar de 50 pessoas ativas.

## Severidade

| Nível  | Quando                                                              | Primeira resposta                                  | Exemplos                                                                                                                 |
| ------ | ------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **P1** | Ninguém consegue usar, há dado perdido, ou dado pessoal foi exposto | Na hora em que você vir; meta de voltar em até 4 h | Monitor de `/api/saude` avisou; `entrega-producao` vermelha depois do merge; login quebrado; uma pessoa vê dado de outra |
| **P2** | Uma área não funciona ou erra para muitas pessoas                   | No mesmo dia                                       | Alerta diário de erros inesperados; convites sem email; uma soma que não fecha (`balance.sum_mismatch`)                  |
| **P3** | Lento ou com defeito pequeno, com contorno                          | Na próxima entrega                                 | Alerta diário de p95; uma mensagem confusa                                                                               |

P1 e P2 pedem a revisão do fim deste arquivo.

## Os primeiros 15 minutos

1. **Confirme:** abra `https://<domínio>/api/saude` e entre com a sua conta. Anote a hora (UTC) em que começou.
2. **Ache a causa provável:**
   - **Depois de uma publicação?** Veja o último `deliver.yml` em `main`. Se a falha começou com ela, **volte o código** (`volta-atras.md`, "Voltar o código"; na primeira publicação, "Primeira publicação de produção").
   - **`/api/saude` com 503?** O banco não responde:
     - **projeto pausado:** reative no painel do Supabase;
     - **senha do `app_server` divergente:** veja "Armadilhas" em `aidlc/spaces/default/knowledge/aidlc-shared/operacao-e-entrega.md`;
     - **Supabase fora do ar:** veja <https://status.supabase.com>.
   - **A Vercel fora do ar?** Veja <https://www.vercel-status.com>. Nada a fazer além de esperar e comunicar.
3. **Estanque antes de consertar:** voltar o código é sempre seguro, porque toda migração funciona com o código anterior. A exceção é a renda de U1, que não pesa em produção.
4. **Abra o registro:** uma issue no GitHub com o rótulo `incidente`, sem nenhum dado de pessoa. Anote cada passo com a hora.

## Por alerta

| Alerta                            | Primeiro passo                                                             | Procedimento                                                            |
| --------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Monitor: produção fora do ar      | Os 15 minutos acima                                                        | `volta-atras.md`                                                        |
| `entrega-producao` vermelha       | Ver qual passo falhou na execução                                          | `volta-atras.md`, "Quando a conferência falha"                          |
| Indicadores: erros inesperados    | O resumo da execução diz o dia; a consulta "quais rotas têm erro" diz onde | `observabilidade.md`; depois, corrigir pelo fluxo normal                |
| Indicadores: registro lento       | A consulta de p95 por rota                                                 | `observabilidade.md`; P3, salvo se o painel passar de 3 s               |
| `auth-config` divergente          | O nome do campo na saída                                                   | `volta-atras.md`, "Conferência do Auth divergente"                      |
| Soma que não fecha (U4, U5)       | O `correlationId` da linha                                                 | `volta-atras.md`, "Saldo e painel (U4)" e "Cartões compartilhados (U5)" |
| Tarefa agendada com problema (U7) | Qual das quatro                                                            | `volta-atras.md`, "Desligar as tarefas agendadas da U7"                 |
| Dado perdido ou corrompido        | Pare as publicações                                                        | `backup.md`, "Restaurar em produção", e depois `ops:redelete`           |
| Segredo exposto                   | Troque primeiro e investigue depois                                        | `segredos.md`, "Trocar um segredo"                                      |

## Incidente de segurança com dado pessoal (LGPD)

**Quando aplicar:**

- uma pessoa viu dado de outra;
- um segredo do banco ou da Vercel vazou com sinal de uso;
- um backup foi exposto;
- qualquer acesso indevido a dado pessoal.

**Passos:**

1. **Conter:** troque os segredos envolvidos (`segredos.md`). Se o defeito está no código, volte o código. Se uma regra de RLS falhou, publique a correção pelo fluxo normal, com o teste que mostra a falha.
2. **Avaliar:** que dados, de quantas pessoas, desde quando e se há risco ou dano relevante para elas. Use só contagens nos registros, nunca nomes ou emails no texto da issue.
3. **Comunicar, se houver risco ou dano relevante:**
   - **À ANPD:** pelo formulário de comunicação de incidente de segurança no site da ANPD, em até **3 dias úteis** da ciência (Resolução CD/ANPD nº 15/2024). Confirme o prazo e o formulário com quem cuida da parte jurídica antes de abrir a produção.
   - **Às pessoas afetadas:** no mesmo prazo, por email a partir de `contato@orcabeto.com.br`, com o modelo abaixo.
4. **Registrar:** mesmo quando não comunicar, guarde a avaliação e o motivo da decisão. A LGPD pede esse registro.

## Comunicação

Não há página de status. O canal é o email de `contato@orcabeto.com.br`, pelo Brevo, e só quando o incidente afetou dados de pessoas.

**Modelo (incidente com dado pessoal):**

> Assunto: Aviso sobre a segurança dos seus dados no Orçabeto
>
> Olá. Em `<data>`, identificamos `<o que aconteceu, em uma frase>`. Os dados envolvidos foram `<quais>`. Já `<o que foi feito para conter>`. Recomendamos que você `<o que a pessoa pode fazer, se houver>`. Se tiver dúvidas, responda a este email ou escreva para contato@orcabeto.com.br.

Uma queda sem dado afetado não pede email. A mensagem de erro do produto ("Não foi possível… Código: …") já orienta a pessoa a tentar de novo.

## Depois de um P1 ou P2: revisão sem culpados

Em até 7 dias, escreva na issue do incidente:

1. **Linha do tempo (UTC):** quando começou, quando você soube, quando conteve e quando voltou ao normal.
2. **Causa raiz:** o que falhou e por que os testes e as conferências não pegaram.
3. **Impacto:** quantas pessoas, por quanto tempo e se houve dado perdido ou exposto.
4. **Prevenção:** o teste, a conferência ou o alerta novo que impede a repetição, com o pull request que o traz.
5. **Indicadores:** o tempo até perceber (MTTD) e o tempo até voltar (MTTR), comparados ao RTO de 4 h.

## Contatos

| Quem                   | Como                                                                                       | Para quê                                          |
| ---------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Dono do produto (você) | O email do monitor e as notificações do GitHub                                             | Toda resposta                                     |
| Suporte do Supabase    | <https://supabase.com/dashboard/support/new> (no plano gratuito, a resposta não tem prazo) | Banco ou Auth fora do ar, projeto que não reativa |
| Suporte da Vercel      | <https://vercel.com/help>                                                                  | Publicação ou funções fora do ar                  |
| Brevo                  | O painel do Brevo, em Suporte                                                              | Emails que não saem                               |
| Google Cloud           | O console do Google Cloud                                                                  | Login com Google recusado                         |
| ANPD                   | O site da ANPD, em comunicação de incidente de segurança                                   | Incidente com dado pessoal                        |
