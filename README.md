# Mapa de Produção Diária

Aplicação web para programar a produção de cinco injetoras, quatro máquinas de sopro e uma fila de montagem, acompanhar os apontamentos da fábrica e compartilhar notas de reunião. A programação é salva no Supabase e pode ser consultada em outros dispositivos.

## Acesso ao sistema

| Página | O que você pode fazer |
| --- | --- |
| [Entrar no mapa](https://dud1s.github.io/dashboard-producao-diaria/) | O login direciona administradores para a edição da programação e operadores para a tela de apontamentos. |
| [Consultar programação](https://dud1s.github.io/dashboard-producao-diaria/publico.html) | Consulte a programação publicada e baixe o Excel sem login. Entre com uma conta autorizada para registrar apontamentos. |
| [Reunião](https://dud1s.github.io/dashboard-producao-diaria/reuniao.html) | Publique e consulte notas com uma conta de administrador ou de operação autorizada. |

## Funcionalidades

### Planejamento da produção

- Cadastre produtos nas abas **Injetora**, **Sopro** e **Montagem**. O número da OP é formatado automaticamente, como `OP-056958`.
- Edite a OP, a quantidade, as peças por hora, o horário de início e a posição do produto na fila. O sistema recalcula a previsão de término conforme a programação.
- Arraste um produto para outra máquina da mesma área ou escolha a máquina pelo menu.
- Use os filtros por coluna e o botão **Limpar máquina** de cada fila.

### Importação e exportação de Excel

- Para importar um arquivo `.xlsx`, abra primeiro a área desejada. O sistema lê a aba correspondente da planilha e pede confirmação antes de substituir as filas daquela área.
- O Excel da programação e da consulta pública inclui **INJETORA**, **SOPRO**, **ENTREGAS** e **ENTREGAS 5 CORTES**. A aba **MONTAGEM** acompanha a fila desse setor quando disponível. Na programação e na consulta pública, as entregas são do **Sopro**. Na simulação, as duas abas de entregas usam apenas o rascunho de **Injetoras** e só aparecem quando ele está disponível.
- **ENTREGAS** soma por SKU as peças do setor previstas para cada corte. O primeiro vai até 21/12/2026 às 23h22. O segundo inclui apenas as peças adicionais até 22/12/2026 às 12h. O saldo tem como data o término do último item programado entre as cinco Injetoras na simulação ou as quatro máquinas de Sopro na programação e na consulta pública.
- **ENTREGAS 5 CORTES** usa cinco datas fixas. Em dezembro de 2026, os cortes são 21/12 às 23h22, 22/12 às 12h, 28/12 às 08h37 e 30/12 às 14h. O último corte é em 07/01/2027 às 08h04min10s. Cada linha mostra as unidades novas do SKU até aquele instante exato. O saldo posterior ao quinto corte fica separado. As duas abas são visões alternativas das mesmas ordens do setor.
- O cálculo considera os segundos produtivos de cada ordem, com o calendário, o setup e o acréscimo de 15% do mapa. Peças incompletas passam para o corte seguinte. Itens sem horário calculável ficam em **Sem data**.
- A marcação **Virtual** é exclusiva das injetoras. Na exportação, os produtos virtuais são destacados em rosa.

### Apontamentos da fábrica

- A equipe autorizada pode registrar **Pendente**, **Em produção**, **Produzido** ou **Adiado**, inclusive voltar para **Pendente** para corrigir um apontamento.
- Em **Injetoras**, **Sopro** e **Montagem**, a operação e a administração podem passar o mouse sobre uma linha **Em produção** ou tocar no relógio ao lado da descrição para consultar o início registrado. Para corrigir, use **Editar início** e **Salvar início**. O horário é o de São Paulo. O início previsto, a situação e as observações são preservados.
- A consulta e a correção usam a função `fabrica_inicio_producao` do Supabase. Se o apontamento mudar ou a ordem for finalizada durante a edição, atualize o mapa antes de tentar novamente.
- Cada produto pode receber uma observação que fica indicada na tabela e pode ser aberta com um clique.
- Na consulta, as linhas marcadas como **Produzido** ficam em verde-claro.

### Quadro de reunião

- Cada nota exige o nome do autor. A data e a hora de publicação são registradas automaticamente e exibidas no horário de São Paulo.
- O administrador pode editar ou excluir qualquer nota. Cada operador pode editar ou excluir as notas publicadas pela própria conta.
- A aba **Reunião** exibe uma bolinha vermelha com a quantidade de notas novas de outras contas. O site verifica novas notas a cada 12 segundos e emite um aviso sonoro quando o navegador já recebeu uma interação com a página.

### Montagem

- Na aba [Montagem](https://dud1s.github.io/programacao_de_producao/?area=montagem), digite o código e a quantidade. A descrição vem do cadastro de materiais. Confira o tipo identificado e a taxa em peças por hora. Se o modelo não for reconhecido, selecione o tipo ou preencha a velocidade.
- O modelo de Montagem usa as colunas **CÓDIGO**, **DESCRIÇÃO** e **QTD a produzir**. Cada linha forma um lote, inclusive quando o código se repete. A fila mantém a ordem e a descrição do arquivo. O painel consulta o cadastro pelo código para calcular a velocidade e usa a descrição enviada quando necessário. Também aceita o Excel do mapa ou apenas código e quantidade para produtos cadastrados.
- Antes da confirmação, confira os lotes, códigos distintos e total de peças. O início vem da planilha ou da fila atual, quando disponível, e pode ser editado. Se faltar velocidade para algum produto, informe as peças por hora na própria tela.
- A fila usa `estado.montagem`, a coluna `filas_montagem` da consulta da fábrica e o mesmo controle de revisão das demais áreas. Os rascunhos da simulação são independentes.

| Produto | Peças/h |
| --- | ---: |
| Kit Special 5 / 6 peças | 90 / 70 |
| Kit Soft 5 peças | 100 |
| Kit Quadra 5 / 6 peças | 45 / 35 |
| Kit Slim 5 / 6 peças | 45 / 35 |
| Caixa de descarga Economic 10 L (10400081) / 8 L (10400084) | 90 / 100 |
| Barras | 80 |
| Sifão ou engate | 200 |
| Banqueta | 30 |
| Cadeira com encosto / com encosto e braço (inclui 10400459) | 12 / 8 |
| Cantoneira Slim | 100 |
| Cadeira de banho aberta ou fechada (inclui 10400460) | 180 |
| Cadeira de banho almofadada aberta ou fechada | 70 |

## Regras de programação

| Regra | Injetoras | Sopro | Montagem |
| --- | --- | --- | --- |
| Filas | 5 | 4 | 1 |
| Dias de produção | Segunda a sexta | Segunda a sexta | Segunda a sexta |
| Turnos | 05:30–14:34 e 14:30–23:22 | 05:30–14:34 e 14:30–23:22 | 05:30–14:30 |
| Pausas na programação oficial | 10:00–10:40 e 17:00–17:40 | Sem pausas | 11:30–12:10 |
| Setup por OP | 30 minutos | 60 minutos | Sem setup |
| Acréscimo no tempo de produção | 15% | 15% | 15% |

Na **Simulação**, o revezamento mantém a produção durante o almoço e o jantar em todos os dias de trabalho. As Injetoras simulam 17h52 nos dias de dois turnos e 8h no domingo extra. A Montagem simula 9h nos dias úteis e o Sopro já é contínuo. O Excel da simulação usa essa mesma regra nas filas e nas duas abas de entregas. Ao publicar a fila, a programação oficial recalcula os horários com suas pausas habituais.

Em **23/12/2026**, todos os setores trabalham apenas das **06h às 14h30**. A programação oficial dispõe de 7h50 nas Injetoras e na Montagem e de 8h30 no Sopro, antes do setup. Na simulação, o revezamento permite 8h30 em todos os setores. O saldo das ordens passa para 28/12 às 05h30.

Os três setores param de 24 a 27/12/2026 e de 31/12/2026 a 03/01/2027. De 28 a 30/12/2026, a Montagem mantém seu expediente e as Injetoras e os Sopros 1, 2 e 4 trabalham apenas no primeiro turno. O Sopro 3 trabalha em três turnos contínuos das 05h30 de 28/12 até 00h00 de 31/12. Nos dias de dois turnos, os quatro minutos de sobreposição contam uma única vez por máquina.

O sistema divide a quantidade pelas peças por hora, acrescenta 15% ao tempo de produção e soma o setup. Linhas consecutivas da mesma OP compartilham o setup. Se a produção passar do horário de trabalho, o tempo restante é transferido para a próxima janela disponível. Os fins de semana ficam fora da programação, com uma exceção em 20/12/2026. Nesse domingo, as cinco Injetoras trabalham das 07h às 15h com pausa das 10h às 10h40, e os quatro Sopros trabalham das 07h às 15h sem pausas. A Montagem não trabalha. O Controle inclui 440 minutos por Injetora e 480 por Sopro nesse dia. No Controle, os sábados deixam de compor o tempo disponível do OEE a partir de 19/12/2026, preservando os períodos anteriores.

## Estrutura do projeto

| Arquivo | Função |
| --- | --- |
| [`entregas.js`](entregas.js) | Abas de entregas do Sopro no mapa e da Injeção na simulação. |
| [`calendario.js`](calendario.js) | Cálculo das filas, turnos e exceções para a programação, a simulação e as exportações. |
| [`index.html`](index.html) | Login, edição das filas e sincronização com o Supabase. |
| [`publico.html`](publico.html) | Consulta pública, exportação de Excel e apontamentos da fábrica. |
| [`reuniao.html`](reuniao.html) | Publicação, leitura, edição e exclusão de notas. |

O projeto usa HTML, CSS e JavaScript. O GitHub Pages hospeda as páginas e o Supabase fornece autenticação, armazenamento e permissões de acesso.

## Publicação e administração

1. No GitHub, abra **Settings → Pages** e selecione **Deploy from a branch**, com a branch `main` e a pasta `/(root)`.
2. Para publicar uma alteração, faça commit na `main` e acompanhe a publicação em **Actions**.
3. Para cadastrar um operador, crie a conta em **Supabase → Authentication → Users** e libere o perfil operacional no banco. A criação da conta e a liberação do perfil são etapas separadas.
4. Para publicar em outro projeto Supabase, configure as tabelas, funções e políticas de acesso do sistema. Depois, atualize a URL e a chave pública **Publishable** nos três arquivos HTML. Os scripts de configuração do banco são mantidos separadamente deste repositório.
