const $ = (id) => document.getElementById(id);
const eBelas = (nome) => /belas/i.test(nome);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let dados = { escaloes: [], avisos: [], patrocinadores: [], slideSeconds: 15 };
let idx = Number(new URLSearchParams(location.search).get('slide')) || 0;
let avisoIdx = 0;

function relogio() {
  $('relogio').textContent = new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
}

function linhaJogo(j) {
  const mid = j.resultado ?? j.hora ?? '';
  return `<div class="jogo ${eBelas(j.casa) || eBelas(j.fora) ? 'clube' : ''}">
    <span class="data">${esc(j.data || '')}</span><span class="casa">${esc(j.casa)}</span>
    <span class="res">${esc(mid)}</span><span>${esc(j.fora)}</span></div>`;
}

function slideEscalao(e) {
  const tabela = e.classificacao.length
    ? `<table><thead><tr><th>#</th><th class="eq">Equipa</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>DG</th></tr></thead><tbody>${
      e.classificacao.map((c) => `<tr class="${eBelas(c.equipa) ? 'clube' : ''}"><td>${c.pos}</td><td class="eq">${esc(c.equipa)}</td><td>${c.pts}</td><td>${c.j}</td><td>${c.v}</td><td>${c.e}</td><td>${c.d}</td><td>${esc(c.dg)}</td></tr>`).join('')
    }</tbody></table>`
    : '<p class="vazio">Classificação indisponível</p>';
  const lista = (l, n) => (l.length ? l.slice(0, n).map(linhaJogo).join('') : '<p class="vazio">Sem jogos</p>');
  const doBelas = (l) => l.filter((j) => eBelas(j.casa) || eBelas(j.fora));
  return `<div class="col"><h2>Classificação</h2>${tabela}</div>
    <div class="col">
      <section><h2>Últimos resultados</h2>${lista(e.resultados, 6)}</section>
      <section><h2>Próximos jogos do Belas</h2>${lista(doBelas(e.proximos), 5)}</section>
    </div>`;
}

function slidesPatrocinadores() {
  const por = 15;
  const out = [];
  for (let i = 0; i < dados.patrocinadores.length; i += por) {
    const imgs = dados.patrocinadores.slice(i, i + por)
      .map((f) => `<div class="card" style="background-image:url('img/patrocinadores/${encodeURIComponent(f)}')"></div>`).join('');
    out.push({ titulo: 'Patrocinadores', classe: 'patrocinadores', patrocinadores: true, html: `<h2>Obrigado aos nossos patrocinadores</h2><div class="grelha">${imgs}</div>` });
  }
  return out;
}

// pré-carrega os logótipos para a TV não mostrar cartões vazios
let precarregados = false;
function precarregar() {
  if (precarregados || !dados.patrocinadores.length) return;
  precarregados = true;
  dados.patrocinadores.forEach((f) => { new Image().src = `img/patrocinadores/${encodeURIComponent(f)}`; });
}

function mostrar() {
  const slides = [
    ...dados.escaloes.map((e) => ({ titulo: `${e.nome} · ${e.competicao}`, html: slideEscalao(e) })),
    ...slidesPatrocinadores(),
  ];
  if (!slides.length) {
    $('titulo').textContent = '';
    $('slide').innerHTML = '<div class="aviso-simples">A carregar dados…</div>';
    return null;
  }
  idx = ((idx % slides.length) + slides.length) % slides.length;
  const s = slides[idx];
  idx++;
  $('titulo').textContent = s.titulo;
  const slide = $('slide');
  slide.className = s.classe || '';
  slide.style.animation = 'none';
  slide.offsetHeight;
  slide.style.animation = '';
  slide.innerHTML = s.html;
  return s;
}

function rodarAviso() {
  if (!dados.avisos.length) { $('aviso').textContent = ''; return; }
  $('aviso').textContent = dados.avisos[avisoIdx++ % dados.avisos.length];
}

async function carregar() {
  try {
    dados = await (await fetch('dados.json', { cache: 'no-store' })).json();
    precarregar();
  } catch { /* mantém os últimos dados */ }
}

let timer;
let pausado = false;
function proximo() {
  const s = mostrar();
  rodarAviso();
  const seg = s?.patrocinadores ? (dados.patrocinadoresSeconds || 8) : (dados.slideSeconds || 15);
  if (!pausado) timer = setTimeout(proximo, seg * 1000);
}

async function arranque() {
  await carregar();
  clearTimeout(timer);
  proximo();
}
relogio();
setInterval(relogio, 10000);
setInterval(carregar, 5 * 60 * 1000);
arranque();
