# Captura da Intenção — Perguntas

## Sources

- [desc] Initial description: "Quero construir um organizador financeiro pessoal e compartilhado, substituindo as planilhas de controle de gastos por algo em que registrar um gasto seja muito simples e rápido.\n\nIdeia central:\n- Registro rápido de despesas e receitas (valor, categoria, data, descrição opcional), com o mínimo de passos possível.\n- Organizadores: a pessoa cria um organizador (ex.: \"Casa\", \"Viagem\") e pode convidar outras pessoas por email para organizarem o dinheiro juntas.\n- Visão simples por organizador: quanto entrou, quanto saiu, gastos por categoria e por mês.\n\nFora do escopo do MVP (fica para depois):\n- Recomendações financeiras (ex.: melhor forma de fazer uma compra, como juntar dinheiro em cada momento da carreira). Quando entrarem, devem ser conteúdo educativo baseado em regras, e não recomendação personalizada de investimento, que é regulada pela CVM.\n- Integração com bancos/Open Finance.\n\nStack e infraestrutura:\n- Node.js com TypeScript.\n- Supabase (Postgres, Auth e Row Level Security para isolar os dados de cada organizador).\n- Deploy na Vercel.\n\nRestrições:\n- Começa como POC/MVP, mas precisa estar pronto para lançar para cerca de 100 usuários reais e crescer se der certo, sem precisar reescrever.\n- Dados financeiros de pessoas no Brasil: considerar LGPD, segurança de acesso entre membros de um organizador e moeda em BRL.\n- Interface em português."
- [scope] Workflow-selected scope: `mvp`.

## Q1. [Produto] Quem são os primeiros ~100 usuários?

A descrição fala em lançar para cerca de 100 usuários reais. Saber quem eles são define para quem o registro rápido e os organizadores compartilhados precisam funcionar primeiro.

A. Rede próxima: amigos, família e conhecidos convidados por você
B. Público geral, com divulgação aberta (redes sociais, indicações)
C. Um nicho específico (ex.: casais, quem divide casa/república, grupos de viagem)
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q2. [Produto] Como saberemos que o MVP deu certo? (select all that apply)

Precisamos de métricas mensuráveis para decidir se vale "crescer se der certo".

A. Rapidez: registrar um gasto leva poucos segundos (ex.: menos de 10 segundos do abrir ao salvar)
B. Retenção: boa parte dos usuários continua registrando gastos toda semana depois de 30 dias
C. Uso compartilhado: uma parte relevante dos organizadores tem 2 ou mais membros ativos
D. Ainda não definido
X. Other (please specify)

[Answer]: A, B, C, X — "precisa ser facil de logar, pensei em integrar com gmail etc"

## Q3. [Produto] Além de recomendações financeiras e integração com bancos, o que mais fica fora desta primeira versão? (select all that apply)

Ajuda a fechar a fronteira do MVP antes de detalhar requisitos.

A. App mobile nativo (a primeira versão seria só web, funcionando bem no celular)
B. Orçamentos e metas por categoria (ex.: limite de R$ 800 em mercado por mês)
C. Divisão de contas entre membros ("quem deve quanto a quem")
D. Importar as planilhas que você já usa hoje
E. Nada além do que já foi citado
X. Other (please specify)

[Answer]: A — "somente o app nativo desses pontos nao deve ser realizado"

## Q4. [Negócio] O que motivou este projeto agora?

A. Problema próprio: você já sofre com as planilhas e quer resolver para si e para quem divide gastos com você
B. Oportunidade de produto/negócio que você quer validar
C. As duas coisas
D. Não identificado
X. Other (please specify)

[Answer]: A

## Q5. [Negócio] Como o MVP se sustenta financeiramente?

Afeta decisões futuras de produto (limites de uso, planos) e de custo de infraestrutura.

A. Gratuito, sem monetização por enquanto
B. Gratuito agora, com plano pago (freemium) previsto se der certo
C. Pago desde o lançamento
D. Ainda não definido
X. Other (please specify)

[Answer]: B

## Q6. [Negócio] Quem decide escopo e prioridade, e quem influencia essas decisões?

A. Só você decide (projeto solo)
B. Você e sócio(s)/cofundador(es) decidem juntos
C. Você decide, ouvindo um grupo de usuários de teste
D. Não identificado
X. Other (please specify)

[Answer]: A

