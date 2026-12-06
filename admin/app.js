const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paginas={bar:{nome:'Bar do clube',descricao:'Atualiza o menu, os preços e a imagem do bar.',icone:'<path d="M5 3v7m4-7v7M3 7h8m-4 3v11M17 3v18m0-18c6 4 5 10 0 10"/>',duracao:15},loja:{nome:'Loja oficial',descricao:'Gere os produtos, preços e imagens da loja.',icone:'<path d="M4 7h16l1 14H3L4 7ZM8 7V5a4 4 0 0 1 8 0v2"/>',duracao:18},treinos:{nome:'Horários de treino',descricao:'Organiza os escalões e os horários ao longo da semana.',icone:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-14 4h3m4 0h3"/>',duracao:20},inscricoes:{nome:'Inscrições',descricao:'Edita a campanha, os escalões e os contactos de inscrição.',icone:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3m3-15v8m-4-4h8"/>',duracao:18}};
paginas.classificacoes={nome:'Classificações',descricao:'Consulta e corrige as tabelas de todos os escalões.',icone:'<path d="M4 21V10h4v11m2 0V4h4v17m2 0V7h4v14"/>'};
paginas.geral={nome:'Geral',descricao:'Controla os ecrãs, a ordem e o ritmo do carrossel.',icone:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>'};
paginas.patrocinadores={nome:'Patrocinadores',descricao:'Gere os apoios, logótipos e ligações do clube.',icone:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>'};
const dias=['2.ª feira','3.ª feira','4.ª feira','5.ª feira','6.ª feira','Sábado','Domingo'];
let conteudos,original,versao,token,secao='geral',ocupado=false,biblioteca=[],previewPayload;
function defaults(c){
 for(const [key,p] of Object.entries(paginas)){
  const s=c[key];if(!s)continue;s.visivel=s.visivel!==false;s.duracao=s.duracao||p.duracao;s.modoImagem=s.modoImagem||'apoio';s.imagem=s.imagem||'';s.imagemAlt=s.imagemAlt||'';
 }
 return c;
}
function conteudosAlterados(){return conteudos&&JSON.stringify(conteudos)!==original;}
function alterado(){return conteudosAlterados()||classificacoesAlteradas()||extraAlterado('carrossel')||extraAlterado('patrocinadores');}
function estado(){
 const dirty=extraAtivo()?extraAlterado(extraAtivo()):secao==='classificacoes'?classificacoesAlteradas():conteudosAlterados();$('guardar').disabled=ocupado||!dirty;$('descartar').disabled=ocupado||!dirty;$('prever').disabled=ocupado||!conteudos;
 $('estado').textContent=ocupado?'A processar…':dirty?'Alterações por guardar':alterado()?'Existem alterações por guardar noutra secção':'Sem alterações por guardar';$('estado').classList.toggle('alterado',dirty);
}
function mensagem(texto,erro=false){$('mensagem').textContent=texto;$('mensagem').classList.toggle('erro',erro);}
async function api(url,opcoes={}){
 const res=await fetch('/gestao/api/'+url,{...opcoes,headers:{'Content-Type':'application/json','X-Gestao-Token':token||'',...opcoes.headers}});
 const body=await res.json();if(!res.ok)throw Object.assign(new Error(body.erro||'Não foi possível concluir a operação.'),{status:res.status});return body;
}
async function carregar(){
 ocupado=true;estado();
 try{const [r,imgs,classes,pat,plano]=await Promise.all([api('conteudos'),api('imagens'),api('classificacoes'),api('patrocinadores'),api('carrossel')]);receberClassificacoes(classes);pat.valor=Object.fromEntries(Object.entries(pat.valor).sort((a,b)=>(a[1].ordem??0)-(b[1].ordem??0)).map(([id,p])=>[id,{...p,visivel:p.visivel!==false,duracao:p.duracao||8}]));receberExtra('patrocinadores',pat);receberExtra('carrossel',plano);token=r.token;versao=r.versao;conteudos=defaults(r.conteudos);original=JSON.stringify(conteudos);biblioteca=imgs.imagens;render();mensagem('');}
 catch(e){mensagem(e.message,true);}finally{ocupado=false;estado();}
}
function campo(nome,key,{tipo='text',valor,max=180,obrigatorio=false,ajuda='',classe=''}={}){
 const v=valor??conteudos[secao][key]??'';
 const attrs=`data-campo="${key}" ${obrigatorio?'required':''} ${tipo==='number'?(key==='duracao'?'min="8" max="90" step="1"':'min="0" step="0.01"'):`maxlength="${max}"`} `;
 return `<label class="campo ${classe}">${esc(nome)}${tipo==='textarea'?`<textarea ${attrs}>${esc(v)}</textarea>`:`<input type="${tipo}" ${attrs} value="${esc(v)}">`}${ajuda?`<small>${esc(ajuda)}</small>`:''}</label>`;
}
function cartao(titulo,descricao,html,classe=''){return `<section class="cartao ${classe}"><h2>${esc(titulo)}</h2>${descricao?`<p class="explicacao">${esc(descricao)}</p>`:''}${html}</section>`;}
function botoesLinha(i,tipo,total){return `<div class="acoes-linha"><button type="button" data-lista="${tipo}" data-acao="subir" data-index="${i}" aria-label="Subir linha ${i+1}" ${i===0?'disabled':''}>↑</button><button type="button" data-lista="${tipo}" data-acao="descer" data-index="${i}" aria-label="Descer linha ${i+1}" ${i===total-1?'disabled':''}>↓</button><button type="button" class="remover" data-lista="${tipo}" data-acao="remover" data-index="${i}" aria-label="Remover linha ${i+1}" ${total===1?'disabled':''}>×</button></div>`;}
function produtos(){const itens=conteudos[secao].itens;return cartao(secao==='bar'?'Menu e preços':'Produtos e preços','A ordem desta lista é a ordem apresentada na TV. Até oito produtos.',itens.map((p,i)=>`<div class="linha-produto"><div class="linha-cabecalho"><span>PRODUTO ${i+1}</span>${botoesLinha(i,'itens',itens.length)}</div><div class="produto-campos">${campo('Nome do produto',`itens.${i}.nome`,{valor:p.nome,max:80,obrigatorio:true})}${campo('Preço (€)',`itens.${i}.preco`,{tipo:'number',valor:p.preco,obrigatorio:true})}${campo('Detalhe (opcional)',`itens.${i}.detalhe`,{valor:p.detalhe,max:100,classe:'detalhe'})}</div></div>`).join('')+`<button type="button" class="adicionar" data-adicionar="itens" ${itens.length>=8?'disabled':''}>+ Adicionar produto</button>`);}
function gruposInscricoes(){const grupos=conteudos.inscricoes.grupos;return cartao('Escalões da campanha','Adiciona os grupos e os anos de nascimento apresentados nas inscrições.',grupos.map((g,i)=>`<div class="linha-grupo"><div class="linha-cabecalho"><span>ESCALÃO ${i+1}</span>${botoesLinha(i,'grupos',grupos.length)}</div><div class="campos duplos">${campo('Escalão',`grupos.${i}.escalao`,{valor:g.escalao,max:60,obrigatorio:true})}${campo('Ano de nascimento',`grupos.${i}.nascimento`,{valor:g.nascimento,max:40,obrigatorio:true})}</div></div>`).join('')+`<button type="button" class="adicionar" data-adicionar="grupos" ${grupos.length>=8?'disabled':''}>+ Adicionar escalão</button>`);}
function horarios(){
 const c=conteudos.treinos;
 return cartao('Mapa semanal','Edita os horários de cada escalão. Deixa vazio nos dias sem treino; por exemplo, 18h30–19h30.',`<div class="treinos-barra"><div class="dias-semana" aria-label="Dias apresentados no mapa">${dias.map(d=>`<label class="${c.dias.includes(d)?'dia-escolhido':''}"><input type="checkbox" data-dia="${esc(d)}" ${c.dias.includes(d)?'checked':''}>${esc(d)}</label>`).join('')}</div><span class="treinos-resumo">${c.grupos.length} escalões · ${c.dias.length} dias</span></div><div class="scroll-tabela mapa-editor"><table class="editar-horarios"><caption class="sr-only">Mapa semanal de treinos por escalão</caption><thead><tr><th scope="col">Escalão e detalhe</th>${c.dias.map(d=>`<th scope="col">${esc(d)}</th>`).join('')}<th scope="col">Organizar</th></tr></thead><tbody>${c.grupos.map((g,i)=>`<tr><td class="nome-escalao"><span class="sr-only">Escalão ${i+1}</span><input data-campo="grupos.${i}.escalao" aria-label="Escalão ${i+1}" value="${esc(g.escalao)}" required maxlength="60"><input data-campo="grupos.${i}.detalhe" aria-label="Detalhe do escalão ${i+1}" value="${esc(g.detalhe)}" placeholder="Detalhe opcional" maxlength="70"></td>${g.horarios.map((h,j)=>`<td class="hora-treino" data-dia-label="${esc(c.dias[j])}"><input data-campo="grupos.${i}.horarios.${j}" aria-label="${esc(g.escalao)} · ${esc(c.dias[j])}" value="${esc(h)}" placeholder="Sem treino" maxlength="30"></td>`).join('')}<td class="ordem-treino">${botoesLinha(i,'grupos',c.grupos.length)}</td></tr>`).join('')}</tbody></table></div><button type="button" class="adicionar" data-adicionar="grupos" ${c.grupos.length>=12?'disabled':''}>+ Adicionar escalão</button>`,'editor-largo treinos-mapa');
}
function imagem(){const c=conteudos[secao];return cartao('Imagem da página','Carrega uma fotografia ou cartaz, ou escolhe uma imagem da biblioteca.',`<div class="imagem-editor">${c.imagem?`<img src="/${esc(c.imagem)}" alt="${esc(c.imagemAlt||'Imagem selecionada')}">`:'<span>Sem imagem selecionada</span>'}</div><div class="acoes-imagem"><button type="button" class="secundario" id="carregar-imagem">Carregar imagem</button><button type="button" class="secundario" id="abrir-biblioteca">Biblioteca</button>${c.imagem?'<button type="button" class="texto-botao" id="remover-imagem">Remover</button>':''}</div><input id="ficheiro-imagem" type="file" accept="image/jpeg,image/png,image/webp" hidden><div class="campos"><label class="campo">Como mostrar<select data-campo="modoImagem"><option value="apoio" ${c.modoImagem==='apoio'?'selected':''}>Imagem de apoio ao conteúdo</option><option value="cartaz" ${c.modoImagem==='cartaz'?'selected':''}>Cartaz em destaque</option></select><small>O cartaz substitui a lista ou tabela neste ecrã.</small></label>${campo('Descrição da imagem','imagemAlt',{ajuda:'Uma descrição curta para identificar a imagem.'})}</div><p class="explicacao espaco">JPG, PNG ou WEBP, até 8 MB. A imagem é ajustada para o ecrã.</p>`);}
function textos(){
 const campos={bar:[['Frase de destaque','chamada','Sabores do nosso clube'],['Frase final','rodape','Venha desfrutar!']],loja:[['Frase de destaque','chamada','Veste as cores do Belas!'],['Chamada para a loja','chamadaLink','Compra online']],inscricoes:[['Chamada principal','chamada','Junta-te a nós!'],['Campanha','campanha',''],['Condições da campanha','condicoes','', 'textarea'],['Título lateral','chamadaLateral','Formar hoje as estrelas de amanhã'],['Texto lateral','textoLateral','Inscrições na secretaria'],['Telefone','contacto','']],treinos:[['Nota dos horários','nota','', 'textarea'],['Título lateral','chamadaLateral','Horários de formação'],['Texto lateral','textoLateral','Treinos no campo de jogos do clube.']]};
 return cartao('Textos da página','Mensagens que aparecem no ecrã.',`<div class="campos">${campos[secao].map(([label,key,fallback,tipo])=>campo(label,key,{valor:conteudos[secao][key]??fallback,tipo:tipo||'text',max:['nota','condicoes'].includes(key)?350:180})).join('')}</div>`);
}
function render(){
 const c=conteudos[secao],p=paginas[secao];$('nome-pagina').textContent=p.nome;$('descricao-pagina').textContent=p.descricao;
 $('paginas').innerHTML=['geral','bar','loja','treinos','inscricoes','classificacoes','patrocinadores'].map(k=>[k,paginas[k]]).map(([k,v])=>`<button type="button" data-pagina="${k}" ${k===secao?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${v.icone}</svg>${v.nome}</button>`).join('');
 if(secao==='geral'){renderGeral();return;}
 if(secao==='patrocinadores'){renderPatrocinadores();return;}
 if(secao==='classificacoes'){renderClassificacoes();return;}
 const gerais=cartao('Apresentação','Título, visibilidade e tempo de apresentação.',`<label class="linha-visibilidade"><input type="checkbox" data-campo="visivel" ${c.visivel?'checked':''}><span>Mostrar esta página no carrossel<small>Podes ocultá-la sem perder os conteúdos.</small></span></label><div class="campos">${campo('Título da página','titulo',{max:90,obrigatorio:true})}${campo('Subtítulo','subtitulo',{max:140})}${campo('Tempo no ecrã (segundos)','duracao',{tipo:'number',obrigatorio:true})}</div>`);
 const ligacao=cartao('Ligação e QR code','O QR code é atualizado automaticamente quando guardas.',`<div class="campos">${campo('Link de destino (opcional)','link',{tipo:'url',max:500,ajuda:'Endereço completo, começado por https://.'})}${campo('Texto da ligação','linkRotulo',{valor:c.linkRotulo??{bar:'Informações do bar',loja:'Loja oficial · UIN Sports',treinos:'Consultar manual · 2026/2027',inscricoes:'Informações e contactos'}[secao]})}</div>`);
 if(secao==='treinos'){$('editor').innerHTML=`${horarios()}<div class="coluna">${gerais}${textos()}</div><div class="coluna">${imagem()}${ligacao}</div>`;estado();return;}
 $('editor').innerHTML=`<div class="coluna">${gerais}${textos()}${secao==='bar'||secao==='loja'?produtos():secao==='inscricoes'?gruposInscricoes():''}</div><div class="coluna">${imagem()}${ligacao}</div>${secao==='treinos'?horarios():''}`;
 estado();
}
function mudarValor(el){
 const caminho=el.dataset.campo?.split('.');if(!caminho)return;
 let alvo=conteudos[secao];for(const k of caminho.slice(0,-1))alvo=alvo[k];
 const key=caminho[caminho.length-1];alvo[key]=el.type==='checkbox'?el.checked:el.type==='number'?(el.value.trim()===''?null:Number(el.value)):el.value;
 mensagem('');estado();
}
$('editor').addEventListener('input',e=>mudarValor(e.target));
$('editor').addEventListener('change',e=>{
 if(e.target.dataset.campo)mudarValor(e.target);
 if(e.target.dataset.dia){
  const antigo=[...conteudos.treinos.dias],novos=dias.filter(d=>d===e.target.dataset.dia?e.target.checked:antigo.includes(d));
  if(!novos.length){e.target.checked=true;return mensagem('Mantém pelo menos um dia no mapa.',true);}
  for(const g of conteudos.treinos.grupos){const h=g.horarios;g.horarios=novos.map(d=>antigo.includes(d)?h[antigo.indexOf(d)]:'');}conteudos.treinos.dias=novos;render();
 }
 if(e.target.id==='ficheiro-imagem'&&e.target.files[0])carregarImagem(e.target.files[0]);
});
$('paginas').addEventListener('click',e=>{const b=e.target.closest('[data-pagina]');if(!b||ocupado)return;secao=b.dataset.pagina;render();$('conteudo-central').scrollTop=0;});
$('editor').addEventListener('submit',e=>e.preventDefault());
$('editor').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||ocupado)return;
 if(b.dataset.lista){const lista=conteudos[secao][b.dataset.lista],i=Number(b.dataset.index);if(b.dataset.acao==='remover')lista.splice(i,1);else{const j=i+(b.dataset.acao==='subir'?-1:1);[lista[i],lista[j]]=[lista[j],lista[i]];}render();}
 if(b.dataset.adicionar){const lista=conteudos[secao][b.dataset.adicionar];lista.push(b.dataset.adicionar==='itens'?{nome:'',preco:0,detalhe:''}:secao==='treinos'?{escalao:'',detalhe:'',horarios:conteudos.treinos.dias.map(()=> '')}:{escalao:'',nascimento:''});render();}
 if(b.id==='carregar-imagem')$('ficheiro-imagem').click();
 if(b.id==='abrir-biblioteca')abrirBiblioteca();
 if(b.id==='remover-imagem'){conteudos[secao].imagem='';conteudos[secao].imagemAlt='';conteudos[secao].modoImagem='apoio';render();}
});
async function carregarImagem(file){
 if(file.size>8*1024*1024)return mensagem('Escolhe uma imagem até 8 MB.',true);
 ocupado=true;estado();
 try{
  const dados=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});
  const r=await api('imagens',{method:'POST',body:JSON.stringify({nome:file.name,dados})});
  if(secao==='patrocinadores'){gestaoExtra.patrocinadores[patrocinadorSelecionado].ficheiro=r.ficheiro;biblioteca.push({ficheiro:r.ficheiro,nome:file.name});render();mensagem('Imagem carregada. Guarda para a mostrar na TV.');return;}
  conteudos[secao].imagem=r.ficheiro;if(!conteudos[secao].imagemAlt)conteudos[secao].imagemAlt=file.name.replace(/\.[^.]+$/,'');biblioteca.push({ficheiro:r.ficheiro,nome:file.name});render();mensagem('Imagem carregada. Guarda as alterações para a mostrar no ecrã.');
 }catch(e){mensagem(e.message||'Não foi possível carregar a imagem.',true);}finally{ocupado=false;estado();}
}
function abrirBiblioteca(){
 $('imagens-biblioteca').innerHTML=biblioteca.map(i=>`<button type="button" data-imagem="${esc(i.ficheiro)}"><img src="/${esc(i.ficheiro)}" alt="${esc(i.nome)}"><span>${esc(i.nome)}</span></button>`).join('')||'<p>A biblioteca ainda não tem imagens.</p>';$('modal-biblioteca').showModal();
}
$('imagens-biblioteca').addEventListener('click',e=>{const b=e.target.closest('[data-imagem]');if(!b)return;if(secao==='patrocinadores')gestaoExtra.patrocinadores[patrocinadorSelecionado].ficheiro=b.dataset.imagem;else conteudos[secao].imagem=b.dataset.imagem;render();$('modal-biblioteca').close();});
$('fechar-biblioteca').onclick=()=>$('modal-biblioteca').close();
$('descartar').onclick=()=>{if(confirm('Descartar as alterações por guardar e carregar a versão mais recente?'))carregar();};
$('guardar').onclick=async()=>{
 if(!$('editor').reportValidity())return;
 ocupado=true;$('editor').inert=true;estado();
 try{
  if(extraAtivo()){await guardarExtra();return;}
  if(secao==='classificacoes'){await guardarClassificacoes();return;}
  const r=await api('conteudos',{method:'PUT',body:JSON.stringify({versao,conteudos})});
  versao=r.versao;conteudos=defaults(r.conteudos);original=JSON.stringify(conteudos);render();
  notificarEcras();
  mensagem('Guardado neste Mac. O ecrã local foi atualizado. A publicação online está pendente.');
 }catch(e){mensagem(e.message,true);}finally{ocupado=false;$('editor').inert=false;estado();}
};
function notificarEcras(){
  const aviso={tipo:'belas-conteudos-atualizados',quando:Date.now()};
  try{localStorage.setItem('belas-tv-conteudos-atualizados',JSON.stringify(aviso));}catch{}
  if('BroadcastChannel'in window){const canal=new BroadcastChannel('belas-tv-conteudos');canal.postMessage(aviso);canal.close();}
}
function enviarPreview(){if(previewPayload)$('preview').contentWindow.postMessage(previewPayload,location.origin);}
$('prever').onclick=async()=>{
 if(!$('editor').reportValidity())return;
 ocupado=true;estado();
 try{
  if(extraAtivo())await preverExtra();
  else if(secao==='classificacoes')await preverClassificacao();
  else{
  const copia=structuredClone(conteudos);copia[secao].visivel=true;
  const r=await api('previsualizar',{method:'POST',body:JSON.stringify({conteudos:copia})});
  previewPayload={tipo:'belas-previsualizar',conteudos:r.conteudos,qrcodes:r.qrcodes,secao};
  $('modal-preview').querySelector('.modal-cabecalho span').textContent=conteudos[secao].visivel?'As alterações ainda não foram guardadas.':'Esta página está oculta no carrossel. Pré-visualização apenas.';
  }
  $('modal-preview').showModal();ajustarPreview();
  if($('preview').getAttribute('src')==='about:blank')$('preview').src='/?previsualizar=1';else enviarPreview();
 }catch(e){mensagem(e.message,true);}finally{ocupado=false;estado();}
};
$('preview').addEventListener('load',enviarPreview);
function ajustarPreview(){$('preview').style.transform=`scale(${$('preview-area').clientWidth/1920})`;}
new ResizeObserver(ajustarPreview).observe($('preview-area'));
$('fechar-preview').onclick=()=>$('modal-preview').close();
window.addEventListener('beforeunload',e=>{if(alterado()){e.preventDefault();e.returnValue='';}});
iniciarClassificacoes();
iniciarExtra();
carregar();
