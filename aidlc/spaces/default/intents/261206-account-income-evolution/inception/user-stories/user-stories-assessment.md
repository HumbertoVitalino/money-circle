# Avaliação — Histórias de Usuário

**Entradas:**
- `inception/requirements-analysis/requirements.md` (FR1 a FR17, NFR1 a NFR10);
- `codekb/money-circle/business-overview.md` (business-overview) e `codekb/money-circle/component-inventory.md` (component-inventory);
- `inception/practices-discovery/team-practices.md` (team-practices).

## Decisão

**Executar.**

## Motivo

A frente muda o que a pessoa vê e faz em quase todas as telas, e põe duas pessoas para decidir juntas sobre o mesmo dinheiro:
- a renda sai dos organizadores e vai para o Perfil;
- o painel geral passa a ser a primeira tela;
- cada gasto ganha um "de quem é", com confirmação da outra pessoa;
- o cartão compartilhado traz fatura, pagamento e repasse entre duas contas.

Os requisitos dizem o que o sistema faz. As histórias dizem quem faz, em que ordem e o que conta como pronto, do ponto de vista de cada pessoa. Isso importa porque várias regras só aparecem quando há duas pessoas: quem lança e quem confirma, o dono e a pessoa convidada do cartão.

## Fatores considerados

- **Tipo de projeto:** evolução de um produto em homologação (brownfield), com o modelo de dados trocado no núcleo (business-overview: renda por vínculo e mês).
- **Escopo visível à pessoa:** Início (vira o painel geral), Perfil (rendimentos, patrimônio, cartões saem dali), organizador (registro rápido só com gastos, topo novo) e telas novas: fatura, caixinhas e benefícios (component-inventory: Web App, UiKit).
- **Complexidade:** alta. Há regras de dinheiro entre duas pessoas (cotas, confirmação, repasse), privacidade entre elas (renda escondida, Pessoal somado na fatura) e um saldo acumulado que muda quando um mês passado muda.
- **Mais de uma persona:** quem usa sozinho e quem divide com outra pessoa, que no cartão aparece como dona ou convidada (Q1).
- **Entrega em fatias:** quatro fatias publicadas em homologação, uma de cada vez, e a fatia fina primeiro (team-practices).

## Onde as histórias agregam mais

1. **Fatia fina:** deixar claro o menor caminho de ponta a ponta (a renda do perfil chegando à Divisão) e o que fica para depois dele dentro da fatia 1.
2. **Confirmação de "Só de [nome]":** os dois lados do mesmo gasto (quem lança, quem confirma, quem decide depois da recusa).
3. **Painel geral:** a métrica central da frente, que precisa de critérios com números.
4. **Cartão compartilhado:** o que cada lado vê e registra.
5. **Critérios testáveis** para os grupos que não tinham critério nos requisitos (FR4, FR8 a FR11 e FR15 a FR17), sem criar regra nova.
