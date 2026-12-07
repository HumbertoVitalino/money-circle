# Perguntas — Desenho Funcional de U2  (renda pessoal: ajuste do mês e entrada avulsa)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (U2) e `unit-of-work-story-map.md`: US1.3 e a parte de U2 em US7.1 e US7.2;
- `inception/user-stories/stories.md`: AC1.3.1 a AC1.3.8, AC7.1.1, AC7.1.2, AC7.1.4, AC7.2.1 e AC7.2.3;
- `inception/requirements-analysis/requirements.md`: FR1.3, FR1.6, FR5.5, FR5.6 e FR7.6;
- `inception/refined-mockups/interaction-spec.md`: `MonthIncomeDialog` (R4) e a entrada avulsa (R5);
- `inception/contract-design/contract-summary.md`: contratos 1 (acréscimos de U2), 11 e 15;
- o que U1 construiu: `src/personal-income/`, `app.income_source`, `app.income_source_amount`, `app.person_month_incomes`, `app.month_split` e `app.freeze_split_on_exit`.

## Já definido (não perguntado de novo)

- **Ajuste.** O ajuste muda só aquele mês de uma fonte, inclusive para R$ 0,00. Desfazer volta o mês ao valor padrão (FR1.3; AC1.3.1 a AC1.3.3). O valor vai de R$ 0,00 a R$ 9.999.999,99, em centavos inteiros.
- **Renda na Divisão.** Passa a ser, para cada fonte vigente no mês, o ajuste quando existe e, se não existe, o valor padrão. Entradas avulsas nunca entram (FR5.1; contrato 11).
- **Recálculo.** Ajustar um mês recalcula a Divisão daquele mês em todo organizador onde ela não está congelada (FR5.5; AC1.3.6). Um mês congelado não muda (FR5.6; AC1.3.7), e a parte da pessoa nos gastos Divididos vem das cotas congeladas (FR7.6; AC1.3.8).
- **Congelamento.** Passa a usar o valor padrão e os ajustes daquele mês (contrato 11).
- **Entrada avulsa.** Tem data, valor e descrição de 1 a 140 caracteres. O valor vai de R$ 0,01 a R$ 9.999.999,99. Ela soma só no saldo do mês, que chega em U4 (FR1.6; AC1.3.5), e a gravação usa uma chave contra envio repetido (contrato 1).
- **Isolamento e exclusão.** Ajustes e entradas avulsas ficam isolados por pessoa (RLS). A função do contrato 15 (`app.delete_my_income_on_account_deletion`) passa a apagar também os ajustes e as entradas avulsas.
- **Registros.** Os códigos de registro seguem o padrão de U1 (`income_source.adjust`, `income_source.clear_adjustment`, `income_one_off.add`, `income_one_off.remove`), sem valores nem nomes.

---

## Q1. [Regra] Ajustar um mês que já está congelado numa Divisão

O contrato 1 diz que o ajuste de um mês congelado é recusado (`CONFLICT`). Mas AC1.3.7 descreve Rafa ajustando dezembro depois do congelamento, e R4 tem o aviso "A Divisão de dezembro da Casa está congelada e não muda". Os dois não podem valer juntos.

A. O ajuste é aceito e vale para o saldo da pessoa. A Divisão congelada não muda, e R4 avisa isso antes de salvar. O contrato 1 é corrigido para tirar o `CONFLICT` (recomendado: é o que AC1.3.7 e R4 descrevem, e a pessoa pode estar em vários organizadores, só um deles congelado)
B. O ajuste é recusado quando o mês está congelado em qualquer organizador da pessoa, como diz o contrato
X. Other (please specify)

[Answer]: A

## Q2. [Regra] Quais meses podem ser ajustados?

A. Os meses em que a fonte vale, do mês de início dela até o mês atual. Mês futuro não, como o início da fonte em U1 (recomendado: mantém a regra de U1 sem renda futura; o ajuste de dezembro é feito quando dezembro chega)
B. Os meses em que a fonte vale, do início até 12 meses à frente
C. Qualquer mês em que a fonte vale, sem limite
X. Other (please specify)

[Answer]: A

## Q3. [Regra] Data e mudança da entrada avulsa

A. A data vai de 2000-01-01 até hoje. Não há edição: para corrigir, a pessoa exclui e lança de novo, como diz o contrato 1 (recomendado: segue o contrato e a mesma faixa de datas da fonte)
B. Como A, mas com edição da data, do valor e da descrição
C. Como A, mas aceitando datas futuras até 12 meses à frente
X. Other (please specify)

[Answer]: A

## Q4. [Tela] Onde a pessoa abre as entradas do mês (R4) e a entrada avulsa (R5) antes de U4?

O painel, de onde R4 e R5 abrem no desenho, só chega em U4.

A. Em Perfil > Rendimentos, numa seção "Entradas do mês" com um seletor de mês, que abre R4. R4 tem o botão de entrada avulsa, que abre R5. Em U4, o painel passa a abrir os mesmos diálogos (recomendado: dá para usar e testar em homologação já em U2, sem esperar U4)
B. Só pelo painel, em U4. U2 entrega os diálogos e a gravação, mas eles só aparecem em U4
X. Other (please specify)

[Answer]: A
