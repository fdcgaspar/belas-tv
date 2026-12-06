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

- Os resultados mostram até seis jogos por página. A agenda apresenta o próximo jogo de cada escalão num único card em lista, ordenado por data, com indicação de casa/fora. A falta de dados não é apresentada como ausência de jogos.
- Cada classificação aparece uma vez por volta. As secções do clube ficam intercaladas entre classificações; entra um patrocinador em destaque após três ecrãs de conteúdo. Os patrocinadores seguintes entram na próxima volta. A duração adapta-se aos dados disponíveis.
- O topo e os logótipos do rodapé mudam apenas na transição de ecrã. Nas classificações, o topo acompanha o mesmo escalão.
- Anterior/Seguinte e o seletor de ecrã deixam o carrossel pausado. Retomar conserva o tempo restante. Atalhos: setas esquerda/direita e Espaço, quando o foco não está num controlo.
- A preferência de movimento reduzido abre o carrossel pausado. Os botões mantêm uma área própria, fora dos logótipos.
- A data de recolha é apresentada no ecrã. Dados atrasados e falhas de ligação são identificados; a última resposta válida fica guardada neste browser e há nova tentativa automática após 30 segundos quando a rede falha.
- `public/patrocinadores.json` guarda os nomes, originais e ligações publicados pelo clube. Os ficheiros em `public/img/patrocinadores/originais/` preservam as versões de maior resolução. A ampliação está limitada a 1,25 vezes a resolução nativa; não são inventados contactos ou descrições.
- `public/conteudos.json` configura bar, inscrições, mapa de treinos e loja. Os preços do bar e a campanha de inscrições vêm do vídeo fornecido; os horários gerais vêm da página 9 do manual oficial de 2026/27, por escolha do utilizador. Os preços e a imagem da loja vêm do catálogo oficial. As fontes ficam identificadas no JSON.
- Todos os links apresentados nos ecrãs têm QR code local. Ao alterar um campo `link` em `conteudos.json` ou `patrocinadores.json`, executar `npm run gerar-qrcodes`. O gerador atualiza `public/qrcodes.json` e os SVG em `public/img/qrcodes/`; o script de publicação também executa este passo. Os QR incluem margem branca e foram testados por descodificação no browser.

## Área de gestão local

Com `npm start` ativo, abrir **http://localhost:3000/gestao/** neste Mac.

- O cabeçalho com título e ações e o menu ficam fixos, separados da área central que percorre o conteúdo.
- Em **Geral**, consultar o número de ecrãs e a duração estimada da volta, percorrer a sequência com os patrocinadores intercalados, filtrar páginas ativas/ocultas e reordenar por arrasto ou setas. É possível escolher os ecrãs e a duração, controlar a frequência dos patrocinadores e os logótipos do rodapé. A disponibilidade dos jogos e a visibilidade definida no editor de cada página continuam a aplicar-se. A programação é guardada em `public/carrossel.json`.
- Em **Patrocinadores**, pesquisar na lista e editar o apoio num painel ao lado (no telemóvel, abrir o editor e voltar à lista). É possível adicionar apoios, cancelar uma adição, repor as alterações do apoio selecionado, editar nomes e links, carregar imagens, ordenar a rotação e ocultar patrocinadores. Os links geram QR codes automaticamente. Os dados ficam em `public/patrocinadores.json`; imagens novas usam a biblioteca de uploads.
- O editor de **Horários de treino** começa pelo mapa semanal a toda a largura; no telemóvel, cada escalão tem um cartão com campos por dia. Apresentação, imagem e ligações ficam abaixo do mapa.
- Editar textos, preços, produtos, escalões e horários de bar, loja, treinos e inscrições. É possível adicionar, remover e ordenar linhas, incluir fins de semana e ocultar páginas do carrossel.
- Carregar imagens JPG, PNG ou WEBP até 8 MB, ou reutilizar a biblioteca. Cada página aceita uma imagem de apoio ou um cartaz em destaque. Os ficheiros são validados, ajustados ao ecrã e guardados em `public/img/uploads/`.
- Usar **Pré-visualizar** para ver a página com os dados por guardar. Esta operação não altera os conteúdos.
- Usar **Guardar alterações** para atualizar `public/conteudos.json` e os QR codes. As janelas do ecrã abertas no mesmo endereço recebem a alteração imediatamente; outros ecrãs recolhem a configuração de cinco em cinco minutos.
- Em **Classificações**, selecionar qualquer um dos dez escalões, corrigir equipa, posição, pontos, vitórias, empates, derrotas e golos. Jogos e diferença de golos são calculados; os pontos e a posição são controlados separadamente para permitir penalizações e critérios oficiais de desempate.
- O zerozero continua como base: apenas os campos corrigidos ficam fixos. **Repor** recupera os valores atuais da fonte por equipa ou escalão. **Recolher do zerozero** atualiza só o escalão escolhido, preservando as correções.
- Controlar a visibilidade e a duração de cada classificação. Para mudar o link da competição, repor as correções, guardar e recolher a nova fonte antes de editar a tabela.
- As correções ficam em `classificacoes.json`, separadas dos dados recolhidos em `data/cache.json`. **Guardar alterações** guarda a secção ativa; alterações pendentes noutras secções mantêm-se até serem guardadas ou descartadas. A pré-visualização das classificações não grava dados e a gravação atualiza os ecrãs locais abertos.
- A gestão guarda uma cópia anterior em `data/gestao/historico/` e recusa substituir alterações feitas entretanto noutra janela.

Guardar na gestão não cria commits nem publica na internet. A publicação continua dependente de guardar as alterações num commit autorizado; a proteção do publicador suspende envios quando existem alterações locais pendentes.

Os ficheiros da gestão estão em `admin/`, fora da pasta publicada. A página e a API aceitam apenas acessos locais por `localhost`, `127.0.0.1` ou `::1`; a gestão não é disponibilizada no GitHub Pages nem aos dispositivos da rede local.

Validação da API de gestão: `npm test`. Os testes usam diretórios temporários e não alteram os conteúdos reais.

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
