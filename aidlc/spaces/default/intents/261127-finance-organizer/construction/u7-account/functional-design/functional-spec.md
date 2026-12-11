# Especificação Funcional — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:**
- A U7 em `inception/units-generation/unit-of-work.md` (`unit-of-work`) e o mapa `unit-of-work-story-map.md` (`unit-of-work-story-map`).
- Histórias de `inception/user-stories/stories.md` (`stories`) que esta unidade implementa: US1.2, US1.3, US1.4, US1.6, US6.3 e a parte da U7 em US6.2 (a confirmação com "EXCLUIR", apagar perfil e aceites, publicar `AccountDeleted` e o teste de ponta a ponta).
- FR1.2–FR1.5, FR9.2–FR9.4, NFR7, NFR13 e NFR14 de `inception/requirements-analysis/requirements.md` (`requirements`).
- O Account, o SignInArea e o ProfileArea em `inception/domain-design/components.md` (`components`).
- `AccountPortV1`, o evento `AccountDeleted` com a ordem da exclusão e o ponto de extensão `ProfileItemV1` em `inception/contract-design/contract-summary.md` (`contract-summary`).
- As respostas Q1–Q7 de `functional-design-questions.md`.

**Fontes da verdade:** os dados estão em `entities.md` e as decisões em `rules.md`. Este arquivo é a fonte da verdade dos fluxos e das transições de estado. O diagrama e o resumo das regras abaixo são derivados.

## Fluxos

### F1. Criar conta por email com o aceite (T1)

1. Na T1, aba "Criar conta", a pessoa preenche nome, email e senha (BR1.1–BR1.3, U1).
2. Abaixo dos campos fica a caixa "Li e aceito a política de privacidade e os termos de uso", com os dois nomes como links. Tocar num link abre o texto por cima da T1. Ao fechar, os campos continuam preenchidos e o foco volta ao link (BR21.1).
3. A pessoa toca em "Criar conta".
   - Sem a caixa marcada, nada é criado e aparece "Para criar a conta, aceite a política de privacidade e os termos de uso." (BR21.2).
   - Com a caixa marcada, o servidor confere o aceite, cria o cadastro no provedor com o `SignupAcceptance` (versões atuais e momento do aceite) e envia o email de confirmação, como na U1 (AC1.1.1).
4. Na primeira entrada depois de confirmar, a ativação grava o `UserProfile`, o `PolicyAcceptance` (com o momento do formulário e `channel: signup-form`) e publica `AccountActivated`, numa única operação (BR21.3). A pessoa chega ao espaço pessoal.
5. Se as versões do `SignupAcceptance` não forem mais as atuais na ativação, a pessoa passa antes por F3 (BR21.4).
6. O `SignupAcceptance` só vale quando a ativação vem da confirmação daquele cadastro (BR21.25). Um cadastro nunca confirmado e nunca ativado é removido do provedor 7 dias depois (BR21.24).

### F2. Entrar com Google (T1)

1. Na T1, a pessoa toca em "Entrar com Google" e vai ao Google.
2. Na volta:
   - Cancelou: volta à T1 sem mensagem. Falhou: volta à T1 com "Não foi possível entrar com o Google. Tente de novo." (BR21.8).
   - Autorizou: entra com o email verificado do Google.
3. Mesmo email de uma conta existente: é a mesma pessoa e os mesmos dados (BR21.7). Se aquele cadastro por email nunca foi confirmado, a senha dele deixa de valer e o `SignupAcceptance` dele é descartado (BR21.25).
4. Pessoa com perfil ativado e aceite atual: vai ao Início (BR21.6). Atualiza a cópia do email do perfil se diferir (BR21.21).
5. Pessoa sem perfil ativado: vai a F3 com o primeiro aceite (BR21.5). O nome de exibição vem do nome da conta Google, com o recurso de BR1.3.

### F3. "Antes de começar" (aceite no primeiro acesso pelo Google e a cada versão nova)

