# Decisões de Stack — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `functional-spec.md` e `rules.md` da U3, NFR8 e NFR11 de `requirements`, `contract-summary` e `technology-stack`. A stack em uso é a que a U1 instalou.

## Decisões

| Assunto | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| Envio do email de convite | SMTP pelo servidor, com a biblioteca Nodemailer. Localmente, o capturador de emails do Supabase local | O provedor ainda não foi escolhido, e todo provedor oferece SMTP; é o mesmo canal do email de confirmação (Q1) | O SDK de um provedor específico, que prende a escolha; o convite do Supabase Auth, que cria contas e pede chave de serviço |
| Código do convite | `crypto.randomBytes(32)` em base64url, com resumo SHA-256 | Biblioteca padrão do Node, sem dependência nova | UUID, com entropia menor |
| Telas | Componentes shadcn/ui e tokens do Orçabeto: Drawer ou DropdownMenu no seletor, AlertDialog no ConfirmDialog | Consistência com a U1 e a U2 | — |
| Testes | Vitest e Playwright com axe, como na U1 | Já fazem parte do `npm run verify` | — |

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR8.3 | O seletor, a aba Membros, os diálogos de confirmação e a faixa de convite atendem WCAG 2.1 AA, com uso completo por teclado e foco devolvido ao fechar. | O axe no Playwright não acha violação AA; um teste cria organizador, convida e sai só com o teclado. | NFR8 |
| NFR11.6 | O `npm run verify` continua passando, com o piso de 80% de linhas inalterado e os testes da U1 e da U2 verdes. | Saída do comando. | NFR11 |
