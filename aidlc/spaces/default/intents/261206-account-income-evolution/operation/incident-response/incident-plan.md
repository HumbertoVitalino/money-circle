# Plano de Resposta a Incidentes — Intenção 261206

**Entradas:**
- `incident-response-questions.md` (Q1: A).
- `operation/observability-setup/alarms.md` e `dashboards.md`.
- `construction/<unidade>/nfr-design/reliability-design.md` e `security-design.md` de U1 a U7.
- `construction/<unidade>/infrastructure-design/infrastructure-specification.md` de U1 a U7.
- `docs/operacao/volta-atras.md`, `backup.md` e `segredos.md`.

O plano está em **`docs/operacao/incidentes.md`**, que é a fonte única no repositório. Os alertas de `observabilidade.md` já apontavam para esse arquivo. Este registro resume as decisões e as liga às entradas.

## Decisões

| Decisão | Valor | Origem |
|---|---|---|
| RPO | 7 dias, com o backup manual semanal no seu disco no Brasil | Q1: A |
| RTO | 4 horas | Q1: A |
| Quando rever | Quando a produção passar de 50 pessoas ativas, na etapa de Feedback | Q1: A |
| Quem responde | Só você (projeto solo, `team.md`) | `team.md`, Way of Working |
| Severidades | P1 (ninguém usa, dado perdido ou exposto), P2 (uma área para muitas pessoas), P3 (lento ou pequeno, com contorno) | Esta etapa |
| Registro do incidente | Uma issue com o rótulo `incidente`, que criei no GitHub, sem dado de pessoa | Esta etapa |
| Revisão pós-incidente | Obrigatória para P1 e P2, em até 7 dias: linha do tempo, causa raiz, impacto, prevenção, MTTD e MTTR | Regras da fase de Operação |
| Comunicação | Sem página de status; email de `contato@orcabeto.com.br` só quando o incidente afeta dados de pessoas | Esta etapa |
| Dado pessoal exposto | Conter, avaliar e, se houver risco ou dano relevante, comunicar a ANPD e as pessoas em até 3 dias úteis (Resolução CD/ANPD nº 15/2024) | LGPD. **Você precisa confirmar o prazo com quem cuida da parte jurídica** |

## Modos de falha mais prováveis

| Modo de falha | Probabilidade | Como se percebe | Resposta |
|---|---|---|---|
| Uma publicação com defeito | A mais provável: toda publicação é uma chance | `entrega-producao` vermelha ou o monitor | Voltar o código pela Vercel; na primeira publicação, tirar o domínio |
| Projeto do Supabase pausado por inatividade | Baixa com uso diário; alta se ninguém usar por uma semana | `/api/saude` com 503 e o `deliver.yml` com "Projeto pausado" | Reativar no painel |
| Cota do plano gratuito estourada (banda, funções, emails do Brevo) | Cresce com o uso | Painéis de uso (`dashboards.md`); convites com `email_failed` | Esperar a virada do período ou mudar de plano; está nas tendências da etapa de Feedback |
| Configuração do Auth mudada à mão | Baixa | `auth-config.yml` toda segunda e o `migrar` de cada entrega | Corrigir no painel |
| Uma regra de RLS errada numa migração nova | Baixa: o CI testa cada papel e quem não é membro | Uma pessoa avisa; incidente com dado pessoal | O procedimento LGPD |
| Banco perdido ou corrompido | Muito baixa | Dados sumindo ou somas que não fecham | Restaurar o backup e rodar o `ops:redelete` |
| Segredo vazado | Baixa: o gitleaks confere cada pull request | Aviso de um provedor, ou uso estranho | `segredos.md` |

## Recuperação de desastre

| Cenário | Caminho | Tempo esperado |
|---|---|---|
| A Vercel fora do ar | Esperar; não há segunda hospedagem | Fora do seu controle |
| O Supabase fora do ar | Esperar; não há réplica | Fora do seu controle |
| Banco de produção perdido | Criar um projeto novo em `sa-east-1` (`producao.md`, etapas 1 e 4), restaurar o backup mais novo, rodar o `ops:redelete`, apontar `DATABASE_URL` e publicar de novo | Cerca de 2 a 3 horas, dentro do RTO de 4 horas |
| Sua máquina ou o disco dos backups perdidos | O backup precisa de uma segunda cópia, também no Brasil e criptografada | Ver a lacuna abaixo |

**Lacuna registrada:** o `backup.md` guarda as cópias num disco só. Se esse disco se perder junto com o banco, o RPO deixa de valer. Uma segunda cópia criptografada, num serviço com dados no Brasil ou num segundo disco, fica como sugestão para a etapa de Feedback. Não é bloqueante enquanto a produção não tiver dados.

## Remediação automática

Nenhuma. Num projeto solo, no plano gratuito, os passos que mudam a produção ficam com você, porque um passo automático errado custaria mais do que os minutos que economiza. O que já é automático:
- o `deliver.yml` não publica quando a migração falha;
- o `conferir` marca a entrega como vermelha;
- os alertas avisam.
