# Componentes Lógicos — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** os requisitos não funcionais da U3 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Componente | O que a U3 acrescenta | Requisitos |
|---|---|---|
| Organizers, domínio | Nome do organizador, papéis, quem pode o quê, estados do convite e da participação | NFR9.14 |
| Organizers, aplicação | Criar, trocar e apagar; convidar, reenviar, cancelar, abrir e aceitar; sair e remover; `listActiveMembers` e `getMembershipLabels`; reação a `AccountDeleted`; publicação de `OrganizerCreated`, `OrganizerDeleted` e `MembershipEnded` | NFR3.13, NFR9.11, NFR9.12 |
| Organizers, infraestrutura | Repositórios e as chamadas às funções restritas; adaptador SMTP com prazo de 5 s | NFR4.6, NFR9.13 |
| Ledger | Leitura `countOrganizerTransactions` | NFR1.11 |
| Plataforma | Duas funções novas na lista de `withServerCall`; a ação `invite_open` no limitador; códigos de rota novos no registrador | NFR3.15, NFR3.16, NFR13.9 |
| Telas | Seletor (OrganizerSwitcher), aba Membros (T12), ConfirmDialog, faixa de convite em T1, rota `/convite` e o autor na lista | NFR8.3 |
| Banco | Uma migração gerada (colunas, tabela e índices) e uma escrita à mão (políticas, funções e contadores) | NFR3.12, NFR10.7 |

**Falhas e alcance:**
- O provedor de email é a única dependência externa nova. A falha dele afeta só o envio; o convite fica gravado.
- Uma falha num assinante de `OrganizerDeleted` desfaz o apagamento inteiro.

**Infraestrutura nova:** as variáveis SMTP no servidor, em homologação e produção, apontando para o provedor escolhido. Localmente, o capturador do Supabase local.

**Acessibilidade (NFR8.3):**
- O seletor é uma lista de opções com o atual marcado.
- Os diálogos de confirmação levam o foco ao botão de cancelar e o devolvem ao fechar.
- A faixa de convite é anunciada como região.
