# Entrelinhas

Diário de leitura pessoal, em português do Brasil. Explique configuração passo a passo, sem jargão.

## Comandos
- `npm run dev` · `npm test` · `npm run build` (confere tipos) · `npm run demo` (página única sem Supabase, em `dist-demo`)

## Etapas
1. ✅ Visual, navegação, login e banco
2. ✅ Adicionar leituras (digitar o título já traz a capa: caminho principal do cadastro), estante, progresso
3. ✅ Comentários e avaliação
4. ✅ Metas, sequência, sagas, estatísticas
5. ✅ Retrospectiva, backup, PWA, revisão do deploy

## Decisões
- Só tons de rosa, sem cinza, branco ou preto puro. Cores em `src/estilos.css`; `testes/contraste.test.ts` cobra AA. `#D6336C` não passa em AA com texto pequeno: use `acao-forte`.
- Datas de calendário são texto `aaaa-mm-dd` no dia local (`src/lib/datas.ts`), nunca UTC. Na tela, dd/mm/aaaa.
- `livros` e `leituras` são separados: releitura é nova linha em `leituras`. Páginas por dia são calculadas pela diferença entre `progressos`, não gravadas.
- `posicao_inicial` (livro começado antes do app) não conta como página lida.
- Livro conta no ano em que termina; páginas, no dia da leitura. Dezembro de 2026 é aquecimento e não conta na meta de 2027.
- Abandonado: páginas contam, livro não. Releitura conta. Audiobook só soma páginas se tiver total de páginas.
- Sequência atravessa a virada do ano, o dia de hoje só pesa depois que termina, e o texto nunca gera culpa.
- Previsão: média dos últimos 7 dias em que leu aquele livro.
- Uso pela dona e por amigas dela, cada uma com seu diário isolado (RLS). Sem tela de cadastro: as contas são criadas no painel do Supabase e os cadastros ficam fechados. Se crescer, cadastro com código de convite. O e-mail padrão do Supabase só atende a equipe do projeto, então "esqueci minha senha" para amigas exige SMTP próprio.
- Gravações usam `setMutationDefaults` em `src/dados/consultas.ts` e `gravar()`, para a fila sem internet sobreviver a fechar o app. Formulários usam `useRascunho`.
- Toda tabela nova precisa de RLS, política, `grant` para `authenticated` e entrada em `testes/banco.test.ts`.
- Google Books exige chave: chamar por função na Vercel (`api/`, em JS com JSDoc), nunca do navegador. Sem `GOOGLE_BOOKS_KEY`, a busca usa só a Open Library. Capas são copiadas para o Storage, e o caminho nunca é reaproveitado.
- Toda mudança em livros, leituras e progressos é uma `Operacao` (`src/dados/biblioteca.ts`), aplicada na tela na hora e repetível sem duplicar. As regras puras ficam em `src/lib/progresso.ts` e `src/dados/ficha.ts`.
- O formulário não registra como lidas as páginas anteriores ao cadastro (`posicao_inicial`); livro cadastrado já concluído soma tudo no dia do fim.
- Reações são rostos desenhados em SVG (`src/componentes/Reacoes.tsx`), não emojis do sistema, para tudo ficar rosa.
- Ritmo da meta, sequência, previsão, sagas e estatísticas são funções puras em `src/lib/jornada.ts`, calculadas do acervo: nada disso é gravado.
- Backup (`src/dados/copia.ts`): o arquivo é conferido campo a campo antes de entrar. Em outra conta os ids são derivados, então importar duas vezes não duplica.
- PWA: `vite.config.ts` gera `sw.js`, registrado em `src/lib/instalar.ts`. A versão nova entra na próxima abertura, sem recarregar a tela. `/api/` nunca passa pelo cache.
- A imagem da retrospectiva é um canvas de 1080×1920 (`src/lib/cartaz.ts`).
- Widget do iPhone: script do Scriptable em `src/widget/iphone.txt`, preenchido com o código da pessoa em `src/dados/widget.ts`. Ele lê só `leitura_do_widget(codigo)` (`0002_widget.sql`), única função aberta sem login. As capas vão como miniaturas em `widgets.capas`, porque a pasta de capas é privada.
- Clube do livro (`0003_clube.sql`, `src/dados/clube.ts`, `src/paginas/Clube.tsx`): única parte dividida entre contas. Cada pessoa fica em um clube por vez (`clube_membros.user_id` é único) e entra por código. Criar, entrar, sortear e mudar a situação só por funções do banco; o sorteio é do servidor, para todas verem o mesmo livro. Nada do clube vai para a fila sem internet nem para o backup.
- Página de cada uma no livro do clube (`0004_paginas_clube.sql`): `paginas_do_clube()` lê o diário no servidor e devolve só o ponto no livro que o clube está lendo, só de quem tem `mostra_pagina`. O livro é achado pelo título (`privado.simplificar` é a cópia em SQL de `simplificar`). Pausa e abandono não são contados ao clube, e a lista não vira ranking.
- As capas do clube ficam em `capas/clube/<clube>/<quem enviou>/`. Do clube para o diário, livro e capa são copiados: depois disso, um não altera o outro.
- Funções usadas só pelas políticas moram no esquema `privado`, fora da API.
- Conferir telas em 390px e 1440px (e 360px) ao fim de cada etapa, nos dois temas.