1. Qualquer página protegida, para quem não tem aceite das versões atuais, leva a "Antes de começar" (BR21.4). Ações protegidas são recusadas sem efeito, e a tela mantém o que estava digitado (BR21.22).
2. A tela mostra:
   - no primeiro acesso: "Para usar o Orçabeto, leia e aceite a política de privacidade e os termos de uso.";
   - numa versão nova: "Atualizamos nossa política de privacidade e/ou nossos termos de uso.", com a data de vigência;
   - os links dos textos, a caixa de aceite, "Continuar" (desabilitado até a caixa ser marcada) e "Sair";
   - "Excluir minha conta", só para quem já tem perfil;
   - "Não quero criar a conta", só para quem ainda não tem perfil (BR21.24).
3. "Continuar":
   - primeiro acesso: faz a ativação de BR21.3 com `channel: before-you-start` e leva ao espaço pessoal;
   - versão nova: acrescenta um `PolicyAcceptance` e leva à página que a pessoa tentou abrir;
   - em ambos, grava as versões mostradas na tela; se a versão atual mudou com a tela aberta, nada é gravado e a tela mostra o texto novo (BR21.4).
4. "Sair" faz F6. Fechar a tela não cria nada, e ela volta na próxima entrada (BR21.5).
5. "Não quero criar a conta" remove a pessoa do provedor e leva à T1 com "Nada foi guardado." (BR21.24).

### F4. Recuperar a senha (T2)

1. Na T1, "Esqueci minha senha" abre a T2, com o email digitado na T1 já preenchido, sem passar pela URL (BR21.20).
2. "Enviar link" valida o email (BR1.1) e mostra sempre "Se houver uma conta com este email, enviamos um link para criar uma nova senha.", com a mesma forma e tempo aproximado exista ou não a conta (BR21.9). Só envia quando a conta existe, dentro do limite de envio do provedor; o produto não guarda o email.
3. O link abre uma página com "Continuar". Tocar nele gasta o link e abre "Criar nova senha" quando o link é o mais recente, não foi usado e tem menos de 1 hora (BR21.10). Senão:
   - já usado: "Este link já foi usado" e "Pedir outro link";
   - expirado ou trocado por um mais novo: "Este link expirou" e "Pedir outro link".
4. "Salvar" com uma senha válida (BR1.2):
   - troca a senha, e a antiga deixa de funcionar;
   - encerra as sessões dos outros aparelhos;
   - mantém este aparelho conectado e leva ao Início com "Senha alterada." (BR21.11).
5. O link confirma o email de um cadastro nunca confirmado e descarta o `SignupAcceptance` dele (BR21.25). Quem ainda não tem perfil ativado passa por F3 antes do Início.

### F5. Sessão de 30 dias

1. Cada página ou ação com a sessão conta como uso e atualiza o último uso do aparelho (BR21.12).
2. Até 30 dias depois do último uso, a pessoa continua conectada (AC1.4.1). Com mais de 30 dias, a sessão expira:
   - uma página vai à T1;
   - uma ação é recusada sem efeito e a tela mostra "Sua sessão terminou. Entre de novo para continuar.", mantendo o que estava digitado (BR21.22, AC1.4.2).

### F6. Sair (T13)

1. No Perfil, a pessoa toca em "Sair".
2. A sessão daquele aparelho termina no provedor, os cookies são apagados e a pessoa vai à T1 (BR21.13).
3. Voltar com o botão do navegador não mostra dados. Os outros aparelhos continuam conectados (AC1.4.3).

### F7. Perfil: Tema e Privacidade e dados (T13)

