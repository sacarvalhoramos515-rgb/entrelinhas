# Guia de configuração, sem precisar programar

São três contas gratuitas, nesta ordem: GitHub (guarda o código), Supabase (guarda seus dados) e Vercel (coloca o app no ar). Os nomes dos botões podem mudar um pouco com o tempo.

## 1. GitHub
1. Abra https://github.com/login. Se não lembrar se tem conta, clique em **Forgot password?** e digite seu e-mail: se chegar uma mensagem, a conta existe.
2. Se não existir, crie em https://github.com/signup.

## 2. Supabase
**Criar o projeto**
1. Entre em https://supabase.com com **Continue with GitHub**.
2. Clique em **New project**. Nome: `entrelinhas`. Região: **South America (São Paulo)**.
3. Clique em **Generate a password** para a senha do banco e guarde num lugar seguro. Ela não é a senha do app.
4. Espere o projeto ficar pronto.

**Criar as tabelas**
1. No menu lateral, abra **SQL Editor** e crie uma consulta nova.
2. Copie todo o conteúdo de `supabase/migrations/0001_base.sql`, cole e clique em **Run**.
3. Deve aparecer *Success*. Rode uma vez só: na segunda, ele avisa que já existe, e nada é alterado.
4. Faça o mesmo com `supabase/migrations/0002_widget.sql` (widget do iPhone) e, depois, com `supabase/migrations/0003_clube.sql` e `supabase/migrations/0004_paginas_clube.sql` (clube do livro), nesta ordem.

**Criar o seu acesso e fechar a porta**
1. Abra **Authentication → Users → Add user → Create new user**. Use seu e-mail, uma senha com 8 ou mais caracteres e deixe **Auto Confirm User** marcado.
2. Abra **Authentication → Sign In / Providers**, desligue **Allow new users to sign up** e salve. O app não tem tela de cadastro, e isto fecha também o servidor.

**Copiar os dois dados do app**
1. Clique em **Connect**, no topo do projeto, e copie a **URL** (`https://….supabase.co`).
2. Copie também a **Publishable key**, que começa com `sb_publishable_`. Ela também fica em **Settings → API Keys**.
3. Nunca use nem envie a alguém a **Secret key** (`sb_secret_…` ou `service_role`).

## 3. Vercel
1. Entre em https://vercel.com com **Continue with GitHub**, no plano **Hobby**.
2. Clique em **Add New → Project** e importe o repositório `entrelinhas`.
3. Em **Environment Variables**, acrescente:
   - `VITE_SUPABASE_URL`: a URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: a chave `sb_publishable_…`
4. Clique em **Deploy** e copie o endereço do app.
5. Se mudar ou acrescentar uma variável depois, publique de novo em **Deployments → ⋯ → Redeploy**. Só assim o app enxerga a mudança.

## 4. Ligar a recuperação de senha
No Supabase, abra **Authentication → URL Configuration**:
- **Site URL**: o endereço do app na Vercel
- **Redirect URLs**: o mesmo endereço seguido de `/nova-senha`

## 5. Ligar a busca do Google Livros
Sem este passo a busca já funciona com a Open Library. Com ele, acha bem mais livros brasileiros, com capa e sinopse. É gratuito.
1. Abra https://console.cloud.google.com e entre com sua conta Google. Aceite os termos, se aparecerem. Não precisa cadastrar cartão: se oferecerem um teste gratuito, ignore.
2. No topo, abra o seletor de projetos, clique em **New project / Novo projeto**, dê o nome `entrelinhas` e crie. Depois confira se ele está selecionado no topo.
3. Na busca do topo, digite **Books API**, abra o resultado e clique em **Enable / Ativar**.
4. Abra **APIs & Services → Credentials** (APIs e serviços → Credenciais), clique em **Create credentials → API key** (Criar credenciais → Chave de API).
5. Em **API restrictions** (Restrições de API), escolha **Restrict key** e marque só **Books API**. Em restrição de aplicativo, deixe **None / Nenhum**. Salve e copie a chave.
6. Na Vercel, abra o projeto, **Settings → Environment Variables**, e acrescente `GOOGLE_BOOKS_KEY` com essa chave. Escreva o nome assim mesmo, sem `VITE_` na frente: é o que mantém a chave fora do navegador.
7. Vá em **Deployments → ⋯ → Redeploy**.

