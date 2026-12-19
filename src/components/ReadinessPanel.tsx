import type { Readiness } from '@/lib/readiness';

const CATS: [string, string][] = [
  ['identite', 'Identité du travail'], ['equipement', 'Équipement et localisation'], ['operations', 'Description et opérations'],
  ['acceptation', 'Critère d’acceptation'], ['ressources', 'Durée et ressources'], ['pieces', 'Pièces et outils'],
  ['prerequis', 'Prérequis'], ['loto', 'LOTO / autorisations'], ['affectation', 'Affectation et planning'],
];

export function ReadinessPanel({ r, title = 'Préparation du travail', source }: { r: Readiness & { infos?: { msg: string }[] }; title?: string; source?: string }) {
  const bad = new Set(r.blocking.map(b => b.cat));
  const warn = new Set(r.warnings.map(b => b.cat));
  return (
    <div className="readiness">
      <div className="readiness-head">
        <h3>{title}</h3>
        <div className={`score ${r.ready ? 'ok' : 'ko'}`} aria-label={`Score ${r.score} sur 100`}>{r.score}<small>/100</small></div>
      </div>
      <p className={`small ${r.ready ? 'ok-text' : 'ko-text'}`}>{r.ready ? 'Aucun blocage : le travail peut être validé et diffusé.' : `${r.blocking.length} blocage(s) : diffusion impossible.`}</p>
      <ul className="readiness-cats">
        {CATS.map(([k, l]) => <li key={k} className={bad.has(k) ? 'ko' : warn.has(k) ? 'warn' : 'ok'}>{l}</li>)}
      </ul>
      {r.blocking.length > 0 && <ul className="issues ko">{r.blocking.map((b, i) => <li key={i}>⛔ {b.msg}</li>)}</ul>}
      {r.warnings.length > 0 && <ul className="issues warn">{r.warnings.map((b, i) => <li key={i}>⚠ {b.msg}</li>)}</ul>}
      {r.infos && r.infos.length > 0 && <ul className="issues info">{r.infos.map((b, i) => <li key={i}>ℹ {b.msg}</li>)}</ul>}
      <p className="small muted">Le score est une aide : il ne remplace ni les exigences de sécurité ni la validation humaine.{source ? ` (${source})` : ''}</p>
    </div>
  );
}
