// Servido apenas pelo servidor local em modo de desenvolvimento.
const controlos = document.createElement('nav');
controlos.setAttribute('aria-label', 'Controlos do carrossel em desenvolvimento');
controlos.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:1000;display:flex;align-items:center;gap:8px;padding:10px;background:#111;border:1px solid #c9a227;border-radius:8px;color:white;font:14px Arial;cursor:auto';
const etiqueta = document.createElement('span');
etiqueta.textContent = 'Desenvolvimento';
controlos.append(etiqueta);
document.documentElement.style.cursor = 'auto';
document.body.style.cursor = 'auto';

function botao(texto, acao) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texto;
  b.style.cssText = 'padding:8px 12px;border:0;border-radius:4px;background:#c9a227;color:#000;font-weight:bold;cursor:pointer';
  b.addEventListener('click', acao);
  controlos.append(b);
  return b;
}
function mover(passo) {
  clearTimeout(timer);
  idx += passo - 1;
  proximo();
}
botao('← Anterior', () => mover(-1));
const pausa = botao('Pausar', () => {
  pausado = !pausado;
  pausa.textContent = pausado ? 'Retomar' : 'Pausar';
  pausa.setAttribute('aria-pressed', String(pausado));
  clearTimeout(timer);
  if (!pausado) mover(0);
});
pausa.setAttribute('aria-pressed', 'false');
botao('Seguinte →', () => mover(1));
document.body.append(controlos);
