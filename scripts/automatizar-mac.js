const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
if (process.platform !== 'darwin') throw new Error('Este agendamento destina-se ao macOS.');
const root = path.join(__dirname, '..');
const label = 'pt.cdbelas.tv.publicar';
const destino = path.join(os.homedir(), 'Library', 'LaunchAgents', `${label}.plist`);
const logs = path.join(root, 'data');
const xml = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
fs.mkdirSync(logs, { recursive: true });
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>${xml(process.execPath)}</string><string>${xml(path.join(__dirname, 'publicar-local.js'))}</string></array>
<key>WorkingDirectory</key><string>${xml(root)}</string>
<key>EnvironmentVariables</key><dict>
<key>PATH</key><string>${xml(path.dirname(process.execPath))}:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
<key>NODE_OPTIONS</key><string>--use-system-ca</string>
<key>GIT_TERMINAL_PROMPT</key><string>0</string>
</dict>
<key>StartInterval</key><integer>1800</integer>
<key>RunAtLoad</key><true/>
<key>StandardOutPath</key><string>${xml(path.join(logs, 'publicacao.log'))}</string>
<key>StandardErrorPath</key><string>${xml(path.join(logs, 'publicacao-erros.log'))}</string>
</dict></plist>
`);
const dominio = `gui/${process.getuid()}`;
try { execFileSync('launchctl', ['bootout', `${dominio}/${label}`], {stdio:'ignore'}); } catch {}
execFileSync('launchctl', ['bootstrap', dominio, destino]);
console.log(`Agendamento instalado: a cada 30 minutos. Logs em ${logs}`);
