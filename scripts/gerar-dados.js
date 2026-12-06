// Gera public/dados.json para publicar como site estático (GitHub Pages).
// Se um escalão falhar, tenta reaproveitar o último valor bom do site já publicado (PAGES_URL).
const fs = require('fs');
const path = require('path');
const { recolher, montarPayload, readJson } = require('../lib/dados');
const {fontePura}=require('../lib/classificacoes');

async function anteriores() {
  const root = path.join(__dirname, '..');
  const locais = [
    ...readJson(path.join(root, 'public', 'dados.json'), { escaloes: [] }).escaloes,
    ...readJson(path.join(root, 'data', 'cache.json'), { escaloes: [] }).escaloes,
  ];
  // Prefere o valor mais recente de cada escalão, mesmo sem rede.
  const mapa = new Map();
  for (const e of locais) {
    if (!mapa.has(e.nome) || (e.atualizadoEm || '') > (mapa.get(e.nome).atualizadoEm || '')) mapa.set(e.nome, e);
  }
  if (mapa.size) return [...mapa.values()].map(fontePura);
  const url = process.env.PAGES_URL;
  if (!url) return [];
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/dados.json`);
    return res.ok ? ((await res.json()).escaloes || []).map(fontePura) : [];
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
  fs.writeFileSync(destino + '.tmp', JSON.stringify(montarPayload(escaloes, new Date().toISOString())));
  fs.renameSync(destino + '.tmp', destino);
  console.log(`dados.json gerado (${escaloes.length} escalões)`);
})();
