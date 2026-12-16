# Mapa de Histórias por Unidade

**Entradas:** `inception/user-stories/stories.md` (stories, US1.1 a US7.2), `unit-of-work.md`, `inception/refined-mockups/mockups.md` (R1 a R14) e `inception/requirements-analysis/requirements.md` (requirements).

Cada linha é uma história. Toda unidade nomeada numa linha rastreia todos os critérios de aceite daquela história no seu desenho funcional, na parte que ela implementa.

## Mapa

| História | Unit ID | Directory | Parte de cada unidade |
|---|---|---|---|
| US1.1 | U1 | u1-thin-slice | Fontes de rendimento, histórico do valor e encerramento |
| US1.2 | U1 | u1-thin-slice | Divisão pela renda do perfil, consentimento novo e estado "esperando" |
| US1.3 | U2 | u2-personal-income | Ajuste do mês, entrada avulsa, recálculo e congelamento |
| US1.4 | U4 | u4-personal-balance | Boas-vindas, "Fazer depois" e patrimônio |
| US1.5 | U1 | u1-thin-slice | Migração (AC1.5.3, AC1.5.4) e organizadores só com gastos (AC1.5.1, AC1.5.2), na mesma entrega |
| US2.1 | U3 | u3-expense-ownership | "De quem é" com três opções |
| US2.2 | U3 | u3-expense-ownership | Confirmar, recusar e decidir depois da recusa |
| US2.3 | U3 | u3-expense-ownership | Reconfirmar depois de uma mudança |
| US3.1 | U4 | u4-personal-balance | Saldo do mês, saldo acumulado e "parcial" |
| US3.2 | U4 | u4-personal-balance | Recálculo dos meses seguintes |
| US3.3 | U4 | u4-personal-balance | Painel geral, gastos por organizador e categoria, lista do mês |
| US3.4 | U4 | u4-personal-balance | Tela de Pendências (as confirmações vêm de U3; os convites de cartão entram com U5) |
| US3.5 | U4 | u4-personal-balance | Topo do organizador com saídas e minha parte |
| US4.1 | U5 | u5-shared-cards | Componente Cards e cartões no painel |
| US4.2 | U5 | u5-shared-cards | Convite, aceite, saída e fim do compartilhamento |
| US4.3 | U5 | u5-shared-cards | Compra no cartão compartilhado e mês da fatura no saldo |
| US4.4 | U5 | u5-shared-cards | Fatura sem o Pessoal do outro |
| US4.5 | U5 | u5-shared-cards | Pagamento e situação da fatura |
| US4.6 | U5 | u5-shared-cards | Repasse da parte da convidada |
| US5.1 | U6 | u6-savings | Caixinhas, aplicar, resgatar, atualizar e arquivar |
| US6.1 | U7 | u7-benefits | Benefícios, recargas, saldo e "Onde gastei" |
| US6.2 | U7 | u7-benefits | Gasto pago com VR/VA |
| US6.3 | U7 | u7-benefits | Textos legais novos e aceite |
| US7.1 | U1; U2; U3; U4; U5; U6; U7 | u1-thin-slice; u2-personal-income; u3-expense-ownership; u4-personal-balance; u5-shared-cards; u6-savings; u7-benefits | Cada unidade isola e testa os seus dados (AC7.1.1, AC7.1.2, AC7.1.4); U4 cuida da exportação sem dados da pessoa (AC7.1.3) |
| US7.2 | U1; U2; U4; U5; U6; U7 | u1-thin-slice; u2-personal-income; u4-personal-balance; u5-shared-cards; u6-savings; u7-benefits | Cada unidade que guarda dado da pessoa reage a `AccountDeleted` na ordem do ADR-018; U1 cria o teste de ordem e o de congelamento antes de apagar |

Reached through: existing: a aplicação web publicada (Perfil, organizador, registro rápido) e as telas novas que cada unidade constrói.

## Histórias que passam por várias unidades

- **US7.1:** é transversal. Cada unidade faz o isolamento e os testes dos seus próprios dados (Q2).
- **US7.2:** é transversal. Cada unidade que guarda dado da pessoa entra na ordem de `AccountDeleted`. U3 não guarda dado novo da pessoa, porque os gastos já são apagados pelo caminho de exclusão de organizador que existe.

## Telas e comandos por unidade

Toda tela, controle e comando de `mockups.md` tem uma unidade que o constrói:

| Tela | Unidade |
|---|---|
| R1 Painel geral | U4; blocos de cartões (U5), caixinhas (U6) e VR/VA (U7) |
| R2 Aceite e boas-vindas | U4 (boas-vindas e patrimônio); U7 (textos novos e aceite) |
| R3 Rendimentos e patrimônio | U1 (fontes); U4 (patrimônio) |
| R4 Entradas do mês (`MonthIncomeDialog`) | U2 |
| R5 Entrada avulsa | U2 (diálogo e gravação); U4 (abertura pelo painel) |
| R6 Gastos do mês com filtros | U4 |
| R7 Pendências (`PendingList`) | U4; itens de confirmação de U3; convites de cartão de U5 |
| R8 Organizador | U1 (Divisão esperando); U3 (marcas de confirmação na lista); U4 (topo com saídas e minha parte) |
| R9 Registro rápido | U1 (sem entrada); U3 (`OwnershipChoice`); U5 (cartão compartilhado); U7 (`PaidWithField`) |
| R10 Cartões | U5 |
| R11 Compartilhar (`CardShareDialog`) | U5 |
| R12 Fatura (`InvoiceView`) | U5 |
| R13 Investimentos | U6 |
| R14 VR/VA | U7 |
| Perfil > Privacidade e Conta (textos) | U7 |

## Ordem de implementação dentro de cada unidade

Cada unidade segue a mesma ordem, testando cada camada antes de passar à próxima (`team.md`, Testing Posture: test-after):
1. migração e segurança (RLS, privilégios, funções restritas), com os testes de integração;
2. domínio;
3. casos de uso e porta, com os dublês em memória;
4. reação a eventos;
5. telas e componentes de interface, com os testes de componente;
6. testes ponta a ponta com o axe.

## Verificação de cobertura

- As 25 histórias têm pelo menos uma unidade.
- Todas as unidades têm linhas:
  - U1: US1.1, US1.2, US1.5, US7.1, US7.2;
  - U2: US1.3, US7.1, US7.2;
  - U3: US2.1 a US2.3, US7.1;
  - U4: US1.4, US3.1 a US3.5, US7.1, US7.2;
  - U5: US4.1 a US4.6, US7.1, US7.2;
  - U6: US5.1, US7.1, US7.2;
  - U7: US6.1 a US6.3, US7.1, US7.2.
- Nenhuma história ficou sem unidade nem foi adiada.
- US1.5 fica inteira em U1, para que a fatia fina publicada não tenha controle que grave o que o banco recusa.
