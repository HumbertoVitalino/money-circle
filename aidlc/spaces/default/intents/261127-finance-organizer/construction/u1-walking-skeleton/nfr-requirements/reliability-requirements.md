# Requisitos de Confiabilidade — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Requisitos de origem: NFR9 e NFR12 de `inception/requirements-analysis/requirements.md`.
- Desenho funcional: os fluxos F2 e F4 e a regra BR4.6 de `construction/u1-walking-skeleton/functional-design/functional-spec.md` e `rules.md`.
- Contratos: as reações na mesma transação e o `Result` de `inception/contract-design/contract-summary.md`.
- Respostas: Q2 de `nfr-requirements-questions.md`.

## Meta de disponibilidade

NFR9 é "melhor esforço dos planos gratuitos, sem meta formal". Para a U1, isso vira as metas abaixo, medidas em homologação. Não é um compromisso com quem usa o produto.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR9.1 | Uma falha nunca apaga o que a pessoa digitou. O formulário de registro e o de cadastro continuam preenchidos depois de erro de validação, de rede ou do servidor. | Teste ponta a ponta que corta a rede no envio e encontra os campos preenchidos. | NFR9, FR2.6 |
| NFR9.2 | Toda falha aparece com uma mensagem clara e uma ação, nunca com tela em branco nem texto técnico. | Testes ponta a ponta dos estados de erro de F1, F3, F4 e F5. | NFR9, FR10.3 |
| NFR9.3 | A ativação da pessoa, o espaço pessoal e as categorias padrão são gravados juntos ou nada é gravado. Uma falha se repete com sucesso na próxima entrada. | Teste de integração que força a falha de Categories e confere que não sobrou espaço pessoal nem ativação; a entrada seguinte cria tudo. | NFR9, F2, contrato 5 |
| NFR9.4 | Repetir um registro com a mesma chave não duplica, mesmo depois de uma resposta perdida. | Teste de integração que envia duas vezes o mesmo pedido e encontra um lançamento. | FR2.7, BR4.6 |
| NFR9.5 | O Supabase do plano gratuito pausa projetos parados. O B1 confere o prazo na documentação, e homologação mostra uma mensagem clara quando o banco está pausado. | Registro do prazo no `external-dependency-map.md`; teste manual com o projeto pausado. | NFR9, pergunta em aberto dos requisitos |
| NFR9.6 | Uma verificação de saúde responde se a aplicação alcança o banco. | O endereço de saúde responde "ok" com o banco no ar e "indisponível" sem ele, sem expor detalhes. | NFR9, guarda da Operação |
| NFR12.1 | O banco de produção tem backup manual semanal guardado fora do Supabase, e a restauração é testada pelo menos uma vez antes da abertura a pessoas de fora (B7). A U1 entrega o script de backup e o passo a passo de restauração.<br>• **Onde fica o backup:** um disco seu no Brasil, criptografado com uma senha que fica fora do repositório, para manter os dados no Brasil (NFR6).<br>• **Armazenamento em nuvem:** só se aceita um que fique numa região do Brasil.<br>• **Retenção:** ficam as 4 cópias semanais mais recentes, e as mais antigas são apagadas. | O script gera um arquivo criptografado do banco de homologação, e a restauração num banco local recria as tabelas com os dados. Antes do B7, o mesmo script roda contra a produção e a restauração é repetida. | NFR12, NFR6 |

## Degradação

- **Banco fora do ar:** o início mostra "Não foi possível carregar. Tentar de novo.", e o registro mantém o formulário preenchido.
- **Provedor de autenticação fora do ar:** cadastro e entrada mostram "Não foi possível entrar agora. Tente de novo em alguns minutos.", mantendo o que foi digitado.
