# Desenho de escalabilidade — U7 (VR/VA e textos legais)

**Entradas:** `scalability-requirements.md` de U7 (NFR1.71 e NFR1.72) e o desenho de escalabilidade de U6.

| ID | Solução | Por quê |
|---|---|---|
| NFR1.71 | Sem teto de benefícios arquivados. O índice único parcial limita os ativos a dois por pessoa. As recargas e a coluna nova são pequenas, e a conferência mensal do tamanho do banco, em `docs/operacao/observabilidade.md`, ganha a linha das duas tabelas novas. | Cabe no plano gratuito por muitos anos. |
| NFR1.72 | `listRecharges(benefitId, cursor?)` lê 50 recargas por página, ordenadas por `(recharged_on desc, id desc)`, com o cursor `(recharged_on, id)` da última linha, pelo índice `benefit_recharge_history_idx`. O teste de integração lança 120 recargas e confere 3 páginas, sem repetir nem pular nenhuma. | O mesmo padrão do histórico das caixinhas. |