## Q7. [Negócio] Existe alguma necessidade de comunicação ou acompanhamento do andamento?

A. Nenhuma formal: as decisões acontecem nas aprovações deste fluxo de trabalho
B. Atualização periódica para sócios ou interessados (ex.: semanal)
C. Canal de feedback com os primeiros usuários (ex.: grupo de WhatsApp ou Discord)
D. Não aplicável
X. Other (please specify)

[Answer]: A

## Q8. [Jurídico] Quem responde legalmente pelos dados dos usuários (o "controlador" na LGPD)?

Com dados financeiros de pessoas no Brasil, a LGPD exige um controlador identificado na política de privacidade e responsável por atender pedidos de acesso e exclusão.

A. Você, como pessoa física
B. Uma empresa (CNPJ) que já existe ou que será aberta antes do lançamento
C. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q9. [Produto] Orçamentos por categoria, divisão de contas entre membros e importação de planilhas entram na primeira versão?

Na pergunta da fronteira do MVP (Q3) você excluiu só o app nativo. Isso deixa três recursos que não estavam na descrição original. Eles aumentam bastante o tamanho do MVP, então vale confirmar a prioridade.

A. Sim, os três entram no MVP junto com o núcleo (registro rápido, organizadores, visão por organizador)
B. Entram no MVP, mas só depois que o núcleo estiver pronto (prioridade menor)
C. Não são descartados, mas ficam para depois do primeiro lançamento
D. Depende de cada um (especifique em Other)
X. Other (please specify)

[Answer]: C

## Consolidated Summary Confirmation

- Primeiros usuários: rede próxima (amigos, família e conhecidos convidados por você). [Q1]
- Sucesso do MVP: rapidez para registrar um gasto, retenção semanal após 30 dias e uso compartilhado (organizadores com 2+ membros ativos); além disso, o login precisa ser fácil, com ideia de integrar com conta Google/Gmail. [Q2]
- Fora da primeira versão: app mobile nativo (a primeira versão é web, funcionando bem no celular). [Q3]
- Orçamentos por categoria e importação de planilhas não são descartados, mas ficam para depois do primeiro lançamento. [Q9]
- Novo caso de uso no núcleo do MVP: dividir as despesas entre os membros de um organizador de forma proporcional à renda de cada um (ex.: você e sua esposa, que vão morar juntos). Isso substitui, para a divisão de despesas, o que Q9 deixava para depois. [Q10]
- Motivação: problema próprio com as planilhas. [Q4]
- Sustentação: gratuito agora, com plano pago (freemium) previsto se der certo. [Q5]
- Decisão de escopo e prioridade: só você (projeto solo). [Q6]
- Comunicação: nenhuma formal; as decisões acontecem nas aprovações deste fluxo. [Q7]
- Controlador LGPD: você, como pessoa física. [Q8]

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct

## Requested Changes Feedback

What should change?

[Answer]: "um ponto que eu lembrei que gostaria de adicionar e é muito importante, estou me mudando para morar junto com a minha mulher em breve e precisamos criar uma estrategia pra organizar a maneira de dividir as despesas baseado em quanto cada um ganha, então é um caso de uso também"

## Q10. [Produto] A divisão de despesas proporcional à renda de cada membro entra na primeira versão?

Você trouxe um caso de uso novo: você e sua esposa vão morar juntos e precisam dividir as despesas de acordo com quanto cada um ganha. Antes (Q9), a divisão de contas entre membros tinha ficado para depois do primeiro lançamento, então precisamos alinhar as duas respostas.

A. Sim, entra no MVP como parte do núcleo (registro rápido, organizadores, visão por organizador e divisão proporcional à renda)
B. Entra no MVP, mas só depois que o núcleo estiver pronto
C. Fica para depois do primeiro lançamento, como estava em Q9
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

As metas numéricas de duas métricas de sucesso não foram informadas. Para que sejam mensuráveis, a declaração de intenção propõe:

- [assumption] A1 — Meta de retenção semanal: pelo menos 40% dos usuários que se cadastraram continuam registrando ao menos um gasto por semana depois de 30 dias. O número não foi informado; é uma proposta inicial para tornar a métrica mensurável.
- [assumption] A2 — Meta de uso compartilhado: pelo menos 30% dos organizadores têm 2 ou mais membros ativos no primeiro mês após o lançamento. O número não foi informado; é uma proposta inicial para tornar a métrica mensurável.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: A. Accept assumptions
