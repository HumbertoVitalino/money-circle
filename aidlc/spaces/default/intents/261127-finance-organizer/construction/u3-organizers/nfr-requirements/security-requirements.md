# Requisitos de Segurança — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:**
- Desenho funcional da U3: `functional-spec.md` e `rules.md` (BR9.x–BR13.x).
- NFR3, NFR4, NFR6, NFR7, NFR13 e NFR14 de `requirements`.
- `OrganizersPortV1`, os eventos e as perguntas em aberto de `contract-summary`.
- A stack que a U1 instalou, partindo de `technology-stack`.
- As regras do projeto: dados no Brasil, Row Level Security em toda tabela e nenhum segredo no repositório.

Os requisitos da U1 e da U2 continuam valendo. A U3 é a primeira unidade em que uma pessoa vê dados de outra, então o isolamento entre membros e não membros é o centro deste documento.

## Modelo de ameaça da unidade

| Ameaça | Onde | Requisito que a trata |
|---|---|---|
| Não membro lê ou altera organizador, membros ou convites | Casos de uso e banco | NFR3.12, NFR3.14 |
| Membro sem o papel remove alguém, apaga o organizador ou mexe na posse | Casos de uso e banco | NFR3.13, NFR3.14 |
| Alguém entra num organizador com um convite alheio ou adivinhado | Link e aceite | NFR3.15 |
| O produto vira disparador de email ou esgota a cota | Convidar e reenviar | NFR3.16 |
| Email de convidado ou de membro vaza ou fica guardado | Banco, logs, URLs, email | NFR7.7–NFR7.9 |
| Credencial do provedor de email vaza | Código, repositório, navegador | NFR4.6 |
| Pedido forjado por outro site | Ações novas | NFR14.4 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR3.12 | A tabela de convites tem Row Level Security ligado e forçado. Só membros ativos do organizador leem e criam convites, e só em organizador compartilhado. | O teste da U1 que lista tabelas sem Row Level Security passa com a tabela nova; testes de integração de leitura e criação. | NFR3, BR10.1, BR13.1 |
| NFR3.13 | Encerrar a participação de outra pessoa, transferir a posse, aceitar convite, apagar organizador e ler a prévia do convite antes de entrar só acontecem por caminhos restritos no banco. Cada caminho confere quem pede: a dona, o email convidado ou o código válido. Nenhum usa chave de serviço. | Testes de integração de cada caminho, como dona, como membro, como não membro e sem sessão. | NFR3, NFR4.3, BR11.1, BR10.5, BR12.1 |
| NFR3.14 | Para organizador, participação e convite, há testes que leem, inserem, alteram e apagam como não membro e como membro sem o papel; todos falham. | Testes no `npm run verify`; uma tentativa que passa faz o comando falhar. | NFR3, AC4.8.2 |
| NFR3.15 | O código do convite tem 256 bits de fonte criptográfica, é guardado só como resumo SHA-256 e comparado pelo resumo. Códigos inexistentes contam no limitador da U1 por endereço de origem. | Teste de unidade do gerador; teste de integração que passa do limite e recebe a recusa. | BR10.1, BR10.4 |
| NFR3.16 | Os limites de envio de BR10.9 valem no servidor e não são furados por pedidos simultâneos. | Teste de integração que dispara envios em paralelo acima do limite e conta os enviados. | BR10.9 |
| NFR4.6 | As credenciais do provedor de email só existem no servidor, em variáveis de ambiente; nunca no navegador nem no repositório. | A verificação de segredos do CI e o teste do pacote do navegador da U1 cobrem as variáveis novas. | NFR4 |
| NFR6.3 | O email de convite sai pelo mesmo provedor do email de confirmação, com a mesma regra de região (NFR7.5). | Conferido no B1 e no `external-dependency-map.md`. | NFR6, Q1 |
| NFR7.7 | O email convidado só fica guardado enquanto o convite está pendente (BR10.8) e nunca vai para logs, métricas ou URLs. O email do convite leva só o nome de quem convidou, o nome do organizador e o link. | Teste de integração que aceita, cancela e deixa vencer um convite e não encontra o email; teste do registrador. | NFR7, BR10.8 |
| NFR7.8 | A conferência de "já é membro" responde só sim ou não e só para membro ativo do organizador. | Teste de integração com não membro e com membro. | NFR7, BR10.1 |
| NFR7.9 | Uma participação encerrada não guarda dado pessoal: o vínculo com a pessoa e o nome são apagados. | Teste de integração depois de sair, remover e excluir conta. | NFR7, FR6.5, BR11.2 |
| NFR13.8 | Registros e métricas das ações da U3 não levam email, nome, nome de organizador nem código de convite. | Teste de unidade do registrador com esses dados no erro. | NFR13, BR13.3 |
| NFR14.4 | As ações novas recusam pedidos de outra origem. O cookie que guarda o código do convite é só HTTP, seguro, de mesmo site e dura no máximo 1 hora. | Teste de integração com outra origem; teste ponta a ponta que confere as marcações do cookie. | NFR14, BR10.6 |
