const express = require('express');
const fs = require('fs');
const path = require('path');
const { obterEscalao } = require('./sources');

const ROOT = __dirname;
const CACHE = path.join(ROOT, 'data', 'cache.json');
const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };

let estado = readJson(CACHE, { atualizadoEm: null, escaloes: [] });

async function atualizar() {
  const config = readJson(path.join(ROOT, 'config.json'), { escaloes: [] });
  const anteriores = new Map(estado.escaloes.map((e) => [e.nome, e]));
  const escaloes = [];
  for (const esc of config.escaloes) {
    try {
      escaloes.push({ ...(await obterEscalao(esc, config)), atualizadoEm: new Date().toISOString() });
    } catch (err) {
      console.error(`[${esc.nome}] falhou: ${err.message}`);
      // mantém o último valor bom para o ecrã nunca ficar vazio
      if (anteriores.has(esc.nome)) escaloes.push(anteriores.get(esc.nome));
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  estado = { atualizadoEm: new Date().toISOString(), escaloes };
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify(estado, null, 2));
  console.log(`Dados atualizados (${escaloes.length} escalões)`);
}

const app = express();
app.get('/api/dados', (_req, res) => {
  const config = readJson(path.join(ROOT, 'config.json'), {});
  res.json({
    clube: config.clube,
    slideSeconds: config.slideSeconds || 15,
    patrocinadoresSeconds: config.patrocinadoresSeconds || 8,
    avisos: readJson(path.join(ROOT, 'avisos.json'), { avisos: [] }).avisos,
    patrocinadores: readJson(path.join(ROOT, 'public', 'img', 'patrocinadores', 'index.json'), []),
    ...estado,
  });
});
app.use(express.static(path.join(ROOT, 'public')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Ecrã em http://localhost:${port}`));

const minutos = readJson(path.join(ROOT, 'config.json'), {}).refreshMinutes || 30;
atualizar().catch(console.error);
setInterval(() => atualizar().catch(console.error), minutos * 60 * 1000);
