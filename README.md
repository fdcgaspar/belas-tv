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

## Interface e navegação

- Resultados e agenda mostram até seis jogos por página. Escalões sem informação aparecem num aviso separado; a falta de resultados não é apresentada como ausência de jogos.
- Cada classificação aparece uma vez por volta. Entra um patrocinador em destaque após três ecrãs desportivos; os patrocinadores seguintes entram na próxima volta. Com os dados atuais, o ciclo tem 19 ecrãs e dura 3 min 49 s.
- O topo e os logótipos do rodapé mudam apenas na transição de ecrã. Nas classificações, o topo acompanha o mesmo escalão.
- Anterior/Seguinte e o seletor de ecrã deixam o carrossel pausado. Retomar conserva o tempo restante. Atalhos: setas esquerda/direita e Espaço, quando o foco não está num controlo.
- A preferência de movimento reduzido abre o carrossel pausado. Os botões mantêm uma área própria, fora dos logótipos.
- A data de recolha é apresentada no ecrã. Dados atrasados e falhas de ligação são identificados; a última resposta válida fica guardada neste browser e há nova tentativa automática após 30 segundos quando a rede falha.
- `public/patrocinadores.json` guarda os nomes, originais e ligações publicados pelo clube. Os ficheiros em `public/img/patrocinadores/originais/` preservam as versões de maior resolução. A ampliação está limitada a 1,25 vezes a resolução nativa; não são inventados contactos ou descrições.

## API do zerozero (implementada, não usada)

`sources/api.js` está pronto mas inativo. Para testar: `"fonte": "api"` + chave em `ZEROZERO_API_KEY`. A documentação pública só mostra `/v0/teamInfo/{id}`; os endpoints de jogos/classificação são suposições (configuráveis em `api.endpoints`) e o mapeamento de campos tem de ser validado com a chave real. Plano gratuito: 250 chamadas/mês, 2 equipas.

## Publicar na internet (GitHub Pages, grátis)

A recolha é feita neste Mac, onde o acesso ao zerozero funciona. O GitHub recebe apenas os ficheiros estáticos na branch `gh-pages`; o workflow publica-os sem consultar o zerozero. Os botões Anterior, Pausar/Retomar e Seguinte estão temporariamente disponíveis também no site publicado. Para os retirar, remover a referência a `controls.js` de `public/index.html`.

Preparação única:

1. Autenticar o Git para enviar para `https://github.com/fdcgaspar/belas-tv.git`.
2. Enviar a configuração atualizada de `.github/workflows/publicar.yml` para `main`, para remover a recolha agendada no GitHub.
3. Em **Settings → Pages → Source**, escolher **GitHub Actions**.
4. Executar `NODE_OPTIONS=--use-system-ca npm run publicar` para criar/atualizar a branch `gh-pages` e iniciar a publicação.
5. Depois da primeira publicação bem-sucedida, executar `npm run automatizar` para instalar o agendamento deste utilizador no macOS.

O endereço previsto é `https://fdcgaspar.github.io/belas-tv/`. Se o repositório não existir, deve ser criado como **público** para usar o plano gratuito.

O Mac publica a cada 30 minutos enquanto a sessão estiver iniciada e estiver acordado, e ao carregar o agendamento. Não precisa de ter o VS Code nem o servidor local abertos. Desligado ou suspenso, o site mantém os últimos dados publicados. A atualização não é garantida ao minuto.

- Publicação manual: `NODE_OPTIONS=--use-system-ca npm run publicar`.
- Registos: `data/publicacao.log` e `data/publicacao-erros.log`.
- Desativar: `launchctl bootout gui/$(id -u)/pt.cdbelas.tv.publicar`.
- Remover o ficheiro do agendamento: `rm ~/Library/LaunchAgents/pt.cdbelas.tv.publicar.plist`.
- Reativar ou atualizar o caminho: `npm run automatizar`.

O script usa os dados locais anteriores se algum escalão falhar. A publicação trabalha numa pasta temporária e não muda a branch ou os ficheiros de trabalho do projeto.

A publicação automática suspende-se se houver alterações locais no código, conteúdo ou configuração por guardar num commit autorizado. Assim, os testes locais não são enviados automaticamente para o site.

## Notas

- Usa scraping de HTML: se o zerozero mudar o layout, ajustar `scraper.js`. Pedidos espaçados 2 s e só a cada 30 min. Vale a pena contactar o zerozero/AF Lisboa a pedir autorização ou feed.
- Nesta máquina corporativa é preciso `NODE_OPTIONS=--use-system-ca` por causa do certificado do proxy.
