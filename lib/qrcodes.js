const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');
function recolherLinks(valor, links) {
  if (!valor || typeof valor !== 'object') return;
  for (const [chave, item] of Object.entries(valor)) {
    if (chave === 'link' && typeof item === 'string' && item.trim()) {
      const url = new URL(item);
      if (url.protocol !== 'https:') throw new Error('Os links devem começar por https://.');
      links.add(url.href);
    } else if (item && typeof item === 'object') recolherLinks(item, links);
  }
}
async function prepararQrcodes(valores) {
  const links = new Set(); valores.forEach(v => recolherLinks(v, links));
  const mapa = {}, imagens = [];
  for (const url of [...links].sort()) {
    const id = crypto.createHash('sha256').update(url).digest('hex').slice(0, 16);
    const ficheiro = `img/qrcodes/${id}.svg`;
    const svg = await QRCode.toString(url, {type:'svg',errorCorrectionLevel:'M',margin:4,color:{dark:'#000000',light:'#ffffff'}});
    mapa[url] = ficheiro; imagens.push({ficheiro,svg,url});
  }
  return {mapa, imagens};
}
function escreverAtomico(destino, conteudo) {
  fs.mkdirSync(path.dirname(destino), {recursive:true});
  const temp = destino + '.' + crypto.randomUUID() + '.tmp';
  try { fs.writeFileSync(temp, conteudo); fs.renameSync(temp, destino); }
  finally { fs.rmSync(temp, {force:true}); }
}
function guardarQrcodes(root, preparado) {
  for (const imagem of preparado.imagens) escreverAtomico(path.join(root, imagem.ficheiro), imagem.svg);
  escreverAtomico(path.join(root, 'qrcodes.json'), JSON.stringify(preparado.mapa,null,2)+'\n');
}
module.exports = {prepararQrcodes,guardarQrcodes,escreverAtomico};
