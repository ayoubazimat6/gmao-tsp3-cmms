import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { workOrderService } from '@/services/workOrderService';
import { equipmentService } from '@/services/equipmentService';
import { inventoryService, } from '@/services/miscService';
import { planningService } from '@/services/planningService';
import { draftReadiness } from '@/lib/readiness';
import { ReadinessPanel } from '@/components/ReadinessPanel';
import { Button, Card, Field, Loading, PageHeader, useToast } from '@/components/ui';
import { WO_TYPE_LABEL } from '@/lib/format';
import { userMessage } from '@/lib/errors';
import type { Enums } from '@/lib/supabase';

type EqLite = { id: string; tag: string; name_fr: string | null; status: string };

export function WorkOrderEditPage() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const existing = useQuery({ queryKey: ['wo', id], queryFn: () => workOrderService.get(id!), enabled: !!id });
  const templates = useQuery({ queryKey: ['templates'], queryFn: workOrderService.templates, enabled: !id });
  const teams = useQuery({ queryKey: ['teams'], queryFn: planningService.teams });
  const stock = useQuery({ queryKey: ['stock'], queryFn: inventoryService.stock });
  const preEq = sp.get('equipement');
  const preEqQ = useQuery({ queryKey: ['equipment', preEq], queryFn: () => equipmentService.get(preEq!), enabled: !!preEq && !id });

  const [title, setTitle] = useState('');
  const [woType, setWoType] = useState<Enums<'wo_type'>>('correctif');
  const [priority, setPriority] = useState<Enums<'wo_priority'>>('P3');
  const [description, setDescription] = useState('');
  const [objective, setObjective] = useState('');
  const [acceptance, setAcceptance] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [duration, setDuration] = useState('');
  const [people, setPeople] = useState('');
  const [tools, setTools] = useState('');
  const [documents, setDocuments] = useState('');
  const [prereq, setPrereq] = useState('');
  const [conditions, setConditions] = useState('');
  const [loto, setLoto] = useState(false);
  const [permit, setPermit] = useState(false);
  const [scope, setScope] = useState('');
  const [desired, setDesired] = useState('');
  const [teamId, setTeamId] = useState('');
  const [opsText, setOpsText] = useState('');
  const [equipment, setEquipment] = useState<EqLite[]>([]);
  const [parts, setParts] = useState<{ item_id: string; quantity: number }[]>([]);
  const [eqSearch, setEqSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const eqResults = useQuery({ queryKey: ['eq-pick', eqSearch], queryFn: () => equipmentService.search(eqSearch, { limit: 12 }), enabled: eqSearch.length >= 2 });

  useEffect(() => {
    const w = existing.data; if (!w) return;
    setTitle(w.title); setWoType(w.wo_type); setPriority(w.priority); setDescription(w.description ?? ''); setObjective(w.objective ?? '');
    setAcceptance(w.acceptance_criteria ?? ''); setSpecialty(w.specialty ?? ''); setDuration(w.estimated_duration_h?.toString() ?? '');
    setPeople(w.required_people?.toString() ?? ''); setTools(w.tools ?? ''); setDocuments(w.documents ?? ''); setPrereq(w.prerequisites ?? '');
    setConditions(w.site_conditions ?? ''); setLoto(w.loto_required); setPermit(w.permit_required); setScope(w.scope_justification ?? '');
    setDesired(w.desired_start ?? ''); setTeamId(w.team_id ?? '');
    setOpsText([...w.work_order_operations].sort((a, b) => a.seq - b.seq).map(o => o.description).join('\n'));
    setEquipment(w.work_order_equipment.map(x => x.equipment as EqLite).filter(Boolean));
    setParts(w.work_order_parts.filter(p => p.item_id).map(p => ({ item_id: p.item_id!, quantity: Number(p.quantity) })));
  }, [existing.data]);
  useEffect(() => { if (preEqQ.data) setEquipment([preEqQ.data as unknown as EqLite]); }, [preEqQ.data]);

  const operations = useMemo(() => opsText.split('\n').map(s => s.trim()).filter(Boolean), [opsText]);
  const readiness = draftReadiness({
    title, wo_type: woType, equipmentCount: equipment.length, scope_justification: scope, operations, acceptance_criteria: acceptance,
    estimated_duration_h: duration ? Number(duration) : null, specialty, required_people: people ? Number(people) : null, prerequisites: prereq,
    loto_required: loto, loto_status: existing.data?.loto_status ?? (loto ? 'a_preparer' : 'non_requis'), loto_reference: existing.data?.loto_reference,
  });

  async function applyTemplate(tid: string) {
    if (!tid) return;
    try {
      const newId = await workOrderService.fromTemplate(tid, equipment.map(e => e.id));
      toast('ok', 'OT créé depuis le modèle (copie indépendante du modèle)');
      nav(`/ot/${newId}/modifier`);
    } catch (e) { toast('error', userMessage(e)); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const woId = await workOrderService.save({
        wo: {
          title: title.trim(), wo_type: woType, priority, description: description || null, objective: objective || null, acceptance_criteria: acceptance || null,
          specialty: specialty || null, estimated_duration_h: duration ? Number(duration) : null, required_people: people ? Number(people) : null,
          tools: tools || null, documents: documents || null, prerequisites: prereq || null, site_conditions: conditions || null,
          loto_required: loto, ...(existing.data ? {} : { loto_status: loto ? 'a_preparer' as const : 'non_requis' as const }),
          ...(existing.data && loto && existing.data.loto_status === 'non_requis' ? { loto_status: 'a_preparer' as const } : {}),
          ...(existing.data && !loto && existing.data.loto_status !== 'valide' ? { loto_status: 'non_requis' as const } : {}),
          permit_required: permit, scope_justification: scope || null, desired_start: desired || null, team_id: teamId || null,
        },
        operations: operations.map(d => ({ description: d })),
        equipmentIds: equipment.map(x => x.id),
        parts,
      }, existing.data ? { id: existing.data.id, version: existing.data.version } : undefined);
      toast('ok', 'OT enregistré'); nav(`/ot/${woId}`);
    } catch (err) { toast('error', userMessage(err)); } finally { setBusy(false); }
  }

  if (id && existing.isLoading) return <Loading />;
  return (
    <>
      <PageHeader title={id ? `Préparer ${existing.data?.number ?? ''}` : 'Nouvel ordre de travail'} subtitle="Rédiger un travail exécutable : où, quoi, quelle action, quel résultat attendu, comment constater la fin." />
      {!id && (templates.data?.length ?? 0) > 0 && (
        <Card title="Partir d’un modèle (bibliothèque)">
          <select onChange={e => applyTemplate(e.target.value)} defaultValue="" aria-label="Modèle">
            <option value="">— Choisir un modèle —</option>
            {templates.data!.map(t => <option key={t.id} value={t.id}>{t.title} {t.content_status === 'a_valider' ? '(contenu à valider)' : ''}</option>)}
          </select>
          <p className="small muted">Le modèle est copié dans l’OT : une modification ultérieure du modèle ne change pas cet OT.</p>
        </Card>
      )}
      <form onSubmit={submit} className="wo-form">
        <div className="wo-form-main">
          <Card title="1. Identité du travail">
            <Field label="Titre" required hint="[Verbe d’action] + [élément précis] + [TAG/localisation] + [résultat attendu]. Ex. « Remplacer le fusible F2 du coffret local de G_BC_7 »">
              <input value={title} onChange={e => setTitle(e.target.value)} required />
            </Field>
            <div className="form-grid">
              <Field label="Type" required><select value={woType} onChange={e => setWoType(e.target.value as Enums<'wo_type'>)}>{Object.entries(WO_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Priorité"><select value={priority} onChange={e => setPriority(e.target.value as Enums<'wo_priority'>)}><option value="P1">P1 Urgent</option><option value="P2">P2 Haute</option><option value="P3">P3 Normale</option><option value="P4">P4 Basse</option></select></Field>
              <Field label="Spécialité" required><select value={specialty} onChange={e => setSpecialty(e.target.value)}><option value="">—</option>{['Électricité', 'Instrumentation', 'Automatisme', 'Mécanique', 'Autre'].map(s => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Date souhaitée"><input type="date" value={desired} onChange={e => setDesired(e.target.value)} /></Field>
            </div>
          </Card>
          <Card title="2. Équipement(s) et localisation">
            <div className="chips">{equipment.map(eq => (
              <span key={eq.id} className={`chip ${eq.status !== 'actif' ? 'chip-warn' : ''}`}><span className="mono">{eq.tag}</span> {eq.name_fr}
                <button type="button" aria-label={`Retirer ${eq.tag}`} onClick={() => setEquipment(x => x.filter(y => y.id !== eq.id))}>×</button></span>))}</div>
            <input placeholder="Ajouter un équipement par TAG ou désignation…" value={eqSearch} onChange={e => setEqSearch(e.target.value)} />
            {eqSearch.length >= 2 && <div className="pick-list">{(eqResults.data ?? []).filter(r => !equipment.some(x => x.id === r.id)).map(r => (
              <button type="button" key={r.id} onClick={() => { setEquipment(x => [...x, r as EqLite]); setEqSearch(''); }}><span className="mono">{r.tag}</span> {r.name_fr}</button>))}</div>}
            {['amelioration', 'autre'].includes(woType) && <Field label="Périmètre (si aucun équipement)" hint="ex. réseau d’éclairage du bâtiment X"><input value={scope} onChange={e => setScope(e.target.value)} /></Field>}
          </Card>
          <Card title="3. Description et opérations">
            <Field label="Problème constaté / objectif"><textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} /></Field>
            <Field label="Opérations à effectuer" required hint="Une action précise par ligne (quoi, où, quelle action). Évitez « vérifier », « contrôler », « maintenance » seuls.">
              <textarea rows={6} value={opsText} onChange={e => setOpsText(e.target.value)} className="mono-ish" />
            </Field>
            <Field label="Résultat attendu / critère d’acceptation" required hint="Comment constater que le travail est terminé ?"><textarea rows={2} value={acceptance} onChange={e => setAcceptance(e.target.value)} /></Field>
            <Field label="But (facultatif)"><input value={objective} onChange={e => setObjective(e.target.value)} /></Field>
          </Card>
          <Card title="4. Ressources, pièces et prérequis">
            <div className="form-grid">
              <Field label="Durée estimée (h)" required><input type="number" min="0.25" step="0.25" value={duration} onChange={e => setDuration(e.target.value)} /></Field>
              <Field label="Nombre d’exécutants"><input type="number" min="1" value={people} onChange={e => setPeople(e.target.value)} /></Field>
              <Field label="Équipe"><select value={teamId} onChange={e => setTeamId(e.target.value)}><option value="">—</option>{(teams.data ?? []).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
            </div>
            <Field label="Outillage"><input value={tools} onChange={e => setTools(e.target.value)} /></Field>
            <Field label="Documents (schémas, notices)"><input value={documents} onChange={e => setDocuments(e.target.value)} /></Field>
            <Field label="Prérequis et dépendances" hint="Indiquer « aucun » si c’est le cas"><textarea rows={2} value={prereq} onChange={e => setPrereq(e.target.value)} /></Field>
            <Field label="Conditions de mise à disposition de l’installation"><input value={conditions} onChange={e => setConditions(e.target.value)} /></Field>
            <div className="parts">
              <strong>Pièces nécessaires</strong>
              {parts.map((p, i) => {
                const it = stock.data?.find(s => s.item_id === p.item_id);
                return <div key={i} className="inline-form"><span>{it?.code} {it?.name}</span><input type="number" min="1" value={p.quantity} onChange={e => setParts(x => x.map((y, j) => j === i ? { ...y, quantity: Number(e.target.value) } : y))} style={{ width: 80 }} />
                  <span className={`small ${(it?.available ?? 0) < p.quantity ? 'ko-text' : 'muted'}`}>dispo : {it?.available ?? 0}</span>
                  <button type="button" className="icon-btn" onClick={() => setParts(x => x.filter((_, j) => j !== i))} aria-label="Retirer">×</button></div>;
              })}
              <select value="" onChange={e => e.target.value && setParts(x => [...x, { item_id: e.target.value, quantity: 1 }])} aria-label="Ajouter une pièce">
                <option value="">+ Ajouter une pièce du magasin…</option>{(stock.data ?? []).map(s => <option key={s.item_id!} value={s.item_id!}>{s.code} — {s.name} (dispo {s.available})</option>)}</select>
            </div>
          </Card>
          <Card title="5. Sécurité : consignation et autorisations">
            <label className="chk"><input type="checkbox" checked={loto} onChange={e => setLoto(e.target.checked)} /> Consignation (LOTO) requise</label>
            <label className="chk"><input type="checkbox" checked={permit} onChange={e => setPermit(e.target.checked)} /> Permis de travail requis</label>
            <p className="small muted">La validation LOTO / permis est faite sur la fiche OT par une personne habilitée, avec la référence de la procédure. Elle n’est jamais automatique.</p>
          </Card>
          <div className="form-actions"><Button type="button" variant="secondary" onClick={() => nav(-1)}>Annuler</Button><Button type="submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button></div>
        </div>
        <aside className="wo-form-side"><ReadinessPanel r={readiness} source="contrôle local ; vérification définitive par le serveur" /></aside>
      </form>
    </>
  );
}
