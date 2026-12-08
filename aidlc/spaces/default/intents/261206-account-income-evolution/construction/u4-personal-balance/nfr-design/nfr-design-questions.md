# Perguntas do desenho não funcional — U4 (patrimônio, saldo, painel e Pendências)

Os requisitos não funcionais de U4 já fixam metas, funções restritas, testes e a stack. Ao conferir o banco para desenhar a segurança, apareceu uma lacuna que nenhuma etapa anterior resolveu, e que muda tabela, contrato e privacidade. Só ela é perguntada aqui; o resto do desenho segue os requisitos.

## Q1. [Arquitetura] Como a pessoa reencontra os organizadores que deixou

**Contexto.** Quando alguém sai de um organizador (ou é removido), `app.end_membership` marca o vínculo como encerrado e apaga a pessoa dele (`person_id`, nome e último uso ficam vazios; `supabase/migrations/20261206151733_u1_income_profile.sql`, linhas 696 a 702). Isso foi decidido na primeira entrega, para que os outros membros não vejam mais quem saiu. A marca que guarda a pessoa (contrato 16) dura só a transação da saída.

O desenho funcional de U4 (BR3.3) e os requisitos de segurança (NFR2.24) dizem que, depois da saída, os meses daquele organizador até o mês da saída continuam no saldo da pessoa, lidos "pela participação encerrada que é dela", achada por `auth.uid()`. Hoje não há como achar essa participação: o banco não guarda mais de quem ela era. Sem uma decisão, a função restrita das somas e `app.my_left_month_splits` não têm o que ler, e o saldo dos meses passados muda no dia da saída (o que BR3.3 quis evitar).

**Qual caminho seguir?**

A. **(Recomendado)** Uma tabela nova do Organizers, `app.membership_exit` (`membership_id` como chave, `person_id`, `organizer_id`, `ended_month`), gravada pelo próprio `app.end_membership` nos motivos `left` e `removed`, antes de apagar a pessoa do vínculo. RLS ligada e forçada: cada pessoa lê só as próprias linhas, e `authenticated` não grava nada nela. Os outros membros continuam sem saber quem saiu. A exclusão de conta apaga as linhas da pessoa, junto com o resto. As duas leituras novas (a função das somas e `app.my_left_month_splits`) acham os vínculos encerrados por ela. Consequência: as saídas feitas antes de U4 (só existem em homologação; a produção nunca foi publicada) não têm como ser religadas, e esses organizadores somem do saldo de quem saiu.

B. Parar de apagar a pessoa do vínculo encerrado e mudar as políticas de leitura de `app.membership` para que os outros membros não a vejam. Evita a tabela nova, mas mexe na privacidade da primeira entrega, nas políticas de RLS de `app.membership` e em todas as leituras que hoje contam com `person_id` vazio.

C. Desistir da leitura dos organizadores deixados: no dia da saída, os meses daquele organizador saem do saldo da pessoa. Simplifica U4, mas volta atrás em BR3.3 e na resposta Q5 do desenho funcional, e o saldo de meses passados muda sem a pessoa ter mexido em nada.

X. Other (please specify)

[Answer]: A
