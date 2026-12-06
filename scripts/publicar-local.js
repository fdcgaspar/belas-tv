// Recolhe neste Mac e publica uma branch independente, sem alterar a árvore de trabalho.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const lock = path.join(root, 'data', 'publicacao.lock');
const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
function executar(cmd, args, cwd = root) {
  return execFileSync(cmd, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 180000 });
}
function identidade(campo, formato) {
  try { return executar('git', ['config', campo]).trim(); }
  catch { return executar('git', ['log', '-1', `--format=${formato}`]).trim(); }
}
fs.mkdirSync(path.dirname(lock), { recursive: true });
try { fs.writeFileSync(lock, String(process.pid), { flag: 'wx' }); }
catch (err) {
  if (err.code !== 'EEXIST') throw err;
  const pid = Number(fs.readFileSync(lock, 'utf8'));
  try { process.kill(pid, 0); console.log('Já existe uma publicação em curso.'); process.exit(0); }
  catch (e) { if (e.code !== 'ESRCH') throw e; }
  fs.writeFileSync(lock, String(process.pid));
}
let temp;
try {
  const pendentes = executar('git', ['status', '--porcelain', '--untracked-files=normal', '--', 'public', 'admin', 'server.js', 'config.json', 'classificacoes.json', 'avisos.json', 'lib', 'sources', 'scripts', '.github', 'package.json', 'package-lock.json']).trim();
  if (pendentes) throw new Error('Publicação suspensa: existem alterações locais por guardar num commit autorizado.');
  const remote = executar('git', ['remote', 'get-url', 'origin']).trim();
  const nome = identidade('user.name', '%an');
  const email = identidade('user.email', '%ae');
  console.log(executar(process.execPath, [path.join(__dirname, 'gerar-qrcodes.js')]));
  console.log(executar(process.execPath, [path.join(__dirname, 'gerar-dados.js')]));
  temp = fs.mkdtempSync(path.join(os.tmpdir(), 'belas-tv-publicar-'));
  executar('git', ['init', '-b', 'gh-pages'], temp);
  executar('git', ['remote', 'add', 'origin', remote], temp);
  if (executar('git', ['ls-remote', '--heads', 'origin', 'gh-pages']).trim()) {
    executar('git', ['fetch', '--depth=1', 'origin', 'gh-pages'], temp);
    executar('git', ['reset', '--hard', 'FETCH_HEAD'], temp);
  }
  for (const f of fs.readdirSync(temp)) if (f !== '.git') fs.rmSync(path.join(temp, f), { recursive: true, force: true });
  fs.cpSync(path.join(root, 'public'), temp, { recursive: true, filter: src => path.basename(src) !== '.DS_Store' });
  const workflow = path.join(temp, '.github', 'workflows');
  fs.mkdirSync(workflow, { recursive: true });
  fs.copyFileSync(path.join(root, '.github', 'workflows', 'publicar.yml'), path.join(workflow, 'publicar.yml'));
  fs.writeFileSync(path.join(temp, '.nojekyll'), '');
  executar('git', ['add', '--all'], temp);
  if (!executar('git', ['status', '--porcelain'], temp).trim()) console.log('Site já atualizado.');
  else {
    executar('git', ['-c', `user.name=${nome}`, '-c', `user.email=${email}`, 'commit', '-m', 'Atualizar ecrã e dados recolhidos no Mac'], temp);
    executar('git', ['push', 'origin', 'HEAD:refs/heads/gh-pages'], temp);
    console.log('Publicação enviada para o GitHub Pages.');
  }
} catch (err) {
  console.error(err.stderr?.toString() || err.message);
  process.exitCode = 1;
} finally {
  if (temp) fs.rmSync(temp, { recursive: true, force: true });
  fs.rmSync(lock, { force: true });
}
