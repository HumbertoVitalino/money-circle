# Desenho de Confiabilidade — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U6; `functional-spec.md`; os eventos em `contract-summary`.

| Requisito | Tratamento |
|---|---|
| NFR9.25 (cotas exatas) | Função pura do SharedKernel: cota = `floor(total × renda / soma)` com `BigInt`; a sobra é distribuída centavo a centavo começando pelo membro de maior proporção e, no empate, pelo `reported_at` mais antigo. Teste de propriedade com rendas e totais aleatórios, inclusive total zero (todas as cotas zero) |
| NFR9.26 (reações) | A reação a `MembershipEnded` chama `app.freeze_split_on_exit` na transação de quem publica; a repetição não faz nada (`security-design.md`). `OrganizerDeleted` chama `app.delete_organizer_income_split`, que não acha nada numa repetição. Ordem no catálogo: IncomeSplit (U6) depois de Ledger (U4) |
| NFR9.27 (salvar renda) | O diálogo guarda o que foi digitado até o sucesso, como o registro da U1; a gravação é `on conflict (membership_id, month) do update`, então dois envios não duplicam |
| NFR9.28 (renda e saída ao mesmo tempo) | `for update` nas rendas do organizador no congelamento; a gravação de renda trava a própria linha. O resultado é um dos dois estados coerentes |

**NFR12:** as tabelas novas entram no backup da U1.
