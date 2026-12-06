const fs = require('fs');
const path = require('path');
const {prepararQrcodes,guardarQrcodes} = require('../lib/qrcodes');
const root = path.join(__dirname,'..','public');
(async()=> {
  const valores=['patrocinadores.json','conteudos.json'].map(f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8')));
  const preparado=await prepararQrcodes(valores);
  guardarQrcodes(root,preparado);
  console.log(`${preparado.imagens.length} QR codes gerados e guardados localmente.`);
})().catch(err=>{console.error(err.message);process.exitCode=1;});
