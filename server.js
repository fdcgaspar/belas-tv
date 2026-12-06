const express = require('express');
const fs = require('fs');
const path = require('path');
const { recolher, montarPayload, lerConfig, readJson } = require('./lib/dados');
const { criarGestao } = require('./lib/gestao');
const {obterEscalao}=require('./sources');

const ROOT = __dirname;
const CACHE = path.join(ROOT, 'data', 'cache.json');

let estado = readJson(CACHE, { atualizadoEm: null, escaloes: [] });

async function atualizar() {
  const escaloes = await recolher(estado.escaloes);
  const recentes=new Map(estado.escaloes.map(e=>[e.nome,e]));
  estado = { atualizadoEm: new Date().toISOString(), escaloes:escaloes.map(e=>(recentes.get(e.nome)?.atualizadoEm||'')>(e.atualizadoEm||'')?recentes.get(e.nome):e) };
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify(estado, null, 2));
  console.log(`Dados atualizados (${escaloes.length} escalões)`);
}

const app = express();
app.use('/gestao', criarGestao({obterEstado:()=>estado,atualizarFonte:async nome=>{
  const config=lerConfig(),esc=config.escaloes.find(e=>e.nome===nome);
  const novo={...await obterEscalao(esc,config),edicaoOrigem:esc.edicao,atualizadoEm:new Date().toISOString()};
  if(!novo.classificacao.length)throw new Error('A página não devolveu uma classificação.');
  estado={...estado,atualizadoEm:novo.atualizadoEm,escaloes:[...estado.escaloes.filter(e=>e.nome!==nome),novo]};
  estado.escaloes.sort((a,b)=>config.escaloes.findIndex(e=>e.nome===a.nome)-config.escaloes.findIndex(e=>e.nome===b.nome));
  fs.mkdirSync(path.dirname(CACHE),{recursive:true});fs.writeFileSync(CACHE,JSON.stringify(estado,null,2));
}}));
// mesmo formato do dados.json publicado no GitHub Pages
app.get('/dados.json', (_req, res) => res.json(montarPayload(estado.escaloes, estado.atualizadoEm)));
app.use(express.static(path.join(ROOT, 'public')));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Ecrã em http://localhost:${port}`));

atualizar().catch(console.error);
setInterval(() => atualizar().catch(console.error), (lerConfig().refreshMinutes || 30) * 60 * 1000);
