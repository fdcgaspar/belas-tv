let dadosClassificacoes=null,ajustesClassificacoes=null,originalClassificacoes='',versaoClassificacoes='',escalaoSelecionado='';
function classificacoesAlteradas(){return ajustesClassificacoes&&JSON.stringify(ajustesClassificacoes)!==originalClassificacoes;}
function receberClassificacoes(res,preservar=false){
 dadosClassificacoes=res;
 if(!preservar){ajustesClassificacoes={escaloes:Object.fromEntries(res.escaloes.map(e=>[e.nome,structuredClone(e.ajuste)]))};originalClassificacoes=JSON.stringify(ajustesClassificacoes);versaoClassificacoes=res.versao;}
 if(!res.escaloes.some(e=>e.nome===escalaoSelecionado))escalaoSelecionado=res.escaloes[0]?.nome||'';
}
function dataClass(valor){if(!valor)return 'Ainda sem recolha';const d=new Date(valor);return Number.isNaN(d.getTime())?'Data desconhecida':d.toLocaleString('pt-PT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}
function linhasClass(e){
 const a=ajustesClassificacoes.escaloes[e.nome],rows=e.classificacaoFonte.map(c=>({...c,...a.correcoes[c.equipa],chaveFonte:c.equipa}));
 for(const [chave,p]of Object.entries(a.correcoes))if(Object.hasOwn(p,'pos')){const i=rows.findIndex(c=>c.chaveFonte===chave);if(i>=0){const[r]=rows.splice(i,1);rows.splice(Math.min(p.pos-1,rows.length),0,r);}}
 return Object.values(a.correcoes).some(p=>Object.hasOwn(p,'pos'))?rows.map((r,i)=>({...r,pos:i+1})):rows;
}
function renderClassificacoes(){
 const lista=dadosClassificacoes.escaloes,selecionado=lista.find(e=>e.nome===escalaoSelecionado),ajuste=ajustesClassificacoes.escaloes[escalaoSelecionado];
 const campo=(label,key,value,tipo='text',extra='')=>`<label class="campo">${esc(label)}<input data-class-config="${key}" type="${tipo}" value="${esc(value)}" ${extra}></label>`;
 const cards=`<section class="cartao editor-largo"><h2>Todos os escalões</h2><p class="explicacao">O zerozero mantém os dados de base. Só os campos corrigidos ficam fixos; os restantes continuam a atualizar.</p><div class="resumo-class"><span><b>${lista.length}</b> escalões</span><span><b>${lista.filter(e=>Object.keys(ajustesClassificacoes.escaloes[e.nome].correcoes).length).length}</b> com correções</span><span><b>${lista.filter(e=>!ajustesClassificacoes.escaloes[e.nome].visivel).length}</b> ocultos</span></div><div class="escaloes-class">${lista.map(e=>{
  const a=ajustesClassificacoes.escaloes[e.nome],b=linhasClass(e).find(c=>/belas/i.test(c.equipa)),n=Object.keys(a.correcoes).length;
  return `<button type="button" data-class-escolher="${esc(e.nome)}" class="escalao-class ${e.nome===escalaoSelecionado?'selecionado':''}" ${e.nome===escalaoSelecionado?'aria-pressed="true"':'aria-pressed="false"'}><strong>${esc(e.nome.replaceAll(' · ',' '))}</strong><span>${b?`${esc(b.pos)}º lugar · ${esc(b.pts)} pontos`:'Classificação indisponível'}</span><small>${!a.visivel?'Oculta':n?`${n} ${n===1?'equipa corrigida':'equipas corrigidas'}`:'Zerozero automático'}</small></button>`;
 }).join('')}</div></section>`;
 if(!selecionado){$('editor').innerHTML=cards;return estado();}
 const config=`<section class="cartao editor-largo"><div class="class-titulo"><div><h2>${esc(escalaoSelecionado.replaceAll(' · ',' '))}</h2><p class="explicacao">${esc(selecionado.competicao||'Competição ainda indisponível')} · Recolha: ${esc(dataClass(selecionado.atualizadoEm))}</p></div><button type="button" class="secundario" data-class-recolher ${classificacoesAlteradas()?'disabled':''}>Recolher do zerozero</button></div><div class="class-config"><label class="linha-visibilidade"><input data-class-config="visivel" type="checkbox" ${ajuste.visivel?'checked':''}><span>Mostrar esta classificação na TV</span></label>${campo('Tempo no ecrã (segundos)','duracao',ajuste.duracao,'number','min="8" max="90" step="1" required')}<div class="class-fonte">${campo('Página da competição no zerozero','edicao',ajuste.edicao,'url','maxlength="500" required')}<small>Ao mudar de competição, repõe primeiro as correções existentes e guarda. Depois recolhe os dados da nova fonte.</small></div></div>${selecionado.classificacaoFontePendente?'<p class="aviso-class">A fonte mudou. Recolhe os dados da nova competição antes de fazer correções.</p>':''}${selecionado.classificacaoSemCorrespondencia?.length?`<p class="aviso-class">Existem correções para equipas que já não aparecem na fonte: ${esc(selecionado.classificacaoSemCorrespondencia.join(', '))}. Podes repor todas as correções deste escalão.</p>`:''}<p class="nota-class" id="nota-recolha" ${classificacoesAlteradas()?'':'hidden'}>Guarda ou descarta as alterações das classificações antes de recolher novos dados.</p></section>`;
 const labels={pos:'Posição',equipa:'Equipa',pts:'Pontos',v:'Vitórias',e:'Empates',d:'Derrotas',gm:'Golos marcados',gs:'Golos sofridos'};
 const rows=linhasClass(selecionado);
 const tabela=`<section class="cartao editor-largo"><div class="class-titulo"><div><h2>Editar classificação</h2><p class="explicacao">Os campos amarelos têm correções. Jogos e diferença de golos são calculados quando corriges os resultados ou golos. Os pontos podem incluir penalizações.</p></div><button type="button" class="secundario" data-class-repor-tudo ${Object.keys(ajuste.correcoes).length?'':'disabled'}>Repor todas as correções</button></div>${rows.length?`<div class="scroll-tabela"><table class="editar-class"><caption class="sr-only">Classificação de ${esc(escalaoSelecionado)}</caption><thead><tr>${['#','Equipa','PTS','J','V','E','D','GM','GS','DG',''].map(c=>`<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r,i)=>{
 const raw=selecionado.classificacaoFonte.find(x=>x.equipa===r.chaveFonte),p=ajuste.correcoes[r.chaveFonte]||{};
 const input=k=>`<input data-class-equipa="${esc(r.chaveFonte)}" data-class-campo="${k}" type="${k==='equipa'?'text':'number'}" class="${Object.hasOwn(p,k)?'corrigido':''}" value="${esc(r[k])}" aria-label="${labels[k]} · ${esc(r.chaveFonte)}" ${selecionado.classificacaoFontePendente?'disabled':''} ${k==='equipa'?'maxlength="120"':`step="1" min="${k==='pts'?-999:k==='pos'?1:0}" max="${k==='pos'?rows.length:99999}"`} required>`;
 const j=['v','e','d'].some(k=>Object.hasOwn(p,k))?Number(r.v)+Number(r.e)+Number(r.d):r.j,dg=['gm','gs'].some(k=>Object.hasOwn(p,k))?Number(r.gm)-Number(r.gs):r.dg;
 return `<tr data-class-linha="${esc(r.chaveFonte)}" class="${/belas/i.test(raw.equipa)?'linha-belas':''}"><td>${input('pos')}</td><th scope="row">${input('equipa')}</th><td>${input('pts')}</td><td data-calculo="j">${esc(j)}</td>${['v','e','d','gm','gs'].map(k=>`<td>${input(k)}</td>`).join('')}<td data-calculo="dg">${esc(dg)}</td><td><button type="button" class="repor-equipa" data-class-repor="${esc(r.chaveFonte)}" aria-label="Repor ${esc(r.chaveFonte)}" ${Object.keys(p).length?'':'disabled'}>Repor</button></td></tr>`;
 }).join('')}</tbody></table></div><p class="nota-class">Os pontos não mudam a ordem automaticamente: corrige também a posição, se necessário. Para voltar aos valores do zerozero, usa “Repor”.</p>`:'<p class="a-carregar">Ainda não há equipas nesta fonte. Confirma o link e recolhe a classificação do zerozero.</p>'}</section>`;
 $('editor').innerHTML=cards+config+tabela;estado();
}
function iniciarClassificacoes(){
 $('editor').addEventListener('input',e=>{
  const el=e.target;if(!el.dataset.classCampo&&!el.dataset.classConfig)return;
  const a=ajustesClassificacoes.escaloes[escalaoSelecionado];
  if(el.dataset.classConfig){const k=el.dataset.classConfig;a[k]=el.type==='checkbox'?el.checked:el.type==='number'?(el.value===''?null:Number(el.value)):el.value;}
  else {
   const k=el.dataset.classCampo,chave=el.dataset.classEquipa,valor=el.type==='number'?(el.value===''?null:Number(el.value)):el.value;
   const fonte=dadosClassificacoes.escaloes.find(e=>e.nome===escalaoSelecionado).classificacaoFonte.find(r=>r.equipa===chave);
   const p={...a.correcoes[chave]};if(valor===fonte[k])delete p[k];else p[k]=valor;
   if(Object.keys(p).length)a.correcoes[chave]=p;else delete a.correcoes[chave];
   el.classList.toggle('corrigido',Object.hasOwn(p,k));
   const tr=el.closest('tr'),linha={...fonte,...p};
   tr.querySelector('[data-calculo="j"]').textContent=['v','e','d'].every(k=>Number.isInteger(linha[k]))?linha.v+linha.e+linha.d:'—';
   tr.querySelector('[data-calculo="dg"]').textContent=Number.isInteger(linha.gm)&&Number.isInteger(linha.gs)?linha.gm-linha.gs:'—';
   tr.querySelector('[data-class-repor]').disabled=!Object.keys(p).length;
  }
  $('editor').querySelector('[data-class-repor-tudo]').disabled=!Object.keys(a.correcoes).length;
  $('editor').querySelector('[data-class-recolher]').disabled=classificacoesAlteradas();
  $('nota-recolha').hidden=!classificacoesAlteradas();
  const card=[...$('editor').querySelectorAll('[data-class-escolher]')].find(b=>b.dataset.classEscolher===escalaoSelecionado);
  const atual=dadosClassificacoes.escaloes.find(e=>e.nome===escalaoSelecionado),belas=linhasClass(atual).find(c=>/belas/i.test(c.equipa));
  if(card){card.querySelector('span').textContent=belas?`${belas.pos}º lugar · ${belas.pts??'—'} pontos`:'Classificação indisponível';card.querySelector('small').textContent=!a.visivel?'Oculta':Object.keys(a.correcoes).length?'Com correções':'Zerozero automático';}
  mensagem('');estado();
 });
 $('editor').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b||ocupado)return;
  if(b.dataset.classEscolher){escalaoSelecionado=b.dataset.classEscolher;renderClassificacoes();}
  if(b.hasAttribute('data-class-repor-tudo')){if(confirm('Repor todas as correções deste escalão nos valores do zerozero?')){ajustesClassificacoes.escaloes[escalaoSelecionado].correcoes={};renderClassificacoes();}}
  if(b.dataset.classRepor){delete ajustesClassificacoes.escaloes[escalaoSelecionado].correcoes[b.dataset.classRepor];renderClassificacoes();}
  if(b.hasAttribute('data-class-recolher')){
   ocupado=true;estado();b.disabled=true;b.textContent='A recolher…';
   try{const r=await api('classificacoes/atualizar',{method:'POST',body:JSON.stringify({nome:escalaoSelecionado})});receberClassificacoes(r);renderClassificacoes();mensagem('Dados do zerozero atualizados. As tuas correções foram mantidas.');notificarEcras();}
   catch(err){mensagem(err.message,true);b.disabled=false;b.textContent='Recolher do zerozero';}finally{ocupado=false;estado();}
  }
 });
}
async function guardarClassificacoes(){
 const r=await api('classificacoes',{method:'PUT',body:JSON.stringify({versao:versaoClassificacoes,ajustes:ajustesClassificacoes})});
 receberClassificacoes(r);renderClassificacoes();notificarEcras();
 mensagem('Classificações guardadas neste Mac. O ecrã local foi atualizado. A publicação online está pendente.');
}
async function preverClassificacao(){
 const r=await api('classificacoes/previsualizar',{method:'POST',body:JSON.stringify({ajustes:ajustesClassificacoes})});
 r.dados.escaloes.forEach(e=>{if(e.nome===escalaoSelecionado)e.classificacaoVisivel=true;});
 previewPayload={tipo:'belas-previsualizar',dados:r.dados,nomeEscalao:escalaoSelecionado};
 $('modal-preview').querySelector('.modal-cabecalho span').textContent='Pré-visualização das correções por guardar.';
}
