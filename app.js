const $ = id => document.getElementById(id);
const eBelas = nome => /belas/i.test(nome);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)');
let dados = {escaloes:[], avisos:[], patrocinadores:[], refreshMinutes:30};
let slides = [], atual = 0, volta = 0, patrocinadorOffset = 0, faixaIdx = 0, mensagemIdx = 0;
let timer, repeticao, prazo = 0, restante = 0, carregado = false, falhaRede = false;
let pausado = movimentoReduzido.matches;
let metadadosPatrocinadores = {};
let conteudosClube = {}, qrcodes = {}, planoCarrossel = {};
let listaPatrocinadoresBase=[];
function patrocinadoresVisiveis(){
 const lista=[...new Set([...listaPatrocinadoresBase,...Object.keys(metadadosPatrocinadores)])];
 return lista.filter(f=>metadadosPatrocinadores[f]?.visivel!==false).sort((a,b)=>(metadadosPatrocinadores[a]?.ordem??lista.indexOf(a))-(metadadosPatrocinadores[b]?.ordem??lista.indexOf(b)));
}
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
  return `<img class="imagem-patrocinador" src="${ficheiro.startsWith('img/')?ficheiro:'img/patrocinadores/'+ficheiro}" alt="${esc(nomePatrocinador(f))}">`;
}
function ligacaoComQr(link, rotulo) {
  try {
    const url=new URL(link);
    if(url.protocol!=='https:')return '';
    const imagem=qrcodes[url.href];
    return `<div class="contacto-qr">${imagem?`<figure class="qr-cartao"><img src="${esc(imagem)}" alt="QR code para ${esc(rotulo)}"><figcaption>Aponta a câmara</figcaption></figure>`:''}<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(rotulo)}</a></div>`;
  } catch { return ''; }
}
function preco(valor) { return Number(valor).toLocaleString('pt-PT',{style:'currency',currency:'EUR'}); }
function listaPrecos(itens) {
  return `<ul class="lista-precos" style="--itens:${itens.length}">${itens.map(item=>`<li><div><strong>${esc(item.nome)}</strong>${item.detalhe?`<span>${esc(item.detalhe)}</span>`:''}</div><b>${esc(preco(item.preco))}</b></li>`).join('')}</ul>`;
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
  if(proximos)return [agendaLista()];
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
function agendaLista() {
  const jogos=dados.escaloes.map(e=>({e,j:jogosBelas(e,true)[0]}));
  jogos.sort((a,b)=>(a.j&&dataJogo(a.j,true)?.getTime()||Infinity)-(b.j&&dataJogo(b.j,true)?.getTime()||Infinity));
  return {id:'agenda-0',grupo:'Agenda',titulo:'Próximos jogos',subtitulo:'Um jogo por escalão · Casa e fora',classe:'agenda',duracao:20,
    html:`<div class="cartao-agenda"><div class="agenda-cabecalho"><span>Data e hora</span><span>Escalão</span><span>Jogo</span><span>Local</span></div><ol class="agenda-lista" style="--jogos:${jogos.length}">${jogos.map(({e,j})=>`<li class="agenda-linha"><time>${j?`${esc(j.data||'Data por confirmar')}${j.hora?` · ${esc(j.hora)}`:''}`:'—'}</time><strong class="agenda-escalao">${esc(nomeEscalao(e))}</strong><span class="agenda-confronto">${j?`<strong>${esc(j.casa)}</strong><span class="vs">vs</span><strong>${esc(j.fora)}</strong>`:'Agenda ainda indisponível'}</span><span class="local-jogo ${j&&eBelas(j.casa)?'em-casa':''}">${j?(eBelas(j.casa)?'Casa':'Fora'):'Por confirmar'}</span></li>`).join('')}</ol></div>`};
}
function classificacao(e) {
  if (!e.classificacao.length) return '<div class="cartao-classificacao"><div class="vazio">Classificação ainda indisponível nos dados recolhidos.</div></div>';
  return `<div class="cartao-classificacao"><table style="--linhas:${e.classificacao.length}"><caption class="sr-only">Classificação de ${esc(nomeEscalao(e))}</caption><thead><tr><th scope="col">#</th><th scope="col" class="eq">Equipa</th><th scope="col">J</th><th scope="col">V</th><th scope="col">E</th><th scope="col">D</th><th scope="col">DG</th><th scope="col">PTS</th></tr></thead><tbody>${e.classificacao.map(c=>`<tr class="${eBelas(c.equipa)?'clube':''}"><td>${c.pos}</td><th scope="row" class="eq">${eBelas(c.equipa)?'<img class="mini-emblema" src="img/logo.png" alt="">':''}${esc(c.equipa)}</th><td>${c.j}</td><td>${c.v}</td><td>${c.e}</td><td>${c.d}</td><td>${esc(c.dg)}</td><td class="pontos">${c.pts}</td></tr>`).join('')}</tbody></table></div>`;
}
function destaquePatrocinador(f,slot) {
  let contacto = '';
  try {
    const url = new URL(metadadosPatrocinadores[f]?.link);
    if(url.protocol==='https:') {
      const rotulo=url.hostname.includes('facebook.com')?'Facebook · '+nomePatrocinador(f):url.hostname.includes('instagram.com')?'Instagram · '+url.pathname.replaceAll('/',''):url.hostname.replace(/^www\./,'');
      contacto=ligacaoComQr(url.href,rotulo);
    }
  } catch {}
  return {id:`patrocinador-${slot}`,grupo:'Patrocinadores',titulo:nomePatrocinador(f),subtitulo:'Patrocinador do CD Belas',classe:'patrocinador',duracao:metadadosPatrocinadores[f]?.duracao||8,
    html:`<div class="imagem-destaque">${imagemPatrocinador(f)}</div><div class="painel-destaque"><small>Obrigado pelo apoio</small><h2>${esc(nomePatrocinador(f))}</h2>${contacto||'<p>Patrocinador do Clube Desportivo de Belas</p>'}</div>`};
}
function slidesClube() {
  const out=[],c=conteudosClube;
  const imagem=(p,classe='imagem-apoio')=>p.imagem?`<div class="${classe}"><img src="${esc(p.imagem)}" alt="${esc(p.imagemAlt||p.titulo)}"></div>`:'';
  const adicionar=(key,p,slide)=>{
    if(p.visivel===false)return;
    if(p.modoImagem==='cartaz'&&p.imagem) {
      slide.classe='clube-cartaz'+(p.link?'':' sem-link');
      slide.html=`${imagem(p,'imagem-cartaz')}${p.link?`<div class="painel-destaque"><small>${esc(p.titulo)}</small>${ligacaoComQr(p.link,p.linkRotulo||'Mais informações')}</div>`:''}`;
    }
    out.push({...slide,id:`clube-${key}`,grupo:'Clube',titulo:p.titulo,subtitulo:p.subtitulo,duracao:p.duracao||slide.duracao});
  };
  if(c.bar)adicionar('bar',c.bar,{classe:'clube-bar'+(!c.bar.imagem&&!c.bar.link?' sem-imagem':''),duracao:15,
    html:`<div class="cartao-servico"><h2>${esc(c.bar.chamada??'Sabores do nosso clube')}</h2>${listaPrecos(c.bar.itens)}<p class="nota-servico">${esc(c.bar.rodape??'Venha desfrutar!')}</p></div>${c.bar.imagem||c.bar.link?`<div class="foto-bar ${c.bar.link?'com-contacto':''}">${c.bar.imagem?`<img src="${esc(c.bar.imagem)}" alt="${esc(c.bar.imagemAlt||'Imagem do bar do clube')}">`:''}${ligacaoComQr(c.bar.link,c.bar.linkRotulo||'Informações do bar')}</div>`:''}`});
  if(c.inscricoes)adicionar('inscricoes',c.inscricoes,{classe:'clube-inscricoes',duracao:18,
    html:`<div class="cartao-servico"><h2>${esc(c.inscricoes.chamada)}</h2><p class="faixa-campanha">${esc(c.inscricoes.campanha)}</p><table class="inscricoes-tabela"><thead><tr><th scope="col">Escalão</th><th scope="col">Ano de nascimento</th></tr></thead><tbody>${c.inscricoes.grupos.map(g=>`<tr><th scope="row">${esc(g.escalao)}</th><td>${esc(g.nascimento)}</td></tr>`).join('')}</tbody></table><p class="condicoes-campanha">${esc(c.inscricoes.condicoes)}</p></div><div class="painel-destaque ${c.inscricoes.imagem?'com-imagem':''}"><small>CD Belas · Formação</small>${c.inscricoes.imagem?imagem(c.inscricoes):`<h2>${esc(c.inscricoes.chamadaLateral??'Formar hoje as estrelas de amanhã')}</h2><p>${esc(c.inscricoes.textoLateral??'Inscrições na secretaria')}</p>`}${ligacaoComQr(c.inscricoes.link,c.inscricoes.linkRotulo||'Informações e contactos')}<p class="telefone-clube">${esc(c.inscricoes.contacto)}</p></div>`});
  if(c.treinos) {
    const hoje=new Date().getDay();
    const diaAtual=d=>{const n=/^[2-6]/.exec(d);return n?Number(n[0])-1:/s[áa]b/i.test(d)?6:/dom/i.test(d)?0:-1;};
    adicionar('treinos',c.treinos,{classe:'clube-treinos',duracao:20,
      html:`<div class="cartao-servico"><table class="tabela-treinos"><caption class="sr-only">${esc(c.treinos.titulo)} · ${esc(c.treinos.subtitulo)}</caption><thead><tr><th scope="col">Escalão</th>${c.treinos.dias.map(d=>`<th scope="col" class="${hoje===diaAtual(d)?'dia-atual':''}">${esc(d)}${hoje===diaAtual(d)?'<small>Hoje</small>':''}</th>`).join('')}</tr></thead><tbody>${c.treinos.grupos.map(g=>`<tr><th scope="row">${esc(g.escalao)}${g.detalhe?`<small>${esc(g.detalhe)}</small>`:''}</th>${g.horarios.map((h,i)=>`<td class="${hoje===diaAtual(c.treinos.dias[i])?'dia-atual':''}">${h?esc(h):'<span aria-label="Sem treino indicado">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="condicoes-campanha">${esc(c.treinos.nota)}</p></div><div class="painel-destaque ${c.treinos.imagem?'com-imagem':''}"><small>Horários do clube</small>${c.treinos.imagem?imagem(c.treinos):`<h2>${esc(c.treinos.chamadaLateral??'Horários de formação')}</h2><p>${esc(c.treinos.textoLateral??'Treinos no campo de jogos do clube.')}</p>`}${ligacaoComQr(c.treinos.link,c.treinos.linkRotulo||'Consultar manual · 2026/2027')}</div>`});
  }
  if(c.loja)adicionar('loja',c.loja,{classe:'clube-loja',duracao:18,
    html:`<div class="cartao-servico"><h2>${esc(c.loja.chamada??'Veste as cores do Belas!')}</h2>${listaPrecos(c.loja.itens)}</div><div class="painel-loja ${!c.loja.imagem?'sem-imagem':''}">${imagem(c.loja,'imagem-loja')}<div class="convite-loja"><h2>${esc(c.loja.chamadaLink??'Compra online')}</h2>${ligacaoComQr(c.loja.link,c.loja.linkRotulo||'Loja oficial · UIN Sports')}</div></div>`});
  return out;
}
function construirSlides() {
  const desporto = dados.escaloes.length ? slidesJogos() : [];
  const seniores=dados.escaloes.find(e=>e.nome==='Seniores');
  const casa=seniores && jogosBelas(seniores,true).find(j=>eBelas(j.casa));
  if (casa) desporto.push({id:'casa',grupo:'Agenda',titulo:'Próximo jogo em casa',subtitulo:'Seniores',classe:'proximo-casa',duracao:15,
    html:`<div class="emblema-destaque"><img src="img/logo.png" alt="CD Belas"></div><div class="painel-destaque"><small>Vamos apoiar o Belas</small><h2>${esc(casa.casa)} <span>vs</span> ${esc(casa.fora)}</h2><p class="data-destaque">${esc(casa.data)} · ${esc(casa.hora || 'Horário por confirmar')}</p><p>${esc(competicaoCurta(seniores))}</p></div>`});
  if(dados.escaloes.length) desporto.push(...slidesJogos(true));
  const clube=slidesClube();let proximoClube=0;
  dados.escaloes.forEach((e,i)=>{
    if(e.classificacaoVisivel===false)return;
    desporto.push({id:`classificacao-${i}`,grupo:'Classificações',titulo:`Classificação · ${nomeEscalao(e)}`,subtitulo:competicaoCurta(e),classe:'classificacao',duracao:e.classificacaoSegundos||12,escalao:e,html:classificacao(e)});
    if((i+1)%3===0 && clube[proximoClube])desporto.push(clube[proximoClube++]);
  });
  desporto.push(...clube.slice(proximoClube));
  const configuradas=planoCarrossel.paginas||[],porId=new Map(configuradas.map((p,i)=>[p.id,{...p,ordem:i}]));
  const ordenadas=desporto.filter(s=>porId.get(s.id)?.visivel!==false).map(s=>({...s,duracao:porId.get(s.id)?.duracao||s.duracao}));
  ordenadas.sort((a,b)=>(porId.get(a.id)?.ordem??999)-(porId.get(b.id)?.ordem??999));
  const resultado=[];let slot=0;
  const inserir=()=>{
    if (!dados.patrocinadores.length||planoCarrossel.patrocinadoresAtivos===false) return;
    const f=dados.patrocinadores[(patrocinadorOffset+slot)%dados.patrocinadores.length];
    resultado.push(destaquePatrocinador(f,slot++));
  };
  ordenadas.forEach((s,i)=>{resultado.push(s);if((i+1)%(planoCarrossel.intervaloPatrocinadores||3)===0 || i===ordenadas.length-1)inserir();});
  if (!ordenadas.length) inserir();
  return resultado;
}
function faixaPatrocinadores() {
  const lista=planoCarrossel.faixaPatrocinadores===false?[]:dados.patrocinadores;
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
  if(!falhaRede&&escalao?.classificacaoFontePendente)$('estado-dados').textContent='Fonte alterada · a aguardar dados da nova competição';
  else if(!falhaRede&&escalao?.classificacaoCorrigida){
    const editada=new Date(escalao.classificacaoEditadaEm).toLocaleString('pt-PT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
    $('estado-dados').textContent=`Correções manuais · ${editada} · fonte recolhida ${quando}${atrasados?' · fonte atrasada':''}`;
  }
  $('estado-dados').classList.toggle('atrasado',falhaRede || atrasados>0 || !!escalao?.classificacaoFontePendente);
  $('estado-dados').title=dados.escaloes.map(e=>`${nomeEscalao(e)}: ${e.atualizadoEm||'sem data'}`).join('\n');
}
function notificar() { document.dispatchEvent(new CustomEvent('carrossel:alterado')); }
function mostrar() {
  const s=slides[atual];
  if(!s){$('slide').className='estado-vazio';$('slide').innerHTML='<div class="vazio">Nenhum ecrã ativo. Ativa páginas na área de gestão.</div>';$('titulo').textContent='Belas TV';$('competicao').textContent='';$('indicadores').textContent='';clearTimeout(timer);faixaPatrocinadores();notificar();return;}
  $('titulo').textContent=s.titulo;
  $('competicao').textContent=s.subtitulo || '';
  const grupo=slides.filter(x=>x.grupo===s.grupo);
  $('indicadores').textContent=s.id==='agenda-0'?'Agenda completa':`${s.grupo} · ${grupo.indexOf(s)+1}/${grupo.length}`;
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
async function carregarConteudosClube() {
  const ficheiros=await Promise.allSettled(['patrocinadores.json','conteudos.json','qrcodes.json','carrossel.json'].map(async nome=>{
    const res=await fetchComTimeout(nome,5000,{cache:'no-store'});if(!res.ok)throw new Error(nome);return res.json();
  }));
  if(ficheiros[0].status==='fulfilled')metadadosPatrocinadores=ficheiros[0].value;
  if(ficheiros[1].status==='fulfilled')conteudosClube=ficheiros[1].value;
  if(ficheiros[2].status==='fulfilled')qrcodes=ficheiros[2].value;
  if(ficheiros[3].status==='fulfilled')planoCarrossel=ficheiros[3].value;
  dados.patrocinadores=patrocinadoresVisiveis();
}
const emPrevisualizacao=new URLSearchParams(location.search).has('previsualizar');
let previewPendente=null;
function aplicarPreview(payload) {
  if(!carregado){previewPendente=payload;return;}
  definirPausa(true);if(payload.conteudos)conteudosClube=payload.conteudos;if(payload.qrcodes)qrcodes={...qrcodes,...payload.qrcodes};if(payload.dados)dados={...dados,...payload.dados};
  if(payload.patrocinadores){metadadosPatrocinadores=payload.patrocinadores;dados.patrocinadores=patrocinadoresVisiveis();}
  if(payload.carrossel)planoCarrossel=payload.carrossel;
  slides=construirSlides();if(payload.patrocinador)slides.unshift(destaquePatrocinador(payload.patrocinador,'preview'));atual=Math.max(0,slides.findIndex(s=>payload.nomeEscalao?s.escalao?.nome===payload.nomeEscalao:s.id===`clube-${payload.secao}`));mostrar();
}
window.addEventListener('message',e=>{
  if(emPrevisualizacao&&e.origin===location.origin&&e.source===window.parent&&e.data?.tipo==='belas-previsualizar')aplicarPreview(e.data);
});
async function atualizarConteudosLocais() {
  if(emPrevisualizacao)return;
  const id=slides[atual]?.id;
  await Promise.all([carregarConteudosClube(),(async()=>{try{const r=await fetchComTimeout('dados.json',15000,{cache:'no-store'});if(!r.ok)throw new Error();const d=await r.json();if(Array.isArray(d.escaloes)){dados={...dados,...d};listaPatrocinadoresBase=d.patrocinadores||listaPatrocinadoresBase;falhaRede=false;}}catch{falhaRede=true;}})()]);
  dados.patrocinadores=patrocinadoresVisiveis();
  slides=construirSlides();
  atual=Math.max(0,slides.findIndex(s=>s.id===id));mostrar();agendar();
}
if(!emPrevisualizacao) {
  if('BroadcastChannel'in window){const canal=new BroadcastChannel('belas-tv-conteudos');canal.onmessage=()=>atualizarConteudosLocais();}
  window.addEventListener('storage',e=>{if(e.key==='belas-tv-conteudos-atualizados'&& !('BroadcastChannel'in window))atualizarConteudosLocais();});
}
async function carregar() {
  clearTimeout(repeticao);
  await carregarConteudosClube();
  try {
    const res=await fetchComTimeout('dados.json',15000,{cache:'no-store'});
    if(!res.ok)throw new Error('Dados indisponíveis');
    const novos=await res.json();
    if(!Array.isArray(novos.escaloes)||!Array.isArray(novos.patrocinadores)||(!novos.escaloes.length&&!novos.patrocinadores.length))throw new Error('Dados inválidos');
    dados={...dados,...novos};listaPatrocinadoresBase=novos.patrocinadores;dados.patrocinadores=patrocinadoresVisiveis();falhaRede=false;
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
    }else if(dados.escaloes.length||Object.keys(conteudosClube).length){carregado=true;mostrar();}else semDados();
  }else{
    // O ecrã pausado permanece estável; a atualização entra na próxima navegação.
    const id=slides[atual]?.id;slides=construirSlides();
    atual=Math.max(0,slides.findIndex(s=>s.id===id));notificar();
  }
  atualizarEstadoDados();
  if(previewPendente){const p=previewPendente;previewPendente=null;aplicarPreview(p);}
  if(!emPrevisualizacao)repeticao=setTimeout(carregar,falhaRede||!dados.escaloes.length?30000:5*60000);
}
const ajustarMovimento=e=>{if(e.matches)definirPausa(true);};
if(movimentoReduzido.addEventListener)movimentoReduzido.addEventListener('change',ajustarMovimento);
else movimentoReduzido.addListener(ajustarMovimento);
if(emPrevisualizacao)pausado=true;
document.body.classList.toggle('pausado',pausado);
carregar();
