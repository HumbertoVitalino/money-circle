# Decisões de stack — U3 ("de quem é" e confirmação)

**Entradas:** a stack atual (`technology-stack`), ADR-014, o desenho funcional de U3 e os requisitos de U1 e U2.

U3 não muda a stack. Tudo cabe no que já existe.

## Decisões

| Decisão | Escolha | Motivo |
|---|---|---|
| Onde fica a regra da situação | Gatilho PL/pgSQL no PostgreSQL, nas três tabelas (BR3.6) | É o único lugar que vê toda gravação, inclusive as das funções que escrevem ocorrências e parcelas, sem dar UPDATE das colunas a `authenticated` (ADR-014). A mesma regra existe no domínio em TypeScript para a tela e os dublês, com teste de equivalência (NFR8.7). |
| Resposta e saída | Funções `security definer`, `search_path` vazio, como as restritas de hoje | Padrão de `app.freeze_split_on_exit` e `app.month_split`. |
| Ponte com `split_mode` | No mesmo gatilho da situação, antes dela (NFR3.20) | Uma ordem só, sem depender do nome dos gatilhos. Sai com a coluna. |
| Índices das pendências | Índices parciais por pessoa e situação nas três tabelas (NFR1.31) | As pendências são poucas perto do total de gastos; o índice parcial fica pequeno, não pesa na gravação comum e atende às duas listas e à saída. Alternativa recusada: índice composto `(organizer_id, confirmation_status)`, que obrigaria a ler organizador por organizador. |
| Versão vista na resposta | Coluna `confirmation_revision` (inteiro) nas três tabelas, que o gatilho aumenta a cada mudança que reabre a confirmação (NFR3.16) | Garante que a resposta vale para o que a pessoa viu. Alternativa recusada: comparar o valor e a data enviados pela tela, que não cobre a mudança de quem é nem as séries e compras. |
| Marca dos caminhos restritos | Aceita pelo gatilho só com `current_user` igual ao dono das funções restritas (NFR2.16) | Uma sessão `authenticated` consegue ligar qualquer `set_config`; a marca sozinha não protege. Alternativa recusada: tabela de controle por transação, mais pesada e sem ganho. |
| Reação à saída | Assinante de `MembershipEnded` no barramento em processo que existe, depois do IncomeSplit | Padrão de `on-membership-ended.ts` do IncomeSplit; mesma transação da saída. |
| Domínio de valores | Um tipo TypeScript, um check no banco, um esquema `zod` e as opções do `OwnershipChoice`, derivados da mesma constante | ADR-014; evita os valores divergirem. |
| Tela | `OwnershipChoice` com o `radiogroup` nativo e Radix só onde já é usado (lista de membros); sem biblioteca nova | `interaction-spec.md`; mesma base do `SplitModeSection` que sai. |
| Testes | Vitest (unidade, componentes, integração contra o Supabase local) e Playwright com o axe | `team.md`, Testing Posture. |

## Qualidade e acessibilidade

- WCAG 2.1 AA (NFR6). NFR6.3: `OwnershipChoice` é um `radiogroup` com legenda "De quem é", operável só com o teclado (Tab entra, setas mudam, Espaço marca), e as frases de confirmação e de reconfirmação são ligadas ao grupo por `aria-describedby`. As marcas da lista são texto, não só cor. O axe passa no registro rápido, na edição com as ações de confirmação e na lista com as marcas.
- Formatação, lint e tipos como hoje (Prettier, ESLint sem aviso, TypeScript `strict`).
