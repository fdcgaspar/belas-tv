const fs = require('fs');
const path = require('path');
const { obterEscalao } = require('../sources');
const {lerAjustes,configComFontes,aplicarAjustes,lerConfigBase}=require('./classificacoes');

const ROOT = path.join(__dirname, '..');
const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };

const lerConfig = () => configComFontes(lerConfigBase(ROOT),lerAjustes(ROOT));

// Recolhe os dados de todos os escalões. Se um falhar, reutiliza o último valor bom (`anteriores`).
async function recolher(anteriores = []) {
  const config = lerConfig();
  const antes = new Map(anteriores.map((e) => [e.nome, e]));
  const escaloes = [];
  for (const esc of config.escaloes) {
    try {
      escaloes.push({ ...(await obterEscalao(esc, config)), edicaoOrigem:esc.edicao, atualizadoEm: new Date().toISOString() });
    } catch (err) {
      console.error(`[${esc.nome}] falhou: ${err.message}`);
      if (antes.has(esc.nome)) escaloes.push(antes.get(esc.nome));
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return escaloes;
}

// JSON completo que o ecrã consome (dados.json)
function montarPayload(escaloes, atualizadoEm) {
  const config = lerConfig();
  return {
    clube: config.clube,
    refreshMinutes: config.refreshMinutes || 30,
    slideSeconds: config.slideSeconds || 15,
    patrocinadoresSeconds: config.patrocinadoresSeconds || 8,
    avisos: readJson(path.join(ROOT, 'avisos.json'), { avisos: [] }).avisos,
    patrocinadores: readJson(path.join(ROOT, 'public', 'img', 'patrocinadores', 'index.json'), []),
    atualizadoEm,
    escaloes:aplicarAjustes(escaloes,lerAjustes(ROOT),lerConfigBase(ROOT)),
  };
}

module.exports = { recolher, montarPayload, lerConfig, readJson };
