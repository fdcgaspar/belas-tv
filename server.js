const express = require('express');
const fs = require('fs');
const path = require('path');
const { recolher, montarPayload, lerConfig, readJson } = require('./lib/dados');
const { criarGestao } = require('./lib/gestao');

const ROOT = __dirname;
const CACHE = path.join(ROOT, 'data', 'cache.json');

let estado = readJson(CACHE, { atualizadoEm: null, escaloes: [] });

async function atualizar() {
  const escaloes = await recolher(estado.escaloes);
  estado = { atualizadoEm: new Date().toISOString(), escaloes };
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify(estado, null, 2));
  console.log(`Dados atualizados (${escaloes.length} escalões)`);
}

const app = express();
app.use('/gestao', criarGestao());
// mesmo formato do dados.json publicado no GitHub Pages
app.get('/dados.json', (_req, res) => res.json(montarPayload(estado.escaloes, estado.atualizadoEm)));
app.use(express.static(path.join(ROOT, 'public')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Ecrã em http://localhost:${port}`));

atualizar().catch(console.error);
setInterval(() => atualizar().catch(console.error), (lerConfig().refreshMinutes || 30) * 60 * 1000);