1. O Perfil da U1 ganha os itens da U7 pelo ponto de extensão `ProfileItemV1`, na ordem de `mockups.md`: Tema, Privacidade e dados, Sair e Excluir minha conta (destrutivo).
2. Tema: um grupo de três opções (Automático, Claro, Escuro). A escolha vale na hora e fica guardada no aparelho (BR21.15).
3. Privacidade e dados (BR21.14):
   - os links da política e dos termos atuais;
   - "Você aceitou em DD/MM/AAAA" com as versões;
   - os direitos de titular;
   - o email para pedidos, que vem do ambiente;
   - "Respondemos em até 15 dias".

### F8. Excluir minha conta (T13, ConfirmDialog)

1. "Excluir minha conta" abre o ConfirmDialog destrutivo, com o que será apagado e o que fica (BR21.16).
2. O campo "Digite EXCLUIR para confirmar" habilita "Excluir conta" só com o texto exato. "Cancelar" fecha sem efeito.
3. "Excluir conta" mostra "Excluindo…" e roda a operação tudo ou nada de BR21.17:
   1. publica `AccountDeleted`, e as reações rodam na ordem do catálogo:
      - Organizers (U3) apaga os organizadores em que a pessoa é a única participante (`OrganizerDeleted`, com as limpezas da U2, da U4 e da U6);
      - nos organizadores com outros membros, passa a posse quando ela era dona e a transforma em ex-membro (`MembershipEnded`, com o congelamento e a limpeza da U6);
      - apaga os convites pendentes para o email dela;
      - depois, a reação do Account registrada no catálogo como "Ledger (U4)" apaga os cartões;
   2. apaga os aceites e o perfil;
   3. remove a pessoa do provedor de autenticação e todas as sessões dela, na mesma transação.
4. Com sucesso, este aparelho vai à T1 com "Sua conta foi excluída." (BR21.18). Os outros aparelhos vão à T1 no próximo uso.
5. Com falha, nada é apagado. O diálogo continua aberto com "Não foi possível excluir sua conta. Nada foi apagado. Tente de novo." e o foco no botão.
6. Um segundo pedido da mesma pessoa não apaga nada a mais (BR21.18).
7. Sessão expirada com o diálogo aberto: o pedido é recusado sem efeito e a tela diz "Sua sessão terminou. Entre de novo para continuar." (BR21.22).
8. Ação de outro aparelho durante a exclusão: se gravou antes, é apagada junto; se chega depois, é recusada porque a sessão não existe mais (BR21.17).

## Estados

### Conta da pessoa

```mermaid
stateDiagram-v2
    [*] --> Pendente: criar conta por email com aceite
    Pendente --> AguardandoAceite: confirmou, versões mudaram
    Pendente --> Ativa: primeira entrada com aceite atual (BR21.3)
    [*] --> AguardandoAceite: primeira volta do Google
    AguardandoAceite --> Ativa: Continuar com aceite (BR21.5)
    Ativa --> AguardandoAceite: nova versão publicada (BR21.4)
    AguardandoAceite --> Ativa: novo aceite
    Ativa --> Excluida: exclusão concluída (BR21.17)
    AguardandoAceite --> Excluida: exclusão concluída
    Excluida --> [*]
    Pendente --> Removida: 7 dias sem ativação (BR21.24)
    AguardandoAceite --> Removida: desistiu ou 7 dias sem perfil
    Removida --> [*]
```

Texto equivalente:

| De | Para | Quando |
|---|---|---|
| (início) | Pendente | Criou conta por email com a caixa marcada. |
| Pendente | Ativa | Primeira entrada depois de confirmar, com o aceite nas versões atuais. |
| Pendente | Aguardando aceite | Primeira entrada depois de confirmar, mas as versões mudaram. |
| (início) | Aguardando aceite | Primeira volta do Google autorizado. Nada é criado no produto. |
| Aguardando aceite | Ativa | "Continuar" com a caixa marcada. |
| Ativa | Aguardando aceite | Uma versão nova da política ou dos termos entrou em vigor. |
| Ativa ou Aguardando aceite | Excluída | A exclusão terminou. Exige perfil. |
| Pendente ou Aguardando aceite sem perfil | Removida | "Não quero criar a conta" ou 7 dias sem ativação (BR21.24). |

