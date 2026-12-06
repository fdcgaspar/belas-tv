// Controlos visíveis para testar o carrossel, numa área própria.
const controlos=document.createElement('nav');
controlos.className='controlos';controlos.setAttribute('aria-label','Controlos do carrossel');
controlos.innerHTML='<label for="selecionar-ecra">Ir para</label><select id="selecionar-ecra" aria-label="Selecionar ecrã"><option>A carregar…</option></select><button id="anterior" type="button" aria-keyshortcuts="ArrowLeft">← Anterior</button><button id="pausa" type="button" aria-keyshortcuts="Space">Pausar</button><button id="seguinte" type="button" aria-keyshortcuts="ArrowRight">Seguinte →</button>';
document.body.append(controlos);
$('anterior').addEventListener('click',()=>mover(-1));
$('seguinte').addEventListener('click',()=>mover(1));
$('pausa').addEventListener('click',()=>definirPausa(!pausado));
$('selecionar-ecra').addEventListener('change',e=>selecionarSlide(e.target.value));
function atualizarControlos(){
  const select=$('selecionar-ecra'), assinatura=slides.map(s=>`${s.id}:${s.titulo}`).join('|');
  if(select.dataset.assinatura!==assinatura){
    select.dataset.assinatura=assinatura;select.innerHTML='';
    for(const grupo of [...new Set(slides.map(s=>s.grupo))]){
      const opcoes=document.createElement('optgroup');opcoes.label=grupo;
      slides.filter(s=>s.grupo===grupo).forEach(s=>{
        const o=document.createElement('option');o.value=s.id;o.textContent=s.grupo==='Classificações'?s.titulo.replace('Classificação · ',''):s.titulo+(s.subtitulo?.startsWith('Página')?` · ${s.subtitulo}`:'');opcoes.append(o);
      });select.append(opcoes);
    }
  }
  select.value=slides[atual]?.id || '';
  controlos.querySelectorAll('button,select').forEach(el=>{el.disabled=!slides.length;});
  $('pausa').textContent=pausado?'Retomar':'Pausar';$('pausa').setAttribute('aria-pressed',String(pausado));
}
document.addEventListener('carrossel:alterado',atualizarControlos);
document.addEventListener('keydown',e=>{
  if(e.target.closest('button,input,select,textarea,[contenteditable="true"]')||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='ArrowLeft'){e.preventDefault();mover(-1);}
  if(e.key==='ArrowRight'){e.preventDefault();mover(1);}
  if(e.code==='Space'){e.preventDefault();definirPausa(!pausado);}
});
atualizarControlos();
