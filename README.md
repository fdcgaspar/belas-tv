# Belas TV

Ecrã de TV para o café: classificações, últimos resultados e próximos jogos por escalão do CD Belas, a rodar em carrossel. Dados vêm das páginas de competição do zerozero.

## Correr

```
npm install
npm start
```

Abrir `http://<ip-do-pc>:3000` no browser da smart TV (ou num mini-PC/Raspberry Pi em modo quiosque). Os dados atualizam a cada 30 min e ficam em `data/cache.json`; se a fonte falhar, mantém-se o último valor bom.

## Configurar

- `config.json` — `fonte` (`scraper` por omissão, ou `api`) e um escalão por entrada, com o link da **página da competição** no zerozero (`https://www.zerozero.pt/edicao/.../<id>`) e, para a API, o `zerozeroTeamId`. Para adicionar: abrir a equipa do escalão no zerozero, clicar na competição e copiar o URL.
- `avisos.json` — mensagens que rodam no rodapé.
- `public/img/patrocinadores/` — logótipos (descarregados de cdbelas.emjogo.pt); a lista fica em `index.json`.
- Debug: `http://localhost:3000/?slide=N` abre diretamente o slide N.

## API do zerozero (implementada, não usada)

`sources/api.js` está pronto mas inativo. Para testar: `"fonte": "api"` + chave em `ZEROZERO_API_KEY`. A documentação pública só mostra `/v0/teamInfo/{id}`; os endpoints de jogos/classificação são suposições (configuráveis em `api.endpoints`) e o mapeamento de campos tem de ser validado com a chave real. Plano gratuito: 250 chamadas/mês, 2 equipas.

## Publicar na internet (GitHub Pages, grátis)

O workflow `.github/workflows/publicar.yml` corre a cada 30 min (e a cada push para `main`): executa `scripts/gerar-dados.js`, que cria `public/dados.json`, e publica a pasta `public/` no GitHub Pages. Se um escalão falhar, reaproveita o último valor bom do site já publicado.

Passos únicos: criar o repositório **público** `belas-tv`, fazer push de `main`, e em *Settings → Pages → Source* escolher **GitHub Actions**. O ecrã fica em `https://<conta>.github.io/belas-tv/`.

## Notas

- Usa scraping de HTML: se o zerozero mudar o layout, ajustar `scraper.js`. Pedidos espaçados 2 s e só a cada 30 min. Vale a pena contactar o zerozero/AF Lisboa a pedir autorização ou feed.
- Nesta máquina corporativa é preciso `NODE_OPTIONS=--use-system-ca` por causa do certificado do proxy.
