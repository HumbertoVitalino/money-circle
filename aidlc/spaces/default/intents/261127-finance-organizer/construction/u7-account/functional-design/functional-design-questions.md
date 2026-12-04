# Perguntas do Desenho Funcional — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:**
- A U7 em `unit-of-work.md`, com as notas deixadas para esta unidade: a fonte da verdade do nome e do email (R-06) e a ordem da exclusão (R-02).
- As histórias US1.2, US1.3, US1.4, US1.6, US6.2 e US6.3.
- Os requisitos FR1.2–FR1.5, FR9.2–FR9.4, NFR7 e NFR14.
- O Account e o ProfileArea em `components.md`, e em `contract-summary.md` o evento `AccountDeleted` com a pergunta em aberto sobre a remoção no Supabase Auth.
- O que a U1, a U3, a U4 e a U6 já construíram: o perfil ativado, o espaço pessoal, as reações a `AccountDeleted` (organizadores, ex-membro, cartões) e a `MembershipEnded` e `OrganizerDeleted`.

**Decisões que este desenho toma sem perguntar** (seguem os requisitos ou o que já está construído; ficam registradas como premissas no `functional-spec.md`):
- O email da pessoa vem do provedor de autenticação, que é a fonte da verdade; o perfil guarda uma cópia, atualizada quando a pessoa entra. O nome de exibição é do perfil (R-06).
- A exclusão é tudo ou nada, incluindo o acesso: se qualquer parte falhar, nada é apagado e a pessoa vê o erro. A forma técnica de garantir isso fica para o NFR Design.
- Cancelar no Google volta para a tela de entrada sem erro técnico (AC1.2.3); o pedido de recuperação mostra sempre a mesma mensagem, exista ou não o email (como AC1.1.3).
- "Sair" encerra a sessão só no aparelho em uso (NFR14).

## Q1. [Produto] O aceite da política no primeiro acesso pelo Google

Quem cria a conta por email marca o aceite no formulário da T1 (AC1.6.2). Quem entra pelo Google pela primeira vez não passa por esse formulário, e a conta não pode existir sem o aceite (FR9.3).

A. Depois de autorizar no Google, quem ainda não aceitou vê a tela "Antes de começar", com os links da política e dos termos e a caixa de aceite; o espaço pessoal só é criado depois do aceite; se fechar sem aceitar, nada é criado no produto e a tela aparece de novo na próxima entrada
B. A caixa de aceite fica na T1, acima de "Entrar com Google", e precisa estar marcada para o botão funcionar, mesmo para quem já tem conta
X. Other (please specify)

[Answer]: A

## Q2. [Produto] Quando a política ou os termos ganham uma versão nova

O aceite fica registrado com a versão (AC1.6.3). Falta decidir o que acontece com quem aceitou uma versão anterior.

A. Na próxima entrada, a pessoa vê o pedido de aceite da versão nova e só segue depois de aceitar; o novo aceite fica registrado com data e versão, e quem não aceita pode sair ou excluir a conta
B. Só um aviso no início, com o link para o texto novo, sem bloquear; o aceite registrado continua sendo o da versão anterior
C. Nada neste MVP: só quem cria conta aceita a versão do momento
X. Other (please specify)

[Answer]: A

## Q3. [Produto] Onde fica guardado o Tema (Automático, Claro, Escuro)

A. No aparelho: vale só naquele navegador, e o produto não guarda nada novo sobre a pessoa
B. No perfil: vale em todos os aparelhos em que a pessoa entrar
X. Other (please specify)

[Answer]: A

## Q4. [Compliance] O canal e o prazo para pedidos de titulares (FR9.4)

"Privacidade e dados" mostra o email para pedidos de acesso, correção e exclusão, e o prazo de resposta informado na política (AC6.3.1).

A. Um endereço próprio para isso (por exemplo `privacidade@` no domínio do produto), configurado no ambiente e não no código, com prazo de resposta de até 15 dias
B. O email que você já usa para o projeto, configurado no ambiente, com prazo de resposta de até 15 dias
X. Other (please specify)

[Answer]: A

## Q5. [Compliance] O texto da política de privacidade e dos termos de uso (versão 1)

A. Eu escrevo um rascunho da versão 1 a partir do que o produto faz (dados coletados, finalidade, renda com consentimento, Supabase em São Paulo, Vercel, por quanto tempo os dados ficam, direitos do titular), marcado para você revisar antes de abrir o produto para pessoas de fora; não é orientação jurídica
B. Você fornece os textos; até lá, a U7 usa um texto provisório marcado "em revisão"
X. Other (please specify)

[Answer]: A

## Q6. [Segurança] Os outros aparelhos depois de trocar a senha pela recuperação

A senha antiga deixa de funcionar quando a nova é salva (AC FR1.3). Falta decidir o que acontece com as sessões já abertas em outros aparelhos.

A. Trocar a senha encerra a sessão em todos os outros aparelhos; o aparelho em que a senha foi trocada continua conectado
B. As sessões abertas continuam até expirarem pelos 30 dias sem uso
X. Other (please specify)

[Answer]: A

## Q7. [Segurança] O que a exclusão da conta exige além de digitar "EXCLUIR"

A. Só digitar "EXCLUIR", como dizem os requisitos (FR9.2, AC6.2.1)
B. Digitar "EXCLUIR" e, se a pessoa entrou há mais de 15 minutos, entrar de novo antes de confirmar
X. Other (please specify)

[Answer]: A
