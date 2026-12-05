const { scrapeEscalao } = require('./scraper');
const { escalaoDaApi } = require('./api');

// "fonte" em config.json: "scraper" (por omissão) ou "api"
function obterEscalao(escalao, config) {
  return config.fonte === 'api' ? escalaoDaApi(escalao, config) : scrapeEscalao(escalao);
}

module.exports = { obterEscalao };
