// Gera public/dados.json para publicar como site estático (GitHub Pages).
// Se um escalão falhar, tenta reaproveitar o último valor bom do site já publicado (PAGES_URL).
const fs = require('fs');
const path = require('path');
const { recolher, montarPayload } = require('../lib/dados');

async function anteriores() {
  const url = process.env.PAGES_URL;
  if (!url) return [];
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/dados.json`);
    return res.ok ? (await res.json()).escaloes || [] : [];
  } catch {
    return [];
  }
}

(async () => {
  const escaloes = await recolher(await anteriores());
  if (!escaloes.length) {
    console.error('Sem dados de nenhum escalão — a abortar para não publicar um ecrã vazio.');
    process.exit(1);
  }
  const destino = path.join(__dirname, '..', 'public', 'dados.json');
  fs.writeFileSync(destino, JSON.stringify(montarPayload(escaloes, new Date().toISOString())));
  console.log(`dados.json gerado (${escaloes.length} escalões)`);
})();
