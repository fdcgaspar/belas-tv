// Cliente da API oficial do zerozero (https://api.zerozero.pt). NÃO está em uso: ativar com "fonte": "api" no config.json.
// Atenção: a documentação pública só mostra GET /v0/teamInfo/{id}?key=... e /v0/playerInfo/{id}.
// Os caminhos de jogos/classificação abaixo são suposições, configuráveis em config.json ("api.endpoints"),
// e os campos mapeados em normalizar* têm de ser validados com a documentação/chave reais.

const BASE = 'https://api.zerozero.pt/v0';

const DEFAULT_ENDPOINTS = {
  fixtures: '/teamFixtures/{teamId}',
  results: '/teamResults/{teamId}',
  standings: '/teamStandings/{teamId}',
};

async function chamar(caminho, chave) {
  const res = await fetch(`${BASE}${caminho}?key=${encodeURIComponent(chave)}`);
  if (!res.ok) throw new Error(`zerozero API ${caminho} -> HTTP ${res.status}`);
  return res.json();
}

const lista = (d) => (Array.isArray(d) ? d : d?.data ?? d?.items ?? []);
const pick = (o, ...ks) => ks.map((k) => o?.[k]).find((v) => v !== undefined && v !== null);

function dataCurta(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function normalizarJogo(j) {
  const quando = pick(j, 'date', 'datetime', 'kickoff');
  return {
    data: quando ? dataCurta(quando) : '',
    hora: quando && /T|\d:\d/.test(quando) ? new Date(quando).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : pick(j, 'time') ?? '',
    casa: pick(j, 'home_team', 'homeTeam', 'home') ?? '',
    fora: pick(j, 'away_team', 'awayTeam', 'away') ?? '',
    resultado: pick(j, 'result', 'score') ?? undefined,
  };
}

function normalizarLinha(l, i) {
  return {
    pos: pick(l, 'position', 'pos') ?? i + 1,
    equipa: pick(l, 'team', 'team_name', 'name') ?? '',
    pts: pick(l, 'points', 'pts') ?? 0,
    j: pick(l, 'played', 'games') ?? 0,
    v: pick(l, 'wins', 'won') ?? 0,
    e: pick(l, 'draws', 'drawn') ?? 0,
    d: pick(l, 'losses', 'lost') ?? 0,
    gm: pick(l, 'goals_for', 'gf') ?? 0,
    gs: pick(l, 'goals_against', 'ga') ?? 0,
    dg: String(pick(l, 'goal_difference', 'gd') ?? ''),
  };
}

async function escalaoDaApi(escalao, config) {
  const chave = process.env.ZEROZERO_API_KEY || config.api?.key;
  if (!chave) throw new Error('Falta a chave da API (ZEROZERO_API_KEY)');
  if (!escalao.zerozeroTeamId) throw new Error(`[${escalao.nome}] falta "zerozeroTeamId"`);
  const ep = { ...DEFAULT_ENDPOINTS, ...config.api?.endpoints };
  const rota = (k) => ep[k].replace('{teamId}', escalao.zerozeroTeamId);

  const [fx, rs, st] = await Promise.all([
    chamar(rota('fixtures'), chave), chamar(rota('results'), chave), chamar(rota('standings'), chave),
  ]);
  return {
    nome: escalao.nome,
    competicao: pick(st, 'competition', 'competition_name') ?? '',
    classificacao: lista(st?.standings ?? st).map(normalizarLinha),
    resultados: lista(rs).map(normalizarJogo),
    proximos: lista(fx).map(normalizarJogo),
  };
}

module.exports = { escalaoDaApi };
