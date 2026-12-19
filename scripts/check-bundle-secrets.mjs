// Vérifie qu'aucune clé secrète n'est incluse dans le bundle frontend (test F5).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = process.argv[2] ?? 'dist';
const patterns = [
  { name: 'clé secrète Supabase (sb_secret_)', re: /sb_secret_[A-Za-z0-9_-]{10,}/ },
  { name: 'JWT service_role', re: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]*c2VydmljZV9yb2xl[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+/ },
  { name: 'mot "service_role" dans une clé', re: /SERVICE_ROLE_KEY\s*[:=]\s*["'][^"']+["']/ },
  { name: 'chaîne de connexion PostgreSQL', re: /postgres(ql)?:\/\/[^\s"']+:[^\s"']+@/ },
  { name: 'clé privée', re: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/ },
];
const files = [];
const walk = d => readdirSync(d).forEach(f => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); });
try { walk(DIST); } catch { console.error(`Dossier ${DIST} introuvable : lancer « npm run build » d'abord.`); process.exit(2); }
let bad = 0;
for (const f of files.filter(f => /\.(js|html|css|json|map|webmanifest)$/.test(f))) {
  const s = readFileSync(f, 'utf8');
  for (const p of patterns) if (p.re.test(s)) { console.error(`✖ ${p.name} trouvé dans ${f}`); bad++; }
}
if (bad) process.exit(1);
console.log(`✔ Aucun secret détecté dans ${files.length} fichier(s) de ${DIST}`);
