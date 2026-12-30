# Colocar o shelf no ar

Faça na ordem. Guarde cada chave num gerenciador de senhas até o passo 5 e nunca a cole numa conversa nem no GitHub.

## 1. Site (Vercel)

1. Em [vercel.com/new](https://vercel.com/new), escolha o repositório `shelf` e clique em **Deploy**. Não mude nada na configuração.
2. Anote o endereço que aparecer. Abaixo ele é `https://SEU-SITE`.

O shelf já abre assim, mas guarda tudo só no aparelho. Os próximos passos ligam o resto.

## 2. Banco de dados (Neon)

É um banco só do shelf. O nook e o Horizon continuam no Supabase, separados.

1. No projeto do shelf na Vercel, abra **Storage > Create Database** e escolha **Neon**, no plano **Free**. Na região, prefira uma da **AWS**.
2. Conecte ao projeto `shelf`, sem prefixo nas variáveis. A Vercel preenche a `DATABASE_URL` sozinha.

As tabelas são criadas sozinhas na próxima publicação.

## 3. Entrar com o Google

1. Abra [console.cloud.google.com/auth/clients](https://console.cloud.google.com/auth/clients). Pode ser no mesmo projeto do Google que o nook usa: isso não mistura dado nenhum.
2. Clique em **Create client**, tipo **Web application**, nome `shelf`.
3. Em **Authorized redirect URIs**, coloque `https://SEU-SITE/api/auth/callback/google`.
4. Copie o **Client ID** e o **Client secret**.

Não mexa no client do nook. Se o Google pedir para configurar a tela de consentimento, escolha **External** e adicione seu e-mail em **Test users**.

## 4. Chaves dos catálogos

| Para | Onde pegar | Variável |
| :--- | :--- | :--- |
| Séries e filmes | [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) | `TMDB_API_KEY` |
| Jogos | [rawg.io/apidocs](https://rawg.io/apidocs) | `RAWG_API_KEY` |
| Horas e conquistas da Steam | [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey) (no domínio, escreva `localhost`) | `STEAM_API_KEY` |
| Backup por e-mail | [resend.com/api-keys](https://resend.com/api-keys) | `RESEND_API_KEY` |

Livros, anime e mangá não precisam de chave. Sem domínio próprio, o Resend só envia para o e-mail da própria conta dele, então crie a conta com o e-mail que você usa no shelf.

## 5. Variáveis e conferência

1. Na Vercel, em **Settings > Environment Variables**, adicione as quatro do passo 4 e mais estas:

   | Variável | Valor |
   | :--- | :--- |
   | `GOOGLE_CLIENT_ID` | o Client ID do passo 3 |
   | `GOOGLE_CLIENT_SECRET` | o Client secret do passo 3 |
   | `ADMIN_EMAILS` | o seu e-mail do Google. Para mais de um, separe por vírgula. Só quem está aqui consegue entrar |
   | `CRON_SECRET` | uma senha longa inventada pelo gerenciador de senhas, só com letras e números |

2. Em **Deployments**, abra a última versão e clique em **Redeploy**. Toda variável nova só vale depois disso.
3. Abra `https://SEU-SITE/api/status`. Cada linha diz `ok` ou o que falta.
4. Entre com o Google no celular e no computador e veja se um título aparece nos dois.
5. No celular, use **Adicionar à tela de início** no menu do navegador.

## 6. Trazer tudo

Em **Ajustes**. Faça pelo computador e deixe a página aberta até terminar.

- **Bingers:** no app, vá em **Settings > Export my data** e solte o zip no shelf. Se o seu histórico do TV Time já está no Bingers, este arquivo basta.
- **TV Time:** o app fechou em 15/07/2026 e não dá mais para pedir os dados. Só serve o zip `gdpr-data.zip`, se você baixou antes.
- **Skoob:** não tem exportação própria. No Chrome, instale [Skoob para Goodreads e Livrim](https://chromewebstore.google.com/detail/skoob-para-goodreads-e-li/opoganipadbfafmgibimagcploonelje), abra **Minha estante** no Skoob, clique na extensão, escolha **Goodreads** e **Gerar CSV**. A extensão é de terceiros: ela lê a página da sua estante. Remova depois de usar.
- **Livros antigos do Obsidian:** solte no shelf um zip da pasta `Exlibris`. Todos entram como lidos. Faça isto antes do Kindle. Daí em diante, escreva, corrija e apague citações **só no shelf**: o Obsidian vira uma cópia para ler, atualizada em até meia hora. Seus textos fora das citações ficam como estão.
- **Steam:** deixe **Detalhes dos jogos** como público no perfil, escreva seu Steam ID e toque em **Sincronizar Steam**.
- **Switch 1:** copie `shelf.nro` para a pasta `switch` do cartão, abra no console e leia o código com o celular. O console continua sem internet.
- **Kindle:** em **Ajustes > Kindle**, copie as duas variáveis para a stack do exlibris no Portainer e faça o redeploy dela. Depois copie a pasta `kindle/highlightsautosync.koplugin` do exlibris para `koreader/plugins` no Kindle, por USB, e use **Highlights autosync > Sync all books in history now**. O destaque normal vira citação, o invertido vai para a aba **Pesquisar** do livro e o sublinhado (vocabulário) fica de fora.