### Sessão de um aparelho

| De | Para | Quando |
|---|---|---|
| (início) | Ativa | Entrou por email e senha ou pelo Google. |
| Ativa | Ativa | Usou com até 30 dias desde o último uso. |
| Ativa | Expirada | Mais de 30 dias sem uso (BR21.12). |
| Ativa | Encerrada por sair | "Sair" neste aparelho (BR21.13). |
| Ativa | Encerrada pela troca de senha | A senha foi trocada em outro aparelho (BR21.11). |
| Ativa | Encerrada pela exclusão | A conta foi excluída (BR21.18). |

### Link de recuperação

| De | Para | Quando |
|---|---|---|
| (início) | Emitido | Pedido na T2 para um email com conta. |
| Emitido | Usado | A nova senha foi salva. |
| Emitido | Expirado | Passou 1 hora. |
| Emitido | Trocado | Um link mais novo foi pedido. |

## Relações entre entidades (derivado de `entities.md`)

```mermaid
erDiagram
    UserProfile ||--|{ PolicyAcceptance : "aceita"
    LegalDocumentVersion ||--o{ PolicyAcceptance : "politica aceita"
    LegalDocumentVersion ||--o{ PolicyAcceptance : "termos aceitos"
    UserProfile ||--o{ DeviceSession : "conectada em"
    UserProfile ||--o| PasswordRecoveryLink : "link valido"
    UserProfile ||--o{ Card : "U4"
```

Texto equivalente:
- Uma pessoa tem um ou mais aceites.
- Cada aceite cita uma versão da política e uma dos termos.
- A pessoa tem uma sessão por aparelho conectado e no máximo um link de recuperação válido.
- Os cartões são da U4.

## Resumo das regras (derivado de `rules.md`)

| Regra | Em uma frase |
|---|---|
| BR21.1 | Ler a política e os termos antes de criar a conta, sem perder o digitado. |
| BR21.2 | Sem aceite, nenhuma conta é criada. |
| BR21.3 | Ativação grava perfil, aceite e `AccountActivated` juntos. |
| BR21.4 | Só entra quem aceitou as versões atuais. |
| BR21.5 | Pelo Google, aceitar antes de qualquer coisa ser criada. |
| BR21.6 | Google leva ao espaço pessoal. |
| BR21.7 | Mesmo email, mesma pessoa. |
| BR21.8 | Cancelar no Google volta à T1 sem erro técnico. |
| BR21.9 | O pedido de recuperação não revela contas. |
| BR21.10 | Link de uso único, até 1 hora, só o mais recente vale. |
| BR21.11 | Nova senha encerra os outros aparelhos. |
| BR21.12 | 30 dias sem uso expiram a sessão. |
| BR21.13 | Sair encerra só este aparelho. |
| BR21.14 | Privacidade e dados com textos, canal e prazo. |
| BR21.15 | Tema no aparelho. |
| BR21.16 | Confirmar com "EXCLUIR". |
| BR21.17 | Exclusão tudo ou nada, na ordem do contrato. |
| BR21.18 | Depois da exclusão, o acesso não existe. |
| BR21.19 | Nada sobra, e os totais compartilhados não mudam. |
| BR21.20 | Nada pessoal em telas, URLs, logs ou eventos. |
| BR21.21 | Email do provedor e nome do perfil. |
| BR21.22 | Recusa sem perder o digitado. |
| BR21.23 | Textos com versão e vigência. |
| BR21.24 | Quem não ativou pode desistir, e o provedor é limpo em 7 dias. |
| BR21.25 | Aceite do formulário só com a confirmação daquele cadastro. |

## Portas que a U7 usa e entrega

