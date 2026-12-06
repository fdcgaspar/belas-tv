const cheerio = require('cheerio');

const UA = 'Mozilla/5.0 (compatible; belas-tv/1.0; ecra do cafe do CD Belas)';
const txt = (el) => el.text().replace(/\s+/g, ' ').trim();

async function fetchHtml(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-PT' }, signal:AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.text();
}

// Extrai classificação, últimos resultados e próximos jogos de uma página de edição do zerozero.
function parseEdicao(html) {
  const $ = cheerio.load(html);
  const competicao = txt($('h1').first());

  const classificacao = [];
  const resultados = [];
  const proximos = [];

  $('table.zztable').each((_, t) => {
    const table = $(t);
    const head = txt(table.find('tr').first());
    if (/^.*PJVEDGMGSDG/.test(head.replace(/ /g, ''))) {
      table.find('tr').slice(1).each((_, r) => {
        const c = $(r).find('td').map((_, td) => txt($(td))).get();
        if (c.length < 11 || !/^\d+$/.test(c[0])) return;
        classificacao.push({
          pos: +c[0], equipa: c[2], pts: +c[3], j: +c[4], v: +c[5], e: +c[6], d: +c[7], gm: +c[8], gs: +c[9], dg: c[10],
        });
      });
      return;
    }
    table.find('tr').each((_, r) => {
      const row = $(r);
      const res = row.find('td.result');
      const vs = row.find('td.vs');
      const equipas = row.find('td.text');
      if (equipas.length < 2) return;
      const data = txt(row.find('td').first());
      if (res.length) {
        resultados.push({ data, casa: txt(equipas.first()), fora: txt(equipas.last()), resultado: txt(res) });
      } else if (vs.length) {
        proximos.push({ data, hora: txt(vs), casa: txt(equipas.first()), fora: txt(equipas.last()) });
      }
    });
  });

  // a data só aparece na primeira linha de cada bloco; propaga-a às seguintes
  for (const lista of [resultados, proximos]) {
    let atual = '';
    for (const j of lista) {
      if (j.data) atual = j.data; else j.data = atual;
    }
  }

  return { competicao, classificacao, resultados, proximos };
}

async function scrapeEscalao(escalao) {
  return { nome: escalao.nome, ...parseEdicao(await fetchHtml(escalao.edicao)) };
}

module.exports = { parseEdicao, scrapeEscalao };
