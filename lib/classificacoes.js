const fs=require('fs');const path=require('path');const crypto=require('crypto');
const CAMPOS=['equipa','pts','v','e','d','gm','gs','pos'];
function falha(mensagem,status=400){return Object.assign(new Error(mensagem),{status});}
function lerAjustes(root){const file=path.join(root,'classificacoes.json');return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{escaloes:{}};}
function lerConfigBase(root){return JSON.parse(fs.readFileSync(path.join(root,'config.json'),'utf8'));}
function fonteValida(valor){
 let url;try{url=new URL(valor);}catch{throw falha('Indica o link da competição no zerozero.');}
 if(url.protocol!=='https:'||!['www.zerozero.pt','zerozero.pt'].includes(url.hostname)||url.port||url.username||url.password||!/^\/(edicao|competicao)\//.test(url.pathname))throw falha('Usa uma página de competição do zerozero, começada por https://www.zerozero.pt/.');
 return url.href;
}
function configComFontes(config,ajustes){return {...config,escaloes:config.escaloes.map(e=>({...e,edicao:ajustes.escaloes?.[e.nome]?.edicao||e.edicao}))};}
function aplicarCorrecoes(esc,ajuste={},edicaoBase){
 const original=structuredClone(esc.classificacaoFonte||esc.classificacao||[]);
 const edicao=ajuste.edicao||edicaoBase;
 const origem=esc.edicaoOrigem||edicaoBase;
 const pendente=!!(edicao&&origem&&edicao!==origem);
 const correcoes=pendente||(ajuste.origemCorrecoes&&ajuste.origemCorrecoes!==edicao)?{}:(ajuste.correcoes||{});
 const semCorrespondencia=Object.keys(correcoes).filter(nome=>!original.some(c=>c.equipa===nome));
 let tabela=original.map(c=>{
  const patch=correcoes[c.equipa]||{};const linha={...c,...patch};
  if(['v','e','d'].some(k=>Object.hasOwn(patch,k)))linha.j=Number(linha.v)+Number(linha.e)+Number(linha.d);
  if(['gm','gs'].some(k=>Object.hasOwn(patch,k))){const dg=Number(linha.gm)-Number(linha.gs);linha.dg=dg>0?'+'+dg:String(dg);}
  return {...linha,chaveFonte:c.equipa};
 });
 // A posição é uma deslocação explícita; as restantes equipas mantêm a ordem relativa.
 for(const [chave,patch] of Object.entries(correcoes))if(Object.hasOwn(patch,'pos')){
  const i=tabela.findIndex(c=>c.chaveFonte===chave);if(i<0)continue;const [linha]=tabela.splice(i,1);tabela.splice(Math.min(patch.pos-1,tabela.length),0,linha);
 }
 if(Object.values(correcoes).some(p=>Object.hasOwn(p,'pos')))tabela=tabela.map((c,i)=>({...c,pos:i+1}));
 return {...esc,classificacao:tabela,classificacaoFonte:original,classificacaoVisivel:ajuste.visivel!==false,classificacaoSegundos:ajuste.duracao||12,classificacaoCorrigida:Object.keys(correcoes).length>0,classificacaoEditadaEm:ajuste.editadoEm||null,classificacaoFontePendente:pendente,classificacaoSemCorrespondencia:semCorrespondencia,edicao};
}
function aplicarAjustes(escaloes,ajustes,config){
 return escaloes.map(e=>aplicarCorrecoes(e,ajustes.escaloes?.[e.nome],config.escaloes.find(c=>c.nome===e.nome)?.edicao));
}
function fontePura(esc){const {classificacaoFonte,classificacaoVisivel,classificacaoSegundos,classificacaoCorrigida,classificacaoEditadaEm,classificacaoFontePendente,classificacaoSemCorrespondencia,edicao,...resto}=esc;return {...resto,classificacao:classificacaoFonte||esc.classificacao||[]};}
function prepararGestao(root,estado,override){
 const config=lerConfigBase(root),ajustes=override||lerAjustes(root);
 const versao=crypto.createHash('sha256').update(JSON.stringify({config,ajustes:lerAjustes(root)})).digest('hex');
 const escaloes=config.escaloes.map(c=>{
  const raw=fontePura(estado.escaloes?.find(e=>e.nome===c.nome)||{nome:c.nome,competicao:'',classificacao:[],resultados:[],proximos:[],atualizadoEm:null});
  const a=ajustes.escaloes?.[c.nome]||{};
  return {...aplicarCorrecoes(raw,a,c.edicao),edicaoBase:c.edicao,ajuste:{edicao:a.edicao||c.edicao,visivel:a.visivel!==false,duracao:a.duracao||12,correcoes:a.correcoes||{},origemCorrecoes:a.origemCorrecoes||a.edicao||c.edicao,editadoEm:a.editadoEm||null}};
 });
 return {versao,escaloes,atualizadoEm:estado.atualizadoEm};
}
function validarAjustes(input,root,estado){
 if(!input||typeof input!=='object'||!input.escaloes||typeof input.escaloes!=='object'||Array.isArray(input.escaloes))throw falha('Classificações inválidas.');
 const config=lerConfigBase(root),atuais=lerAjustes(root),nomes=new Set(config.escaloes.map(e=>e.nome));
 if(Object.keys(input.escaloes).some(k=>!nomes.has(k)))throw falha('Foi indicado um escalão desconhecido.');
 const escaloes={};
 for(const base of config.escaloes){
  const a=input.escaloes[base.nome];if(!a||typeof a!=='object')throw falha(`Falta configurar ${base.nome}.`);
  const edicao=fonteValida(a.edicao);
  if(typeof a.visivel!=='boolean'||!Number.isInteger(a.duracao)||a.duracao<8||a.duracao>90)throw falha(`${base.nome}: escolhe a visibilidade e uma duração entre 8 e 90 segundos.`);
  if(!a.correcoes||typeof a.correcoes!=='object'||Array.isArray(a.correcoes)||Object.keys(a.correcoes).length>32)throw falha(`${base.nome}: correções inválidas.`);
  const correcoes={};
  for(const [nome,patch] of Object.entries(a.correcoes)){
   if(!nome.trim()||nome.length>120||!patch||typeof patch!=='object'||Array.isArray(patch))throw falha('Equipa ou correção inválida.');
   const normal={};
   for(const [campo,valor] of Object.entries(patch)){
    if(!CAMPOS.includes(campo))throw falha(`O campo ${campo} não pode ser corrigido diretamente.`);
    if(campo==='equipa') {if(typeof valor!=='string'||!valor.trim()||valor.length>120)throw falha('Indica um nome de equipa válido.');normal[campo]=valor.trim();}
    else {const min=campo==='pts'?-999:campo==='pos'?1:0,max=campo==='pos'?32:99999;if(!Number.isInteger(valor)||valor<min||valor>max)throw falha(`${base.nome} · ${nome}: o campo ${campo.toUpperCase()} deve ser um número inteiro entre ${min} e ${max}.`);normal[campo]=valor;}
   }
   if(Object.keys(normal).length)correcoes[nome]=normal;
  }
  const antes=atuais.escaloes?.[base.nome]||{},edicaoAnterior=antes.edicao||base.edicao;
  if(edicaoAnterior!==edicao&&Object.keys(correcoes).length)throw falha(`${base.nome}: repõe as correções antes de mudar de competição.`);
  if(a.origemCorrecoes&&a.origemCorrecoes!==edicao&&Object.keys(correcoes).length)throw falha(`${base.nome}: estas correções pertencem a outra competição. Repõe os valores da fonte.`);
  const raw=estado?.escaloes?.find(e=>e.nome===base.nome);
  if(estado&&Object.keys(correcoes).length&&(!raw?.classificacao?.length||(raw.edicaoOrigem||base.edicao)!==edicao))throw falha(`${base.nome}: recolhe os dados da nova competição antes de fazer correções.`);
  const mudou=JSON.stringify(antes.correcoes||{})!==JSON.stringify(correcoes);
  escaloes[base.nome]={visivel:a.visivel,duracao:a.duracao,correcoes,origemCorrecoes:edicao,...(edicao!==base.edicao?{edicao}:{}),editadoEm:Object.keys(correcoes).length?(mudou?new Date().toISOString():antes.editadoEm||new Date().toISOString()):null};
 }
 return {escaloes};
}
module.exports={lerAjustes,lerConfigBase,configComFontes,aplicarCorrecoes,aplicarAjustes,fontePura,prepararGestao,validarAjustes};
