const {test,beforeEach,afterEach}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),os=require('os'),path=require('path'),express=require('express');
const {criarGestao}=require('../lib/gestao');const {aplicarCorrecoes,fontePura,configComFontes}=require('../lib/classificacoes');
let root,server,base,token,estadoFonte,recolhas;
const fonte='https://www.zerozero.pt/edicao/teste/123';
const original=()=>({nome:'Seniores',competicao:'Competição de teste',classificacao:[{pos:1,equipa:'Equipa A',pts:9,j:3,v:3,e:0,d:0,gm:9,gs:1,dg:'+8'},{pos:2,equipa:'CD Belas',pts:3,j:3,v:1,e:0,d:2,gm:4,gs:5,dg:'-1'}],resultados:[],proximos:[],atualizadoEm:'2026-12-06T18:00:00Z',edicaoOrigem:fonte});
beforeEach(async()=>{
 root=fs.mkdtempSync(path.join(os.tmpdir(),'belas-class-test-'));fs.mkdirSync(path.join(root,'public'),{recursive:true});
 for(const f of ['conteudos.json','patrocinadores.json'])fs.copyFileSync(path.join(__dirname,'..','public',f),path.join(root,'public',f));
 fs.writeFileSync(path.join(root,'config.json'),JSON.stringify({escaloes:[{nome:'Seniores',edicao:fonte},{nome:'Juniores',edicao:fonte}]}));fs.writeFileSync(path.join(root,'classificacoes.json'),'{"escaloes":{}}');
 estadoFonte={atualizadoEm:'2026-12-06T18:00:00Z',escaloes:[original(),{...original(),nome:'Juniores'}]};recolhas=[];
 const app=express();app.use('/gestao',criarGestao({root,obterEstado:()=>estadoFonte,atualizarFonte:async nome=>{recolhas.push(nome);estadoFonte.escaloes.find(e=>e.nome===nome).classificacao[0].pts=12;}}));
 server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});base=`http://127.0.0.1:${server.address().port}/gestao/api/`;
 token=(await(await fetch(base+'conteudos')).json()).token;
});
afterEach(async()=>{await new Promise(r=>server.close(r));fs.rmSync(root,{recursive:true,force:true});});
const ler=async()=>await(await fetch(base+'classificacoes')).json();
const pedido=(p,body,method='PUT')=>fetch(base+p,{method,headers:{'Content-Type':'application/json','X-Gestao-Token':token},body:JSON.stringify(body)});
const ajustes=r=>({escaloes:Object.fromEntries(r.escaloes.map(e=>[e.nome,structuredClone(e.ajuste)]))});
test('consulta todos os escalões configurados, mesmo quando não há dados de um deles',async()=>{
 estadoFonte.escaloes.pop();const r=await ler();assert.equal(r.escaloes.length,2);assert.equal(r.escaloes[1].classificacao.length,0);
});
test('correções pontuais sobrevivem a dados novos; campos não corrigidos continuam automáticos',async()=>{
 const r=await ler(),a=ajustes(r);a.escaloes.Seniores.correcoes['CD Belas']={pts:7};
 assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,200);
 estadoFonte.escaloes[0].classificacao[1].pts=6;estadoFonte.escaloes[0].classificacao[1].gm=8;
 const novo=(await ler()).escaloes[0];assert.equal(novo.classificacao[1].pts,7);assert.equal(novo.classificacao[1].gm,8);assert.equal(novo.classificacaoFonte[1].pts,6);assert.equal(estadoFonte.escaloes[0].classificacao[1].pts,6);
});
test('repor as correções recupera os valores atuais da fonte',async()=>{
 let r=await ler(),a=ajustes(r);a.escaloes.Seniores.correcoes['CD Belas']={pts:25};await pedido('classificacoes',{versao:r.versao,ajustes:a});
 estadoFonte.escaloes[0].classificacao[1].pts=10;r=await ler();a=ajustes(r);a.escaloes.Seniores.correcoes={};
 const res=await pedido('classificacoes',{versao:r.versao,ajustes:a});assert.equal(res.status,200);assert.equal((await res.json()).escaloes[0].classificacao[1].pts,10);
});
test('calcula jogos e diferença de golos sem inferir pontos ou critérios oficiais de desempate',()=>{
 const e=aplicarCorrecoes(original(),{correcoes:{'CD Belas':{v:2,e:1,d:1,gm:10,gs:4,pts:-2}}},fonte);const b=e.classificacao.find(c=>c.equipa==='CD Belas');
 assert.equal(b.j,4);assert.equal(b.dg,'+6');assert.equal(b.pts,-2);assert.equal(b.pos,2);assert.equal(original().classificacao[1].pts,3);
});
test('corrigir a posição desloca a equipa e mantém posições únicas',()=>{
 const e=aplicarCorrecoes(original(),{correcoes:{'CD Belas':{pos:1}}},fonte);assert.equal(e.classificacao[0].equipa,'CD Belas');assert.deepEqual(e.classificacao.map(c=>c.pos),[1,2]);
});
test('pré-visualização não escreve ajustes nem cópias de segurança',async()=>{
 const r=await ler(),a=ajustes(r);a.escaloes.Seniores.correcoes['CD Belas']={pts:99};const antes=fs.readFileSync(path.join(root,'classificacoes.json'),'utf8');
 const res=await pedido('classificacoes/previsualizar',{ajustes:a},'POST');assert.equal(res.status,200);assert.equal((await res.json()).dados.escaloes[0].classificacao[1].pts,99);assert.equal(fs.readFileSync(path.join(root,'classificacoes.json'),'utf8'),antes);assert.equal(fs.existsSync(path.join(root,'data')),false);
});
test('rejeita números vazios, campos calculados e URLs fora do zerozero',async()=>{
 for(const patch of [{pts:null},{v:-1},{j:7}]){
  const r=await ler(),a=ajustes(r);a.escaloes.Seniores.correcoes['CD Belas']=patch;assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,400);
 }
 const r=await ler(),a=ajustes(r);a.escaloes.Seniores.edicao='https://example.com/edicao/1';assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,400);
});
test('mudar a competição exige repor correções e a nova fonte fica marcada até ser recolhida',async()=>{
 const r=await ler(),a=ajustes(r);a.escaloes.Seniores.edicao='https://www.zerozero.pt/edicao/nova/456';a.escaloes.Seniores.correcoes['CD Belas']={pts:8};assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,400);
 a.escaloes.Seniores.correcoes={};const res=await pedido('classificacoes',{versao:r.versao,ajustes:a});assert.equal(res.status,200);assert.equal((await res.json()).escaloes[0].classificacaoFontePendente,true);
 const conf=configComFontes({escaloes:[{nome:'Seniores',edicao:fonte}]},JSON.parse(fs.readFileSync(path.join(root,'classificacoes.json'))));assert.match(conf.escaloes[0].edicao,/456$/);
});
test('conflitos de versão não substituem alterações guardadas; existe backup',async()=>{
 const r=await ler(),a=ajustes(r);a.escaloes.Seniores.visivel=false;assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,200);
 assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,409);assert.equal((await ler()).escaloes[0].classificacaoVisivel,false);assert.equal(fs.readdirSync(path.join(root,'data','gestao','historico')).length,1);
});
test('recolha individual atualiza só o escalão escolhido e limita pedidos repetidos',async()=>{
 assert.equal((await pedido('classificacoes/atualizar',{nome:'Juniores'},'POST')).status,200);assert.deepEqual(recolhas,['Juniores']);assert.equal(estadoFonte.escaloes[0].classificacao[0].pts,9);assert.equal((await pedido('classificacoes/atualizar',{nome:'Juniores'},'POST')).status,429);
});
test('o fallback publicado preserva a classificação de origem, sem contaminar a próxima recolha',()=>{
 const publicado=aplicarCorrecoes(original(),{correcoes:{'CD Belas':{pts:99}}},fonte);const raw=fontePura(publicado);assert.equal(raw.classificacao[1].pts,3);assert.equal(aplicarCorrecoes(raw,{},fonte).classificacao[1].pts,3);
});

test('bloqueia correções na tabela antiga até recolher a competição nova',async()=>{
 let r=await ler(),a=ajustes(r);a.escaloes.Seniores.edicao='https://www.zerozero.pt/edicao/nova/456';
 await pedido('classificacoes',{versao:r.versao,ajustes:a});
 r=await ler();a=ajustes(r);a.escaloes.Seniores.correcoes['CD Belas']={pts:99};
 assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,400);
 assert.equal((await pedido('classificacoes/previsualizar',{ajustes:a},'POST')).status,400);
 estadoFonte.escaloes[0].edicaoOrigem=a.escaloes.Seniores.edicao;
 assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,200);
});
test('URL vazia não repõe silenciosamente a fonte configurada',async()=>{
 let r=await ler(),a=ajustes(r);a.escaloes.Seniores.edicao='https://www.zerozero.pt/edicao/nova/456';
 await pedido('classificacoes',{versao:r.versao,ajustes:a});r=await ler();a=ajustes(r);a.escaloes.Seniores.edicao='';
 assert.equal((await pedido('classificacoes',{versao:r.versao,ajustes:a})).status,400);
 assert.equal((await ler()).escaloes[0].ajuste.edicao,'https://www.zerozero.pt/edicao/nova/456');
});
