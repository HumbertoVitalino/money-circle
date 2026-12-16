# Entidades — U7 (VR/VA e textos legais)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (unit-of-work), U7;
- `inception/domain-design/components.md` (components): Benefits, Ledger e Account, com ADR-015 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 3, 9, 10, 14 e 15;
- `inception/requirements-analysis/requirements.md` (requirements): FR3.3, FR7.3, FR8.8, FR15, FR16 e FR17;
- respostas Q1 a Q8 de `functional-design-questions.md`. Você deixou essas escolhas comigo quando disse que estava tudo aprovado e para eu seguir sem perguntar. Fiquei com a opção recomendada (A) em todas. Elas estão em `functional-spec.md`, "Decisões deste desenho", para você conferir.

O bloco abaixo é a fonte da verdade do modelo de dados de U7.
- Valores em dinheiro são sempre centavos inteiros.
- Datas são `YYYY-MM-DD` e meses são `YYYY-MM`, no fuso America/Sao_Paulo.

U7 acrescenta:
- **duas coisas guardadas, as duas só da própria pessoa:** o benefício e a recarga;
- **uma marca no gasto e na série recorrente:** com qual benefício foi pago;
- **uma versão nova da política de privacidade**, no catálogo de textos que já existe.

O saldo do benefício não é guardado: é calculado a cada leitura (Q2).

```yaml
entities:
  - name: Benefit
    owner_component: Benefits
    status: new
    description: Um benefício da pessoa (VR ou VA), com saldo próprio.
    attributes:
      - { name: benefitId, type: identifier, required: true, unique: true }
      - { name: personId, type: identifier, required: true, references: Person, constraints: "quem cadastrou; nunca muda; sem cascata: a reação a AccountDeleted apaga os benefícios antes da pessoa" }
      - { name: kind, type: enum, required: true, allowed: [vr, va], constraints: "nunca muda depois de cadastrado" }
      - { name: name, type: text, required: true, min: 1, max: 40, default: "VR ou VA, conforme o tipo", constraints: "sem espaços nas pontas (Q1)" }
      - { name: archivedAt, type: timestamp, required: false, default: null, constraints: "preenchido ao arquivar, com qualquer saldo; vazio ao restaurar (Q5)" }
      - { name: createdAt, type: timestamp, required: true }
    constraints:
      - "No máximo um benefício não arquivado de cada tipo por pessoa (Q1)"
      - "Só a própria pessoa lê, cadastra, renomeia, arquiva e restaura (FR17.1)"
      - "Nunca é apagado pela pessoa, só arquivado; some só na exclusão de conta"
      - "Arquivado: não recebe recarga e não pode pagar gasto novo; o histórico e o 'Onde gastei' continuam para leitura"
    relationships:
      - { to: Person, cardinality: "1 para 0..n", direction: "uma pessoa tem os seus benefícios, um ativo de cada tipo" }
      - { to: BenefitRecharge, cardinality: "1 para 0..n", direction: "um benefício tem as suas recargas" }
      - { to: Transaction, cardinality: "1 para 0..n", direction: "um benefício paga vários gastos" }

  - name: BenefitRecharge
    owner_component: Benefits
    status: new
    description: Uma recarga lançada à mão num benefício.
    attributes:
      - { name: rechargeId, type: identifier, required: true, unique: true }
      - { name: benefitId, type: identifier, required: true, references: Benefit }
      - { name: personId, type: identifier, required: true, references: Person, constraints: "o dono do benefício; guardado para o isolamento por dono" }
      - { name: amountCents, type: integer, required: true, min: 1, max: 9999999999 }
      - { name: rechargedOn, type: date, required: true, constraints: "até hoje, nunca no futuro (Q3)" }
      - { name: idempotencyKey, type: text, required: true, constraints: "única por pessoa; repetir a mesma chave com o mesmo conteúdo não grava de novo" }
      - { name: createdAt, type: timestamp, required: true }
    constraints:
      - "Só a própria pessoa lê, lança e apaga (FR17.1)"
      - "Não se lança recarga num benefício arquivado"
      - "Para corrigir, a pessoa apaga e lança de novo; não há edição (Q4)"
    relationships:
      - { to: Benefit, cardinality: "n para 1", direction: "cada recarga é de um benefício" }

  - name: Transaction
    owner_component: Ledger
    status: changed
    description: Um gasto do organizador. U7 acrescenta com qual benefício ele foi pago.
    attributes:
      - { name: paidWithBenefitId, type: identifier, required: false, default: null, references: Benefit, constraints: "só o benefício ativo da pessoa da autoria; só com ownership Só minha num organizador compartilhado, ou no Pessoal; nunca com cartão (contrato 14); vira vazio pelo próprio banco quando o benefício é apagado na exclusão de conta (referência 'vazio ao apagar', Q7)" }
    constraints:
      - "Com paidWithBenefitId preenchido, o gasto conta zero no saldo da pessoa, fica fora da Divisão e de qualquer fatura (FR15.2, FR7.3)"

  - name: RecurringSeries
    owner_component: Ledger
    status: changed
    description: Uma série de gastos recorrentes. U7 acrescenta o benefício que paga cada lançamento.
    attributes:
      - { name: paidWithBenefitId, type: identifier, required: false, default: null, references: Benefit, constraints: "as mesmas regras do gasto; cada lançamento da série leva a mesma marca (Q6); vira vazio quando o benefício é arquivado (BR1.6) ou apagado (Q7)" }

  - name: LegalDocumentVersion
    owner_component: Account
    status: changed
    description: Uma versão publicada de um texto legal, no catálogo que já existe.
    attributes:
      - { name: kind, type: enum, required: true, allowed: [privacy-policy, terms] }
      - { name: version, type: text, required: true, constraints: "a nova é privacy-policy 2026-12-v2; os termos ficam em 2026-12-v1 (Q8)" }
      - { name: effectiveFrom, type: date, required: true, constraints: "2026-12-10 para a política 2026-12-v2 (Q8; revisão do desenho funcional)" }
    constraints:
      - "Uma versão publicada nunca muda; texto novo é versão nova"
      - "A versão atual é a de data mais recente já alcançada em Brasília"
```

## Resumo

| Entidade | O que é | Novidade de U7 |
|---|---|---|
| Benefit | O VR ou o VA da pessoa | Nova. Um ativo de cada tipo, arquivável com qualquer saldo |
| BenefitRecharge | Uma recarga lançada à mão | Nova. Apaga-se para corrigir |
| Transaction | O gasto do organizador | Ganha `paidWithBenefitId` |
| RecurringSeries | A série recorrente | Ganha `paidWithBenefitId` |
| LegalDocumentVersion | Uma versão de texto legal | Ganha a política `2026-12-v2` |

O saldo do benefício é calculado: as recargas até hoje menos os gastos pagos com ele até hoje. O aceite dos textos (`PolicyAcceptance`) não muda: ele já guarda a pessoa, as duas versões aceitas e a data.
