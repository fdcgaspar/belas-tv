const {test,beforeEach,afterEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');const os=require('os');const path=require('path');
const express=require('express');const sharp=require('sharp');
const http=require('http');
const {criarGestao}=require('../lib/gestao');
let root,server,base,estado,antes;
beforeEach(async()=>{
 root=fs.mkdtempSync(path.join(os.tmpdir(),'belas-gestao-test-'));
 fs.mkdirSync(path.join(root,'public','img'),{recursive:true});
 for(const f of ['conteudos.json','patrocinadores.json'])fs.copyFileSync(path.join(__dirname,'..','public',f),path.join(root,'public',f));
 fs.cpSync(path.join(__dirname,'..','public','img','clube'),path.join(root,'public','img','clube'),{recursive:true});
 antes=fs.readFileSync(path.join(root,'public','conteudos.json'),'utf8');
 const app=express();app.use('/gestao',criarGestao({root}));
 server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});base=`http://127.0.0.1:${server.address().port}/gestao/api/`;
 estado=await (await fetch(base+'conteudos')).json();
});
afterEach(async()=>{await new Promise(resolve=>server.close(resolve));fs.rmSync(root,{recursive:true,force:true});});
const pedido=(p,body,headers={},method='PUT')=>fetch(base+p,{method,headers:{'Content-Type':'application/json','X-Gestao-Token':estado.token,...headers},body:JSON.stringify(body)});
const salvar=c=>pedido('conteudos',{conteudos:c,versao:estado.versao});
test('guarda conteúdos, gera QR, cria cópia anterior e devolve nova versão',async()=>{
 const c=structuredClone(estado.conteudos);c.bar.itens[0].preco=4.25;c.bar.link='https://example.com/menu';
 const res=await salvar(c);assert.equal(res.status,200);const r=await res.json();
 assert.equal(r.conteudos.bar.itens[0].preco,4.25);assert.notEqual(r.versao,estado.versao);
 const mapa=JSON.parse(fs.readFileSync(path.join(root,'public','qrcodes.json')));
 assert.ok(fs.existsSync(path.join(root,'public',mapa['https://example.com/menu'])));
 const dir=path.join(root,'data','gestao','historico');const nomes=fs.readdirSync(dir);
 assert.equal(nomes.length,1);assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,nomes[0]))),estado.conteudos);
});
test('pré-visualização não altera conteúdos nem grava ficheiros',async()=>{
 const c=structuredClone(estado.conteudos);c.loja.link='https://example.com/loja';
 const res=await pedido('previsualizar',{conteudos:c},{},'POST');assert.equal(res.status,200);
 const r=await res.json();assert.match(r.qrcodes['https://example.com/loja'],/^data:image\/svg\+xml;base64,/);
 assert.equal(fs.readFileSync(path.join(root,'public','conteudos.json'),'utf8'),antes);
 assert.equal(fs.existsSync(path.join(root,'public','img','qrcodes')),false);
});
test('conflito de versão não substitui outra edição',async()=>{
 const primeiro=structuredClone(estado.conteudos);primeiro.bar.titulo='Primeira edição';assert.equal((await salvar(primeiro)).status,200);
 const segundo=structuredClone(estado.conteudos);segundo.bar.titulo='Edição antiga';assert.equal((await salvar(segundo)).status,409);
 assert.equal(JSON.parse(fs.readFileSync(path.join(root,'public','conteudos.json'))).bar.titulo,'Primeira edição');
});
test('duas gravações concorrentes resultam numa gravação e num conflito',async()=>{
 const r=await Promise.all([salvar(estado.conteudos),salvar(estado.conteudos)]);assert.deepEqual(r.map(x=>x.status).sort(),[200,409]);
});
test('rejeita preço negativo e preserva o ficheiro original',async()=>{
 const c=structuredClone(estado.conteudos);c.bar.itens[0].preco=-1;assert.equal((await salvar(c)).status,400);
 assert.equal(fs.readFileSync(path.join(root,'public','conteudos.json'),'utf8'),antes);
});
test('preços e durações vazios não são transformados em zero ou num valor por omissão',async()=>{
 const preco=structuredClone(estado.conteudos);preco.bar.itens[0].preco=null;
 assert.equal((await salvar(preco)).status,400);
 const duracao=structuredClone(estado.conteudos);duracao.loja.duracao=null;
 assert.equal((await salvar(duracao)).status,400);
 assert.equal(fs.readFileSync(path.join(root,'public','conteudos.json'),'utf8'),antes);
});
test('rejeita caminhos fora da biblioteca e links executáveis',async()=>{
 for(const [campo,valor] of [['imagem','../../segredo.png'],['imagem','https://example.com/foto.png'],['link','javascript:alert(1)']]){
  const c=structuredClone(estado.conteudos);c.bar[campo]=valor;assert.equal((await salvar(c)).status,400);
 }
});
test('rejeita horários com fim anterior ao início',async()=>{
 const c=structuredClone(estado.conteudos);c.treinos.grupos[0].horarios[0]='19h30–18h30';assert.equal((await salvar(c)).status,400);
});
test('permite sábado e domingo com um horário por dia',async()=>{
 const c=structuredClone(estado.conteudos);c.treinos.dias.push('Sábado','Domingo');c.treinos.grupos.forEach(g=>g.horarios.push('09h00–10h00',''));
 assert.equal((await salvar(c)).status,200);
});
test('protege escritas com token e recusa origens e hosts externos',async()=>{
 assert.equal((await pedido('conteudos',{conteudos:estado.conteudos,versao:estado.versao},{'X-Gestao-Token':'invalido'})).status,403);
 assert.equal((await fetch(base+'conteudos',{headers:{Origin:'https://externo.example'}})).status,403);
 const hostStatus=await new Promise((resolve,reject)=>http.get(base+'conteudos',{headers:{Host:'externo.example'}},res=>{res.resume();resolve(res.statusCode);}).on('error',reject));
 assert.equal(hostStatus,403);
});
test('valida e normaliza uma imagem real antes de guardar',async()=>{
 const img=await sharp({create:{width:80,height:60,channels:3,background:'#ffdb16'}}).png().toBuffer();
 const res=await pedido('imagens',{nome:'Fotografia.png',dados:img.toString('base64')},{},'POST');assert.equal(res.status,201);
 const r=await res.json();assert.match(r.ficheiro,/^img\/uploads\/[\w-]+\.webp$/);
 const meta=await sharp(path.join(root,'public',r.ficheiro)).metadata();assert.equal(meta.format,'webp');assert.equal(meta.width,80);
});
test('rejeita texto e SVG apresentados como imagens',async()=>{
 for(const texto of ['isto não é uma imagem','<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>']){
  const res=await pedido('imagens',{nome:'foto.png',dados:Buffer.from(texto).toString('base64')},{},'POST');assert.equal(res.status,400);
 }
});
