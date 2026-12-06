const express=require('express');const path=require('path');const fs=require('fs');const crypto=require('crypto');
const {prepararGestao,validarAjustes}=require('./classificacoes');const {escreverAtomico}=require('./qrcodes');
function criarGestaoClassificacoes({root,obterEstado,atualizarFonte}){
 const router=express.Router();let aGuardar=false;const recolhas=new Map();
 const consultar=override=>prepararGestao(root,obterEstado(),override);
 router.get('/',(_req,res)=>res.json(consultar()));
 router.post('/previsualizar',(req,res,next)=>{
  try{const ajustes=validarAjustes(req.body?.ajustes,root,obterEstado());const vista=consultar(ajustes);res.json({dados:{atualizadoEm:vista.atualizadoEm,escaloes:vista.escaloes}});}catch(e){next(e);}
 });
 router.put('/',(req,res,next)=>{
  if(aGuardar)return res.status(409).json({erro:'Existe uma gravação em curso. Tenta novamente.'});aGuardar=true;
  try{
   if(req.body?.versao!==consultar().versao)return res.status(409).json({erro:'As classificações foram alteradas noutra janela. Recarrega antes de guardar.'});
   const ajustes=validarAjustes(req.body.ajustes,root,obterEstado());const destino=path.join(root,'classificacoes.json');
   const anterior=fs.existsSync(destino)?fs.readFileSync(destino):Buffer.from('{"escaloes":{}}');
   escreverAtomico(path.join(root,'data','gestao','historico',`classificacoes-${Date.now()}-${crypto.randomUUID()}.json`),anterior);
   escreverAtomico(destino,JSON.stringify(ajustes,null,2)+'\n');res.json({...consultar(),guardadoEm:new Date().toISOString()});
  }catch(e){next(e);}finally{aGuardar=false;}
 });
 router.post('/atualizar',async(req,res,next)=>{
  try{
   const nome=req.body?.nome;if(!consultar().escaloes.some(e=>e.nome===nome))return res.status(400).json({erro:'Escalão desconhecido.'});
   if(!atualizarFonte)return res.status(503).json({erro:'A recolha não está disponível nesta sessão.'});
   if(recolhas.has(nome)&&Date.now()-recolhas.get(nome)<60000)return res.status(429).json({erro:'Aguarda um minuto antes de voltar a recolher este escalão.'});
   recolhas.set(nome,Date.now());
   await atualizarFonte(nome);res.json(consultar());
  }catch(e){if(!e.status)e=Object.assign(new Error('Não foi possível recolher os dados do zerozero. Os últimos dados foram preservados.'),{status:502});next(e);}
 });
 return router;
}
module.exports={criarGestaoClassificacoes};
