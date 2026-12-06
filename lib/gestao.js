const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const {prepararQrcodes,guardarQrcodes,escreverAtomico} = require('./qrcodes');
const {criarGestaoClassificacoes}=require('./gestao-classificacoes');
const SECCOES=['bar','loja','treinos','inscricoes'];
const DIAS=['2.ª feira','3.ª feira','4.ª feira','5.ª feira','6.ª feira','Sábado','Domingo'];
function erro(mensagem,status=400) { return Object.assign(new Error(mensagem),{status}); }
function texto(v,nome,max=180,obrigatorio=false) {
  if(v==null && !obrigatorio)return '';
  if(typeof v!=='string'||v.length>max||(obrigatorio&&!v.trim()))throw erro(`${nome}: indica um texto ${obrigatorio?'não vazio e ':''}com até ${max} caracteres.`);
  return v.trim();
}
function validarConteudos(input,publicRoot) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw erro('Conteúdos inválidos.');
  const out={};
  for(const key of SECCOES) {
    const c=input[key];if(!c||typeof c!=='object'||Array.isArray(c))throw erro(`Falta a página ${key}.`);
    const n={titulo:texto(c.titulo,'Título',90,true),subtitulo:texto(c.subtitulo,'Subtítulo',140),fonte:texto(c.fonte,'Fonte',500)};
    for(const campo of ['chamada','rodape','campanha','condicoes','contacto','nota','chamadaLink','chamadaLateral','textoLateral','linkRotulo','imagemAlt'])
      if(c[campo]!=null)n[campo]=texto(c[campo],campo,['condicoes','nota'].includes(campo)?350:180);
    if(c.visivel!=null&&typeof c.visivel!=='boolean')throw erro('A visibilidade da página é inválida.');
    n.visivel=c.visivel!==false;
    if(Object.hasOwn(c,'duracao')) {
      if(!Number.isInteger(c.duracao)||c.duracao<8||c.duracao>90)throw erro('A duração deve ser entre 8 e 90 segundos.');
      n.duracao=c.duracao;
    }
    n.modoImagem=c.modoImagem||'apoio';
    if(!['apoio','cartaz'].includes(n.modoImagem))throw erro('Escolhe imagem de apoio ou cartaz.');
    n.imagem=texto(c.imagem,'Imagem',240);
    if(n.imagem) {
      if(!/^img\/(clube|uploads)\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(n.imagem))throw erro('Escolhe uma imagem da biblioteca local.');
      const file=path.join(publicRoot,n.imagem);
      if(!fs.existsSync(file)||!fs.realpathSync(file).startsWith(fs.realpathSync(path.join(publicRoot,'img'))+path.sep))throw erro('A imagem selecionada não existe na biblioteca.');
    }
    if(n.modoImagem==='cartaz'&&!n.imagem)throw erro('Adiciona uma imagem para usar o formato de cartaz.');
    n.link=texto(c.link,'Link',500);
    if(n.link) {
      let url;try{url=new URL(n.link);}catch{throw erro('O link deve ser um endereço válido com https://.');}
      if(url.protocol!=='https:'||url.username||url.password)throw erro('Usa um link https:// sem credenciais.');
      n.link=url.href;
    }
    if(['bar','loja'].includes(key)) {
      if(!Array.isArray(c.itens)||!c.itens.length||c.itens.length>8)throw erro('A lista deve ter entre 1 e 8 produtos.');
      n.itens=c.itens.map((item,index)=>{
        if(!item||typeof item!=='object')throw erro('Produto inválido.');
        if(typeof item.preco!=='number'||!Number.isFinite(item.preco)||item.preco<0||item.preco>99999||Math.abs(item.preco*100-Math.round(item.preco*100))>0.00001)throw erro(`${key==='bar'?'Bar':'Loja'} · Produto ${index+1}: indica um preço válido com até duas casas decimais.`);
        return {nome:texto(item.nome,'Nome do produto',80,true),preco:item.preco,detalhe:texto(item.detalhe,'Detalhe',100)};
      });
    }
    if(key==='inscricoes') {
      if(!Array.isArray(c.grupos)||!c.grupos.length||c.grupos.length>8)throw erro('Indica entre 1 e 8 escalões nas inscrições.');
      if(c.grupos.some(g=>!g||typeof g!=='object'||Array.isArray(g)))throw erro('Escalão de inscrição inválido.');
      n.grupos=c.grupos.map(g=>({escalao:texto(g.escalao,'Escalão',60,true),nascimento:texto(g.nascimento,'Ano de nascimento',40,true)}));
    }
    if(key==='treinos') {
      if(!Array.isArray(c.dias)||!c.dias.length||c.dias.length>7||new Set(c.dias).size!==c.dias.length||c.dias.some(d=>!DIAS.includes(d)))throw erro('Seleciona dias da semana válidos.');
      n.dias=[...c.dias];
      if(!Array.isArray(c.grupos)||!c.grupos.length||c.grupos.length>12)throw erro('Indica entre 1 e 12 escalões nos horários.');
      if(c.grupos.some(g=>!g||typeof g!=='object'||Array.isArray(g)))throw erro('Escalão de treino inválido.');
      n.grupos=c.grupos.map(g=>{
        if(!Array.isArray(g.horarios)||g.horarios.length!==n.dias.length)throw erro('Cada escalão deve ter um horário por dia selecionado.');
        return {escalao:texto(g.escalao,'Escalão',60,true),detalhe:texto(g.detalhe,'Detalhe',70),horarios:g.horarios.map(h=>{
          const valor=texto(h,'Horário',30);
          if(valor) {
            const m=/^(\d{1,2})[h:](\d{2})\s*[–-]\s*(\d{1,2})[h:](\d{2})$/.exec(valor);
            if(!m||+m[1]>23||+m[3]>23||+m[2]>59||+m[4]>59||(+m[1]*60 + +m[2])>=(+m[3]*60 + +m[4]))throw erro('Usa horários como 18h30–19h30, com a hora final depois da inicial.');
          }
          return valor;
        })};
      });
    }
    out[key]=n;
  }
  return out;
}
function versao(bytes) { return crypto.createHash('sha256').update(bytes).digest('hex'); }
function criarGestao({root=path.join(__dirname,'..'),obterEstado,atualizarFonte}={}) {
  const router=express.Router(),publicRoot=path.join(root,'public');
  const destino=path.join(publicRoot,'conteudos.json'),token=crypto.randomBytes(32).toString('hex');
  let aGuardar=false;
  const ler=()=>{const bytes=fs.readFileSync(destino);return {conteudos:JSON.parse(bytes),versao:versao(bytes)};};
  const patrocinadores=()=>JSON.parse(fs.readFileSync(path.join(publicRoot,'patrocinadores.json'),'utf8'));
  router.use((req,res,next)=>{
    const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const host=req.headers.host||'';
    if(!local||! /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host))return res.status(403).json({erro:'A gestão está disponível apenas neste Mac, através de localhost.'});
    if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({erro:'Origem não autorizada.'});
    if(req.headers.origin&&req.headers.origin!==`http://${host}`)return res.status(403).json({erro:'Origem não autorizada.'});
    res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');res.set('X-Frame-Options','SAMEORIGIN');
    next();
  });
  router.use('/api',express.json({limit:'12mb'}));
  router.use('/api',(req,res,next)=>{
    if(req.method!=='GET'&&(req.headers['x-gestao-token']!==token||!req.is('application/json')))return res.status(403).json({erro:'Sessão inválida. Recarrega a área de gestão.'});
    next();
  });
  router.use('/api/classificacoes',criarGestaoClassificacoes({root,atualizarFonte,obterEstado:obterEstado||(()=>{
    const cache=path.join(root,'data','cache.json');return fs.existsSync(cache)?JSON.parse(fs.readFileSync(cache,'utf8')):{atualizadoEm:null,escaloes:[]};
  })}));
  router.use('/api',require('./gestao-carrossel').criarGestaoCarrossel({root}));
  router.get('/api/conteudos',(_req,res)=>res.json({...ler(),token}));
  router.get('/api/imagens',(_req,res)=>{
    const imagens=[];
    for(const pasta of ['clube','uploads']) {
      const dir=path.join(publicRoot,'img',pasta);if(!fs.existsSync(dir))continue;
      for(const f of fs.readdirSync(dir))if(/\.(png|jpe?g|webp)$/i.test(f))imagens.push({ficheiro:`img/${pasta}/${f}`,nome:f});
    }
    res.json({imagens});
  });
  router.post('/api/imagens',async(req,res,next)=>{
    try {
      const base64=req.body?.dados;
      if(typeof base64!=='string'||base64.length>11200000||!base64.length||base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw erro('Escolhe uma imagem JPG, PNG ou WEBP até 8 MB.');
      const bytes=Buffer.from(base64,'base64');if(bytes.length>8*1024*1024)throw erro('A imagem deve ter até 8 MB.');
      let imagem;
      try {
        const leitor=sharp(bytes,{limitInputPixels:24000000});
        const meta=await leitor.metadata();
        if(!['jpeg','png','webp'].includes(meta.format)||(meta.pages||1)>1)throw new Error('Formato inválido');
        imagem=await leitor.rotate().resize({width:1920,height:1440,fit:'inside',withoutEnlargement:true}).webp({quality:88}).toBuffer();
      }catch{throw erro('Não foi possível ler a imagem. Usa um JPG, PNG ou WEBP válido, sem animação.');}
      const ficheiro=`img/uploads/${crypto.randomUUID()}.webp`;
      escreverAtomico(path.join(publicRoot,ficheiro),imagem);
      res.status(201).json({ficheiro,nome:texto(req.body.nome,'Nome da imagem',200)||'Imagem carregada'});
    }catch(err){next(err);}
  });
  router.post('/api/previsualizar',async(req,res,next)=>{
    try {
      const conteudos=validarConteudos(req.body?.conteudos,publicRoot);
      const preparado=await prepararQrcodes([conteudos,patrocinadores()]);
      const qrcodes=Object.fromEntries(preparado.imagens.map(i=>[i.url,`data:image/svg+xml;base64,${Buffer.from(i.svg).toString('base64')}`]));
      res.json({conteudos,qrcodes});
    }catch(err){next(err);}
  });
  router.put('/api/conteudos',async(req,res,next)=>{
    if(aGuardar)return res.status(409).json({erro:'Existe uma gravação em curso. Tenta novamente.'});
    aGuardar=true;
    try {
      const anterior=ler();
      if(req.body?.versao!==anterior.versao)throw erro('Os conteúdos mudaram noutra janela. Recarrega antes de voltar a guardar.',409);
      const conteudos=validarConteudos(req.body.conteudos,publicRoot);
      const preparado=await prepararQrcodes([conteudos,patrocinadores()]);
      // Confirma novamente depois da geração dos QR para não substituir uma edição concorrente.
      if(ler().versao!==anterior.versao)throw erro('Os conteúdos mudaram entretanto. Recarrega antes de guardar.',409);
      const backup=path.join(root,'data','gestao','historico',`${Date.now()}-${crypto.randomUUID()}.json`);
      escreverAtomico(backup,JSON.stringify(anterior.conteudos,null,2)+'\n');
      const ficheiroMapa=path.join(publicRoot,'qrcodes.json');
      if(fs.existsSync(ficheiroMapa))preparado.mapa={...JSON.parse(fs.readFileSync(ficheiroMapa,'utf8')),...preparado.mapa};
      guardarQrcodes(publicRoot,preparado);
      escreverAtomico(destino,JSON.stringify(conteudos,null,2)+'\n');
      res.json({...ler(),guardadoEm:new Date().toISOString()});
    }catch(err){next(err);}finally{aGuardar=false;}
  });
  router.use('/api',(_req,res)=>res.status(404).json({erro:'Operação desconhecida.'}));
  router.use(express.static(path.join(__dirname,'..','admin')));
  router.use((err,_req,res,_next)=>{
    if(err.type==='entity.too.large')return res.status(413).json({erro:'A imagem deve ter até 8 MB.'});
    if(err.type==='entity.parse.failed')return res.status(400).json({erro:'Pedido inválido.'});
    if(!err.status)console.error('Gestão:',err.message);
    res.status(err.status||500).json({erro:err.status?err.message:'Não foi possível guardar. Os conteúdos anteriores foram preservados; tenta novamente.'});
  });
  return router;
}
module.exports={criarGestao,validarConteudos,DIAS};
