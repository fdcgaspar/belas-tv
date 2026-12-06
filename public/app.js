const $ = id => document.getElementById(id);
const eBelas = nome => /belas/i.test(nome);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
let dados = {escaloes:[], avisos:[], patrocinadores:[], refreshMinutes:30};
let slides = [], atual = 0, volta = 0, patrocinadorOffset = 0, faixaIdx = 0, mensagemIdx = 0;
let timer, repeticao, prazo = 0, restante = 0, carregado = false, falhaRede = false;
let pausado = movimentoReduzido.matches;
let metadadosPatrocinadores = {}, metadadosTentados = false;
const nomesPatrocinadores = {
  'cmsintra.jpg':'Câmara Municipal de Sintra', 'jfbelas.jpg':'Junta de Freguesia de Belas',
  '2606730_logomarca_pro_salute__page-0001.jpg':'Pro Salute', 'glfv_final.png':'GLFV',
  'grafiknow.jpg':'Grafiknow', 'churrasqueira-central-de-belas.jpg':'Churrasqueira Central de Belas',
  'jose-coleho-augusto.jpg':'José Coelho Augusto', 'logo-jp-monteiro.jpg':'JP Monteiro',
  'euroleva_UKC9CBN.jpg':'Euroleva', 'supreme-ideas-logo-12abr2023.jpg':'Supreme Ideas',
  'r25motors.jpg':'R25 Motors', 'mm-jardins.jpg':'MM Jardins', 'v-aguatech.jpg':'V. Aguatech',
};
async function fetchComTimeout(url, tempo=15000, opcoes={}) {
  if(typeof AbortController!=='function')return fetch(url,opcoes);
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),tempo);
  try { return await fetch(url,{...opcoes,signal:controller.signal}); }
  finally { clearTimeout(timeout); }
}
function nomePatrocinador(f) {
  return metadadosPatrocinadores[f]?.nome || nomesPatrocinadores[f] || f.replace(/\.[^.]+$/, '').replace(/[-_]/g,' ').replace(/\b\p{L}/gu,c=>c.toUpperCase());
}
function imagemPatrocinador(f) {
  const ficheiro = (metadadosPatrocinadores[f]?.ficheiro || f).split('/').map(encodeURIComponent).join('/');
  return `<img class="imagem-patrocinador" src="img/patrocinadores/${ficheiro}" alt="${esc(nomePatrocinador(f))}">`;
}
// Preserva o ficheiro original e limita a ampliação a 1,25x da resolução nativa.
function limitarImagens() {
  document.querySelectorAll('.imagem-patrocinador').forEach(img => {
    const ajustar = () => {
      if (!img.naturalWidth) return;
      img.style.setProperty('--largura-original', `${img.naturalWidth * 1.25}px`);
      img.style.setProperty('--altura-original', `${img.naturalHeight * 1.25}px`);
    };
    if (img.complete) ajustar(); else img.addEventListener('load', ajustar, {once:true});
  });
}
function nomeEscalao(e) { return e.nome.split(' · Futebol')[0].replaceAll(' · ', ' '); }
function modalidade(e) { return /Futebol de (\d)/.exec(e.nome)?.[0] || ''; }
function competicaoCurta(e) {
  const nome = e.competicao || '';
  const divisao = /\b(\d+|III|II|I)\s*[ªaº]?\s*Divis[aã]o/i.exec(nome);
  const serie = /S[eé]rie\s*(\d+)/i.exec(nome);
  const fase = /(\d+)[ªa]\s*Fase/i.exec(nome);
  const partes = [divisao ? `${divisao[1].replace('III','3').replace('II','2').replace('I','1')}ª Divisão` : '', fase ? `${fase[1]}ª fase` : '', serie ? `Série ${serie[1]}` : '', modalidade(e)];
  return partes.filter(Boolean).join(' · ') || nome;
}
function dataJogo(j, proximo) {
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(j.data || '');
  if (!m) return null;
  const base = new Date(dados.atualizadoEm || Date.now());
  let ano = Number(m[3]) || base.getFullYear();
  if (!m[3]) {
    const diferenca = Number(m[2]) - (base.getMonth()+1);
    if (diferenca > 6 && !proximo) ano--;
    if (diferenca < -6 && proximo) ano++;
  }
  const hora = /^(\d{1,2}):(\d{2})$/.exec(j.hora || '');
  return new Date(ano,Number(m[2])-1,Number(m[1]),hora?Number(hora[1]):23,hora?Number(hora[2]):59);
}
function jogosBelas(e, proximos) {
  return (proximos ? e.proximos : e.resultados).filter(j=>eBelas(j.casa)||eBelas(j.fora))
    .filter(j=>!proximos || !dataJogo(j,true) || dataJogo(j,true)>=new Date())
    .sort((a,b)=>(dataJogo(a,proximos)?.getTime()||(proximos?Infinity:0))-(dataJogo(b,proximos)?.getTime()||(proximos?Infinity:0)));
}
function resultadoBelas(j) {
  const r = /^(\d+)\s*[-–]\s*(\d+)$/.exec(j?.resultado || '');
  if (!r) return '';
  const a=Number(r[eBelas(j.casa)?1:2]), b=Number(r[eBelas(j.casa)?2:1]);
  return a===b?'E':a>b?'V':'D';
}
function cartaoJogo(e,j,proximo) {
  const estado=proximo?'':resultadoBelas(j);
  return `<article class="cartao-jogo"><div class="cartao-meta"><strong>${esc(nomeEscalao(e))}</strong><time>${esc(j.data || (proximo?'Data por confirmar':'Data indisponível'))}</time></div><div class="confronto"><strong>${esc(j.casa)}</strong><b>${esc(proximo?(j.hora||'vs'):j.resultado)}</b><strong>${esc(j.fora)}</strong></div><div class="cartao-base"><span>${esc(competicaoCurta(e))}</span>${estado?`<b class="estado estado-${estado}" aria-label="${{V:'Vitória',E:'Empate',D:'Derrota'}[estado]}">${estado}</b>`:''}</div></article>`;
}
function slidesJogos(proximos=false) {
  const existentes=[], pendentes=[];
  dados.escaloes.forEach(e=>{
    const jogos=jogosBelas(e,proximos), j=proximos?jogos[0]:jogos.at(-1);
    if (j) existentes.push(cartaoJogo(e,j,proximos)); else pendentes.push(nomeEscalao(e));
  });
  const paginas=Math.max(1,Math.ceil(existentes.length/6));
  return Array.from({length:paginas},(_,i)=>({
    id:`${proximos?'agenda':'resultados'}-${i}`, grupo:proximos?'Agenda':'Resultados', titulo:proximos?'Próximos jogos':'Últimos resultados',
    subtitulo:paginas>1?`Página ${i+1} de ${paginas}`:'Jogos do CD Belas', classe:'resumo', duracao:18,
    html:`<div class="grelha-jogos">${existentes.slice(i*6,(i+1)*6).join('') || '<p class="vazio">Nenhum jogo disponível nos dados recolhidos.</p>'}</div>${pendentes.length?`<aside class="dados-pendentes"><strong>${proximos?'Agenda ainda indisponível':'Resultado ainda indisponível'}</strong><span>${esc(pendentes.join(' · '))}</span></aside>`:''}`,
  }));
}
function classificacao(e) {
  if (!e.classificacao.length) return '<div class="vazio">Classificação ainda indisponível nos dados recolhidos.</div>';
  return `<table><caption class="sr-only">Classificação de ${esc(nomeEscalao(e))}</caption><thead><tr><th scope="col">#</th><th scope="col" class="eq">Equipa</th><th scope="col">J</th><th scope="col">V</th><th scope="col">E</th><th scope="col">D</th><th scope="col">DG</th><th scope="col">PTS</th></tr></thead><tbody>${e.classificacao.map(c=>`<tr class="${eBelas(c.equipa)?'clube':''}"><td>${c.pos}</td><th scope="row" class="eq">${eBelas(c.equipa)?'<img class="mini-emblema" src="img/logo.png" alt="">':''}${esc(c.equipa)}</th><td>${c.j}</td><td>${c.v}</td><td>${c.e}</td><td>${c.d}</td><td>${esc(c.dg)}</td><td class="pontos">${c.pts}</td></tr>`).join('')}</tbody></table>`;
}
function destaquePatrocinador(f,slot) {
  let contacto = '';
  try {
    const url = new URL(metadadosPatrocinadores[f]?.link);
    if(url.protocol==='https:') {
      const rotulo=url.hostname.includes('facebook.com')?'Facebook · '+nomePatrocinador(f):url.hostname.includes('instagram.com')?'Instagram · '+url.pathname.replaceAll('/',''):url.hostname.replace(/^www\./,'');
      contacto=`<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(rotulo)}</a>`;
    }
  } catch {}
  return {id:`patrocinador-${slot}`,grupo:'Patrocinadores',titulo:nomePatrocinador(f),subtitulo:'Patrocinador do CD Belas',classe:'patrocinador',duracao:8,
    html:`<div class="imagem-destaque">${imagemPatrocinador(f)}</div><div class="painel-destaque"><small>Obrigado pelo apoio</small><h2>${esc(nomePatrocinador(f))}</h2><p>Patrocinador do Clube Desportivo de Belas</p>${contacto}</div>`};
}
function construirSlides() {
  const desporto = dados.escaloes.length ? slidesJogos() : [];
  const seniores=dados.escaloes.find(e=>e.nome==='Seniores');
  const casa=seniores && jogosBelas(seniores,true).find(j=>eBelas(j.casa));
  if (casa) desporto.push({id:'casa',grupo:'Agenda',titulo:'Próximo jogo em casa',subtitulo:'Seniores',classe:'proximo-casa',duracao:15,
    html:`<div class="emblema-destaque"><img src="img/logo.png" alt="CD Belas"></div><div class="painel-destaque"><small>Vamos apoiar o Belas</small><h2>${esc(casa.casa)} <span>vs</span> ${esc(casa.fora)}</h2><p class="data-destaque">${esc(casa.data)} · ${esc(casa.hora || 'Horário por confirmar')}</p><p>${esc(competicaoCurta(seniores))}</p></div>`});
  if(dados.escaloes.length) desporto.push(...slidesJogos(true));
  dados.escaloes.forEach((e,i)=>desporto.push({id:`classificacao-${i}`,grupo:'Classificações',titulo:`Classificação · ${nomeEscalao(e)}`,subtitulo:competicaoCurta(e),classe:'classificacao',duracao:12,escalao:e,html:classificacao(e)}));
  const resultado=[];let slot=0;
  const inserir=()=>{
    if (!dados.patrocinadores.length) return;
    const f=dados.patrocinadores[(patrocinadorOffset+slot)%dados.patrocinadores.length];
    resultado.push(destaquePatrocinador(f,slot++));
  };
  desporto.forEach((s,i)=>{resultado.push(s);if((i+1)%3===0 || i===desporto.length-1)inserir();});
  if (!desporto.length) inserir();
  return resultado;
}
function faixaPatrocinadores() {
  const lista=dados.patrocinadores;
  $('faixa-patrocinadores').innerHTML=Array.from({length:Math.min(4,lista.length)},(_,i)=>`<div class="logo-patrocinador">${imagemPatrocinador(lista[(faixaIdx+i)%lista.length])}</div>`).join('');
  faixaIdx=lista.length?(faixaIdx+4)%lista.length:0;
}
function rodarAviso() {
  const escalao=slides[atual]?.escalao;
  const posicao=escalao?.classificacao.find(c=>eBelas(c.equipa));
  if(posicao) {
    $('ticker-conteudo').innerHTML=`<span class="ticker-escalao">${esc(nomeEscalao(escalao))}</span><strong>${posicao.pos}º lugar · ${posicao.pts} pontos</strong>`;
    return;
  }
  const mensagens=dados.avisos.map(a=>`<span class="selo">Clube</span><strong>${esc(a)}</strong>`);
  dados.escaloes.forEach(e=>{
    const c=e.classificacao.find(c=>eBelas(c.equipa));
    if(c)mensagens.push(`<span class="ticker-escalao">${esc(nomeEscalao(e))}</span><strong>${c.pos}º lugar · ${c.pts} pontos</strong>`);
  });
  $('ticker-conteudo').innerHTML=mensagens.length?mensagens[mensagemIdx++%mensagens.length]:'<strong>Clube Desportivo de Belas</strong>';
}
function atualizarEstadoDados() {
  const limiar=Math.max(60,(dados.refreshMinutes||30)*3)*60000;
  const tempos=dados.escaloes.map(e=>new Date(e.atualizadoEm || dados.atualizadoEm).getTime());
  const atrasados=tempos.filter(t=>!Number.isFinite(t)||Date.now()-t>limiar).length;
  const escalao=slides[atual]?.escalao;
  const data=new Date(escalao?.atualizadoEm || dados.atualizadoEm), valida=Number.isFinite(data.getTime());
  const quando=valida?data.toLocaleString('pt-PT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'data desconhecida';
  $('estado-dados').textContent=falhaRede?'Sem ligação · a mostrar os últimos dados':!dados.escaloes.length?'Dados desportivos ainda indisponíveis':atrasados?`Atualização atrasada · ${atrasados} ${atrasados===1?'escalão':'escalões'}`:`${escalao?'Escalão recolhido':'Dados recolhidos'} · ${quando}`;
  $('estado-dados').classList.toggle('atrasado',falhaRede || atrasados>0);
  $('estado-dados').title=dados.escaloes.map(e=>`${nomeEscalao(e)}: ${e.atualizadoEm||'sem data'}`).join('\n');
}
function notificar() { document.dispatchEvent(new CustomEvent('carrossel:alterado')); }
function mostrar() {
  const s=slides[atual];
  if(!s)return;
  $('titulo').textContent=s.titulo;
  $('competicao').textContent=s.subtitulo || '';
  const grupo=slides.filter(x=>x.grupo===s.grupo);
  $('indicadores').textContent=`${s.grupo} · ${grupo.indexOf(s)+1}/${grupo.length}`;
  $('slide').className=s.classe;
  $('slide').innerHTML=s.html;
  $('slide').setAttribute('aria-label',s.titulo);
  $('progresso').innerHTML=`<span style="animation-duration:${s.duracao}s"></span>`;
  restante=s.duracao*1000;
  faixaPatrocinadores();rodarAviso();limitarImagens();atualizarEstadoDados();notificar();
}
function agendar() {
  clearTimeout(timer);
  if(pausado || !slides.length)return;
  prazo=performance.now()+restante;
  timer=setTimeout(()=>avancarAutomatico(),restante);
}
function avancarAutomatico() {
  atual++;
  if(atual>=slides.length){
    volta++;
    patrocinadorOffset=(patrocinadorOffset+slides.filter(s=>s.grupo==='Patrocinadores').length)%Math.max(1,dados.patrocinadores.length);
    slides=construirSlides();atual=0;
  }
  mostrar();agendar();
}
function definirPausa(valor) {
  if(valor===pausado)return;
  if(valor){restante=Math.max(0,prazo-performance.now());clearTimeout(timer);}
  pausado=valor;document.body.classList.toggle('pausado',pausado);
  if(!pausado)agendar();notificar();
}
function mover(passo) {
  if(!slides.length)return;
  definirPausa(true);
  atual=((atual+passo)%slides.length+slides.length)%slides.length;
  mostrar();
}
function selecionarSlide(id) {
  const i=slides.findIndex(s=>s.id===id);
  if(i<0)return;
  definirPausa(true);atual=i;mostrar();
}
function semDados() {
  $('titulo').textContent='Dados indisponíveis';$('competicao').textContent='';$('indicadores').textContent='';
  $('slide').className='estado-vazio';
  $('slide').innerHTML='<div class="vazio"><h2>Não foi possível carregar os dados</h2><p>Vamos tentar novamente dentro de 30 segundos.</p><button id="tentar-novamente" type="button">Tentar novamente</button></div>';
  $('tentar-novamente').addEventListener('click',()=>carregar());
}
async function carregar() {
  clearTimeout(repeticao);
  if(!metadadosTentados) {
    metadadosTentados=true;
    try {
      const res=await fetchComTimeout('patrocinadores.json',5000);
      if(res.ok)metadadosPatrocinadores=await res.json();
    }catch{ /* os nomes e imagens anteriores continuam disponíveis */ }
  }
  try {
    const res=await fetchComTimeout('dados.json',15000,{cache:'no-store'});
    if(!res.ok)throw new Error('Dados indisponíveis');
    const novos=await res.json();
    if(!Array.isArray(novos.escaloes)||!Array.isArray(novos.patrocinadores)||(!novos.escaloes.length&&!novos.patrocinadores.length))throw new Error('Dados inválidos');
    dados={...dados,...novos};falhaRede=false;
    try{localStorage.setItem('belas-tv-dados',JSON.stringify(dados));}catch{}
  }catch{
    falhaRede=true;
    if(!carregado){try{const cache=JSON.parse(localStorage.getItem('belas-tv-dados'));if(Array.isArray(cache?.escaloes)&&Array.isArray(cache?.patrocinadores))dados={...dados,...cache};}catch{}}
  }
  if(!carregado){
    slides=construirSlides();
    if(slides.length){
      carregado=true;
      atual=((Number(new URLSearchParams(location.search).get('slide'))||0)%slides.length+slides.length)%slides.length;
      mostrar();agendar();
    }else semDados();
  }else{
    // O ecrã pausado permanece estável; a atualização entra na próxima navegação.
    const id=slides[atual]?.id;slides=construirSlides();
    atual=Math.max(0,slides.findIndex(s=>s.id===id));notificar();
  }
  atualizarEstadoDados();
  repeticao=setTimeout(carregar,falhaRede||!dados.escaloes.length?30000:5*60000);
}
const ajustarMovimento=e=>{if(e.matches)definirPausa(true);};
if(movimentoReduzido.addEventListener)movimentoReduzido.addEventListener('change',ajustarMovimento);
else movimentoReduzido.addListener(ajustarMovimento);
document.body.classList.toggle('pausado',pausado);
carregar();
