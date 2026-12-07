// Generates docs/GO-LIVE.md from the single source docs/go-live.html (the interactive guide).
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync('docs/go-live.html', 'utf8');
const data = JSON.parse(/<script type="application\/json" id="data">\s*([\s\S]*?)<\/script>/.exec(html)[1]);
const md = (s) => s.replace(/<label[^>]*>\s*<input[^>]*>\s*<span>([\s\S]*?)<\/span>\s*<\/label>/g, '$1').replace(/<\/?b>/g, '**').replace(/<\/?i>/g, '_').replace(/<code>(.*?)<\/code>/g, '`$1`').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const cmd = (c, os) => { const t = c.c; if (!c.env) return t; const e = Object.entries(c.env); return os === 'win' ? e.map(([k, v]) => `$env:${k}="${v}"`).join('; ') + '; ' + t : e.map(([k, v]) => `${k}='${v}'`).join(' ') + ' ' + t; };
let o = '# PlatePing — go-live guide (prototype)\n\n> Same content as the interactive page `docs/go-live.html` (open it in a browser for tick-boxes, copy buttons and your own values filled into the commands). Goal: a public, working **prototype** in simulation mode with fictional data.\n> `{BASE}`, `{DB}`, `{SECRET}` are placeholders for your site URL, database URL and APP_SECRET.\n\n';
data.forEach((s, i) => {
  o += `## ${i + 1}. ${s.title}  _(${s.time}; ${s.tag === 'ok' ? 'rehearsed on my side' : 'needs your accounts'})_\n\n${md(s.why)}\n\n`;
  if (s.do.length) o += s.do.map((x, j) => `${j + 1}. ${md(x)}`).join('\n') + '\n\n';
  for (const c of s.cmds || []) { o += '```bash\n' + cmd(c, 'mac') + '\n```\n'; if (c.env) o += 'PowerShell:\n```powershell\n' + cmd(c, 'win') + '\n```\n'; }
  o += '\n**Checker — you should see:**\n\n' + s.check.map((x) => `- [ ] ${md(x)}`).join('\n') + '\n\n';
  if (s.fix.length) o += '**If it did not work:**\n\n' + s.fix.map((x) => `- ${md(x)}`).join('\n') + '\n\n';
});
o += '## After the prototype\n\nReal email (Resend + domain), `SIMULATION_MODE=false`, real push/SMS, Next.js 16 upgrade, private document storage, monitoring/backups, legal review, and a first pilot site in one market. See `docs/deployment.md` and `docs/security.md`. Re-run `npm run check:live` with `EXPECT_SIM=false`.\n';
writeFileSync('docs/GO-LIVE.md', o); console.log('docs/GO-LIVE.md', o.length, 'chars');
