# Requisitos de escalabilidade — U6 (caixinhas)

**Entradas:**
- o desenho funcional de U6:
  - `entities.md`: SavingsBox e SavingsMovement;
  - `functional-spec.md`: F1, F3 a F6;
- NFR1 de `requirements`;
- a stack atual (`technology-stack`): Supabase no plano gratuito (500 MB de banco), uma instância por ambiente.

Os requisitos de U1 a U5 continuam valendo.

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR1.63 | O crescimento dos dados das caixinhas cabe no plano gratuito. | **Estimativa:** cada movimento ocupa menos de 200 bytes com os índices. Uma pessoa que aplica e resgata 10 vezes por mês gera menos de 25 KB por ano. Mil pessoas nesse ritmo somam menos de 25 MB por ano, longe dos 500 MB do plano. Nenhuma tabela de U6 cresce sem a ação da pessoa: não há gravação automática nem histórico de atualização de valor (Q4 do desenho). Fica registrado em `docs/operacao/observabilidade.md`, no acompanhamento do tamanho do banco que já existe. | NFR1, entities.md |
| NFR1.64 | O histórico de uma caixinha é lido em páginas. | `listBoxMovements` devolve no máximo 50 movimentos por chamada, do mais novo para o mais antigo, com um cursor para os próximos. Uma caixinha com milhares de movimentos abre no mesmo tempo que uma com poucos (NFR1.59). Teste de integração com 1.080 movimentos: a primeira página tem 50 e o cursor leva às seguintes sem repetir nem pular. | NFR1, F6, NFR1.58 |

Concorrência: uma pessoa raramente usa duas abas ao mesmo tempo, mas o desenho trava a caixinha em toda mudança de valor (NFR3.45), então duas ações ao mesmo tempo esperam uma pela outra por poucos milissegundos e nunca deixam a caixinha negativa.