- **Entrega `AccountPortV1.getCurrentPerson`** (já existe da U1), agora com o email do provedor e o nome do perfil (BR21.21). Nenhuma operação nova na porta.
- **Publica `AccountDeleted`** (contrato 5), que é o primeiro publicador desse evento no código. Os assinantes já estão registrados: Organizers (U3) e Ledger (U4). Os eventos em cadeia `OrganizerDeleted` e `MembershipEnded` levam às reações da U2, da U4 e da U6. O catálogo `catalog.asyncapi.yaml` não muda.
- **Registra itens de Perfil** pelo `ProfileItemV1`: `theme`, `privacy`, `sign-out` e `delete-account` (destrutivo).
- **Usa o provedor de autenticação** pelo adaptador do Account para:
  - entrar com Google e ligar identidades pelo email;
  - enviar o link de recuperação e trocar a senha;
  - encerrar sessões;
  - remover a pessoa.

## Pontos para o NFR Design

- **Exclusão tudo ou nada com o provedor:** a remoção da pessoa no provedor entra na mesma transação das reações (BR21.17), o que responde à pergunta em aberto do contrato 5. Como o provedor guarda as pessoas no mesmo banco, uma função do banco pode fazer essa remoção na transação. O NFR Design só escolhe a forma. Se concluir que não cabe, a regra volta ao Desenho Funcional antes do código; nenhum estado intermediário é aceito.
- **Limpeza de cadastros sem ativação:** a remoção automática 7 dias depois do cadastro (BR21.24) precisa de uma tarefa agendada no banco ou equivalente no plano gratuito.
- **30 dias sem uso no plano gratuito:** o tempo máximo de inatividade da sessão no provedor pode não estar disponível no plano gratuito. O NFR Design decide como contar o último uso por aparelho (BR21.12), sem guardar dado pessoal novo.
- **Conferência do aceite a cada página:** BR21.4 roda em toda página e ação protegida. O NFR Design decide como fazê-la sem uma ida extra ao banco a cada pedido, por exemplo guardando a versão aceita junto da sessão.
- **Tema sem piscar:** o tema do aparelho precisa valer antes de a página aparecer (BR21.15).
- **Encerrar os outros aparelhos:** encerrar as sessões dos outros aparelhos na troca de senha (BR21.11) e todas na exclusão (BR21.18) depende do provedor.
- **Limite de envio de emails de recuperação:** o limite por email é o do provedor (BR21.9); o NFR Design confere esse limite no plano gratuito e a resposta com o mesmo tempo aproximado exista ou não a conta.
- **Tempo da exclusão:** a exclusão de quem tem muitos lançamentos no espaço pessoal precisa caber no tempo máximo de execução do plano gratuito da Vercel (pergunta em aberto do contrato 5, U3 e U4).

## Fora desta unidade

- Criar conta, confirmar email e reenviar o link (U1). A U7 só acrescenta o aceite ao formulário.
- O ex-membro, a posse e o espaço pessoal na reação a `AccountDeleted` (U3); os cartões (U4); as categorias (U2); a renda e as cotas congeladas (U6). A U7 dispara e verifica de ponta a ponta.
- Exportar meus dados (U5), Cartões e Recorrentes (U4) e Categorias (U2) no Perfil.
- Mudar o nome de exibição ou o email no Perfil: não está nos requisitos.
- Revisão jurídica dos textos: o dono do produto revisa a versão 1 antes de abrir o produto para pessoas de fora (Q5).

## Suposições

- O provedor de autenticação liga automaticamente a identidade Google a uma conta de email e senha com o mesmo email verificado, e descarta a senha de um cadastro nunca confirmado (BR21.7). O NFR Design confere isso na configuração do provedor.
- O link de recuperação vale 1 hora, que é o padrão usual dos provedores (BR21.10).
- A tela "Antes de começar" é nova. Ela segue os padrões de formulário e de diálogo do Orçabeto e não precisou de novo mockup.
- As pessoas de homologação criadas antes da U7 não têm aceite. Elas passam por "Antes de começar" na próxima entrada (BR21.4).
