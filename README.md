# Contas em Dia

Controle mensal de renda e contas, com gráficos em % que comparam o que você gasta com a regra 50-30-20. O site fica no GitHub Pages e os dados são gravados na sua planilha do Google Sheets.

## Onde ficam os dados

- **Planilha do Google:** guarda renda, 13º, contas, distribuição da sobra e categorias, nas abas `Meses`, `Contas`, `Distribuição` e `Categorias`.
- **Navegador:** guarda uma cópia para abrir rápido e não perder edições feitas sem internet. Ela é enviada à planilha quando a conexão volta.
- **GitHub:** guarda só o código. O site é público, mas nenhum valor seu fica nele.

**Não coloque seus valores, o endereço do script nem a chave em nenhum arquivo deste repositório.** Tudo o que estiver aqui fica visível para qualquer pessoa.

## 1. Publicar no GitHub Pages

1. Em <https://github.com/new>, crie o repositório `contas-em-dia`, marque **Public** e não adicione README. No plano gratuito, o Pages só funciona em repositórios públicos.
2. Na página do repositório, clique em **uploading an existing file**, arraste `index.html`, `README.md` e `Codigo.gs` e clique em **Commit changes**.
3. Em **Settings > Pages**, escolha **Deploy from a branch**, depois **main** e **/ (root)**, e clique em **Save**.

Em um ou dois minutos, o site estará em `https://SEU-USUARIO.github.io/contas-em-dia/`.

## 2. Preparar a planilha

1. Crie uma planilha em <https://sheets.new> e dê um nome a ela, como `Contas em Dia`.
2. Abra **Extensões > Apps Script**, apague o código de exemplo, cole todo o conteúdo de `Codigo.gs` e clique em **Salvar**.
3. No topo do editor, escolha a função `configurar` e clique em **Executar**. O Google vai pedir autorização. Se aparecer o aviso de app não verificado, clique em **Avançado** e depois em **Acessar**, porque o script é seu.
4. Copie a chave que aparece no **Registro de execução**.
5. Clique em **Implantar > Nova implantação**. Na engrenagem, escolha **App da Web**. Em **Executar como**, escolha **Eu**. Em **Quem pode acessar**, escolha **Qualquer pessoa**. Clique em **Implantar**.
6. Copie o endereço do App da Web, que termina em `/exec`. O endereço de **Testar implantações**, que termina em `/dev`, não funciona aqui. Para achar o certo de novo, use **Implantar > Gerenciar implantações**.

## 3. Conectar a página

1. Abra o site e clique em **Conectar planilha**.
2. Cole o endereço e a chave e clique em **Conectar**.

Repita este passo uma vez em cada navegador e aparelho que for usar. O endereço e a chave ficam guardados só nesse navegador.

Se a planilha já tiver dados de um mês, vale o que está nela. Meses que só existem no navegador são enviados para a planilha.

## Categorias

Clique em **Categorias**, em **Contas do mês**, ou em **Editar categorias**, em **Quanto deveria gastar e quanto gasta**. Também dá para escolher **+ Criar categoria…** na lista de categorias de uma conta.

- Cada categoria entra em uma parte da regra: Essenciais (50%), Flexíveis (30%) ou Futuro (20%).
- A porcentagem diz quanto da renda a categoria deveria usar. Se a soma de uma parte não bater com a regra, use **Ajustar**.
- Ao remover uma categoria, os lançamentos dela vão para outra da mesma parte.

## Segurança

- "Qualquer pessoa" significa que o endereço responde sem login do Google, mas nada é lido nem gravado sem a chave. Trate o endereço e a chave como uma senha.
- Se a chave vazar, execute a função `trocarChave` no editor do Apps Script e conecte a página de novo em cada aparelho.
- Contas Google de empresa podem bloquear a opção "Qualquer pessoa". Nesse caso, crie a planilha em uma conta pessoal.

## Editar direto na planilha

Você pode alterar valores nas abas `Meses`, `Contas`, `Distribuição` e `Categorias`. Nas colunas `Paga` e `Gasta`, use VERDADEIRO ou FALSO. A página lê a planilha ao abrir e ao voltar para a aba depois de 30 segundos. Não renomeie as abas nem mude a ordem das colunas.

## Atualizar

- **Site:** envie o novo `index.html` ao repositório. O GitHub publica sozinho.
- **Script:** a página avisa quando o script da planilha está desatualizado. Se o `Codigo.gs` mudar, cole o novo código no editor, salve e vá em **Implantar > Gerenciar implantações > editar > Nova versão**. O endereço continua o mesmo.