## 6. Conferir
- Entre no celular e no computador com o mesmo e-mail.
- Adicione um livro em um e recarregue o outro: ele deve aparecer.

## 7. Convidar uma amiga
1. No Supabase, abra **Authentication → Users → Add user → Create new user**, com o e-mail dela, uma senha provisória e **Auto Confirm User** marcado. Funciona mesmo com os cadastros desligados.
2. Mande o endereço do app e a senha provisória. Ela troca em **Ajustes → Trocar senha**.
3. No app, uma não vê o diário da outra. Só o clube do livro é dividido, e só com quem entrou nele: a estante do clube e a página em que cada uma está no livro sorteado. Quem administra o projeto no Supabase consegue ver todos.

## 8. Instalar no celular
Instalado, o app abre pelo ícone e funciona sem internet.
- **iPhone:** abra o endereço no **Safari**, toque em **Compartilhar** (o quadrado com a seta para cima) e em **Adicionar à Tela de Início**.
- **Android:** abra no **Chrome**, toque em **⋮** e em **Instalar app** (ou **Adicionar à tela inicial**).
- **Computador:** no Chrome ou no Edge, clique no ícone de instalar no fim da barra de endereço.

Quando houver uma versão nova, ela aparece ao fechar e abrir o app de novo.

## 9. Guardar uma cópia
Em **Ajustes → Backup**, toque em **Baixar backup**. O arquivo `.json` leva todo o seu diário, inclusive as capas. O clube do livro não entra, porque é de todas. Guarde no Google Drive ou no iCloud, uma vez por mês. Para trazer de volta, use **Escolher arquivo**: o app mostra o que vai entrar antes de confirmar, e nada se repete.

As planilhas (`.csv`) são para olhar no Excel ou no Google Planilhas. Elas não servem para restaurar.

## 10. Widget no iPhone
**No Supabase, uma vez só, por quem administra o projeto**
1. Abra **SQL Editor** e crie uma consulta nova.
2. Copie todo o conteúdo de `supabase/migrations/0002_widget.sql`, cole e clique em **Run**. Deve aparecer *Success*.

**No iPhone, cada pessoa com a sua conta**
1. Instale o **Scriptable**, gratuito, pela App Store.
2. No Entrelinhas, abra **Ajustes → Widget do iPhone**, toque em **Criar meu código** e em **Copiar texto do widget**.
3. No Scriptable, toque em **+**, cole o texto e toque em **Done**.
4. Segure o dedo na tela inicial, toque em **Editar → Adicionar Widget**, escolha o Scriptable e o tamanho.
5. Segure o dedo no widget, toque em **Editar Widget** e, em **Script**, escolha o que você colou.

O iPhone decide quando atualizar, então uma página nova pode demorar um pouco para aparecer. Tocar no widget abre o app no Safari: entre ali uma vez com seu e-mail e senha.

O texto copiado tem um código só seu. Quem tiver esse texto vê o que você está lendo e em que página está. Se ele vazar, toque em **Cancelar este código** e crie outro.

## 11. Clube do livro
**No Supabase, uma vez só, por quem administra o projeto:** rode `supabase/migrations/0003_clube.sql` e depois `supabase/migrations/0004_paginas_clube.sql` no **SQL Editor**, como nos outros arquivos.

**No app**
1. Crie a conta da amiga, se ela ainda não tiver (seção 7).
2. Abra **Estante → Clube**, toque em **Criar clube** e em **Convidar**. Mande o convite para ela.
3. Ela abre o link, entra com a conta dela e toca em **Entrar no clube**.
4. Cada uma toca em **Colocar um livro** quantas vezes quiser. Quando estiverem prontas, qualquer uma toca em **Sortear**: o livro que sair é o mesmo para as duas.
5. **Começar a ler** copia o livro para o diário de quem tocou. **Já lemos** guarda o livro nos lidos do clube e libera o próximo sorteio.
6. **Onde cada uma está** mostra a página de cada uma no livro do clube, conforme cada uma atualiza o próprio diário. Quem não quiser aparecer toca em **Parar de mostrar**.

O clube precisa de internet para mudar. Cada pessoa participa de um clube por vez, e um clube aceita quantas amigas quiser.
