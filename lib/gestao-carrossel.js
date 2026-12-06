const express=require('express'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {escreverAtomico,prepararQrcodes,guardarQrcodes}=require('./qrcodes');
const falha=m=>Object.assign(new Error(m),{status:400});
function validarPlano(v){
 if(!v||!Array.isArray(v.paginas)||v.paginas.length>100||typeof v.patrocinadoresAtivos!=='boolean'||typeof v.faixaPatrocinadores!=='boolean'||!Number.isInteger(v.intervaloPatrocinadores)||v.intervaloPatrocinadores<1||v.intervaloPatrocinadores>30)throw falha('Configuração do carrossel inválida.');
 const ids=new Set();return {patrocinadoresAtivos:v.patrocinadoresAtivos,faixaPatrocinadores:v.faixaPatrocinadores,intervaloPatrocinadores:v.intervaloPatrocinadores,paginas:v.paginas.map(p=>{if(typeof p.id!=='string'||! /^(resultados-\d+|casa|agenda-0|classificacao-\d+|clube-(bar|loja|treinos|inscricoes))$/.test(p.id)||ids.has(p.id)||typeof p.visivel!=='boolean'||!Number.isInteger(p.duracao)||p.duracao<8||p.duracao>90)throw falha('Página ou duração inválida. Usa entre 8 e 90 segundos.');ids.add(p.id);return {id:p.id,visivel:p.visivel,duracao:p.duracao};})};
}
function validarPatrocinadores(v,root){
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>100)throw falha('Lista de patrocinadores inválida.');
 const out={};let ordem=0;
 for(const [id,p] of Object.entries(v)){
  if(!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(id)||!p||typeof p.nome!=='string'||!p.nome.trim()||p.nome.length>120||typeof p.visivel!=='boolean'||!Number.isInteger(p.duracao)||p.duracao<8||p.duracao>90)throw falha('Preenche o nome, visibilidade e duração de cada patrocinador.');
  if(typeof p.ficheiro!=='string'||! /^(?:originais\/)?[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i.test(p.ficheiro)&&! /^img\/(uploads|clube)\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i.test(p.ficheiro))throw falha('Escolhe uma imagem local para o patrocinador.');
  const file=path.join(root,p.ficheiro.startsWith('img/')?p.ficheiro:'img/patrocinadores/'+p.ficheiro);
  if(!fs.existsSync(file)||!fs.realpathSync(file).startsWith(fs.realpathSync(path.join(root,'img'))+path.sep))throw falha('A imagem do patrocinador não existe.');
  let link=null;if(p.link){let u;try{u=new URL(p.link);}catch{throw falha('Indica um link válido.');}if(u.protocol!=='https:'||u.username||u.password||u.href.length>500)throw falha('Os links devem começar por https://.');link=u.href;}
  out[id]={nome:p.nome.trim(),ficheiro:p.ficheiro,link,origem:typeof p.origem==='string'?p.origem:'',visivel:p.visivel,duracao:p.duracao,ordem:ordem++};
 }
 return out;
}
const padrao={paginas:[],patrocinadoresAtivos:true,faixaPatrocinadores:true,intervaloPatrocinadores:3};
function criarGestaoCarrossel({root}){
 const router=express.Router(),pub=path.join(root,'public');const locks=new Set();
 for(const tipo of ['patrocinadores','carrossel']){
  const destino=path.join(pub,tipo+'.json');
  const ler=()=>{const bytes=fs.existsSync(destino)?fs.readFileSync(destino):Buffer.from(JSON.stringify(padrao));return {valor:JSON.parse(bytes),versao:crypto.createHash('sha256').update(bytes).digest('hex')};};
  const validar=v=>tipo==='carrossel'?validarPlano(v):validarPatrocinadores(v,pub);
  router.get('/'+tipo,(_req,res)=>res.json(ler()));
  router.post('/'+tipo+'/previsualizar',async(req,res,next)=>{try{const valor=validar(req.body?.valor);const qr=tipo==='patrocinadores'?await prepararQrcodes([valor]):{imagens:[]};res.json({valor,qrcodes:Object.fromEntries(qr.imagens.map(i=>[i.url,`data:image/svg+xml;base64,${Buffer.from(i.svg).toString('base64')}`]))});}catch(e){next(e);}});
  router.put('/'+tipo,async(req,res,next)=>{
   if(locks.has(tipo))return res.status(409).json({erro:'Existe uma gravação em curso.'});locks.add(tipo);
   try{const antes=ler();if(req.body?.versao!==antes.versao)return res.status(409).json({erro:'Os dados mudaram noutra janela. Recarrega antes de guardar.'});const valor=validar(req.body?.valor);
    if(tipo==='patrocinadores'){const qr=await prepararQrcodes([valor]);if(ler().versao!==antes.versao)return res.status(409).json({erro:'Os patrocinadores mudaram entretanto. Recarrega antes de guardar.'});const mapa=path.join(pub,'qrcodes.json');qr.mapa={...(fs.existsSync(mapa)?JSON.parse(fs.readFileSync(mapa)):{}),...qr.mapa};guardarQrcodes(pub,qr);}
    escreverAtomico(path.join(root,'data','gestao','historico',`${tipo}-${Date.now()}-${crypto.randomUUID()}.json`),JSON.stringify(antes.valor,null,2)+'\n');escreverAtomico(destino,JSON.stringify(valor,null,2)+'\n');res.json(ler());
   }catch(e){next(e);}finally{locks.delete(tipo);}
  });
 }
 return router;
}
module.exports={criarGestaoCarrossel,validarPlano,validarPatrocinadores};
