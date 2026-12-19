import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { equipmentService } from '@/services/equipmentService';
import { Button, Card, Field, Loading, PageHeader, useToast } from '@/components/ui';
import { userMessage } from '@/lib/errors';

const EMPTY = { tag: '', name_fr: '', name_en: '', family_code: '', equipment_class: 'equipement', location_id: '', parent_id: '', manufacturer: '', model: '', serial_number: '', criticality: '', specialty: '', location_desc: '' };

export function EquipmentFormPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const sites = useQuery({ queryKey: ['sites'], queryFn: equipmentService.sites });
  const locations = useQuery({ queryKey: ['locations'], queryFn: equipmentService.locations });
  const existing = useQuery({ queryKey: ['equipment', id], queryFn: () => equipmentService.get(id!), enabled: !!id });
  const [f, setF] = useState(EMPTY);
  const [dups, setDups] = useState<{ id: string; tag: string; name: string; match: string; status: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const e = existing.data; if (!e) return;
    setF({ tag: e.tag, name_fr: e.name_fr ?? '', name_en: e.name_en ?? '', family_code: e.family_code ?? '', equipment_class: e.equipment_class ?? 'equipement',
      location_id: e.location_id ?? '', parent_id: e.parent_id ?? '', manufacturer: e.manufacturer ?? '', model: e.model ?? '', serial_number: e.serial_number ?? '',
      criticality: e.criticality ?? '', specialty: e.specialty ?? '', location_desc: e.location_desc ?? '' });
  }, [existing.data]);

  // Recherche de doublons / ressemblances pendant la saisie (aucune fusion automatique)
  useEffect(() => {
    if (f.tag.trim().length < 3) { setDups([]); return; }
    const t = window.setTimeout(() => {
      equipmentService.duplicates(f.tag, f.name_fr || undefined, id).then(r => setDups(r as never)).catch(() => setDups([]));
    }, 350);
    return () => window.clearTimeout(t);
  }, [f.tag, f.name_fr, id]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF(x => ({ ...x, [k]: e.target.value }));
  const exact = dups.filter(d => d.match !== 'ressemblance');
  const missing = [!f.location_id && 'localisation', !f.name_fr && 'désignation FR', !f.family_code && 'famille', !f.criticality && 'criticité'].filter(Boolean);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.tag.trim()) return;
    if (exact.length && !id) { toast('error', 'TAG déjà existant : ouvrez la fiche existante plutôt que de créer un doublon.'); return; }
    setBusy(true);
    const row = { tag: f.tag.trim(), name_fr: f.name_fr || null, name_en: f.name_en || null, family_code: f.family_code || null, equipment_class: f.equipment_class || null,
      location_id: f.location_id || null, parent_id: f.parent_id || null, manufacturer: f.manufacturer || null, model: f.model || null,
      serial_number: f.serial_number || null, criticality: f.criticality || null, criticality_source: f.criticality ? 'valide' : null,
      specialty: f.specialty || null, location_desc: f.location_desc || null };
    try {
      if (id && existing.data) {
        await equipmentService.update(id, existing.data.version, row);
        toast('ok', 'Équipement mis à jour'); nav(`/equipements/${id}`);
      } else {
        const created = await equipmentService.create({ ...row, site_id: sites.data![0]!.id, tag_original: f.tag.trim() });
        toast('ok', 'Équipement créé. Aucun travail n’a été généré automatiquement.'); nav(`/equipements/${created.id}`);
      }
    } catch (err) { toast('error', userMessage(err)); } finally { setBusy(false); }
  }

  if (id && existing.isLoading) return <Loading />;
  return (
    <>
      <PageHeader title={id ? `Modifier ${existing.data?.tag ?? ''}` : 'Ajouter un équipement'} subtitle="Le TAG est un identifiant métier ; l’identifiant technique (UUID) est généré automatiquement." />
      <form onSubmit={submit}>
        <Card title="Identité">
          <div className="form-grid">
            <Field label="TAG" required hint="Le TAG d’origine est conservé ; la comparaison ignore casse, espaces et séparateurs."><input value={f.tag} onChange={set('tag')} required className="mono" /></Field>
            <Field label="Classe"><select value={f.equipment_class} onChange={set('equipment_class')}>
              {['equipement', 'instrument', 'composant', 'systeme', 'infrastructure', 'document'].map(c => <option key={c} value={c}>{c}</option>)}</select></Field>
            <Field label="Désignation (FR)"><input value={f.name_fr} onChange={set('name_fr')} /></Field>
            <Field label="Désignation (EN)"><input value={f.name_en} onChange={set('name_en')} /></Field>
            <Field label="Famille (code)" hint="ex. BC, PM, FT"><input value={f.family_code} onChange={set('family_code')} /></Field>
            <Field label="Criticité" hint="Laisser vide si non validée"><select value={f.criticality} onChange={set('criticality')}><option value="">— à compléter —</option><option>A</option><option>B</option><option>C</option></select></Field>
          </div>
          {dups.length > 0 && (
            <div className={`alert ${exact.length ? 'alert-danger' : 'alert-warn'}`}>
              <strong>{exact.length ? 'TAG déjà existant' : 'Équipements ressemblants'} :</strong>
              <ul>{dups.slice(0, 6).map(d => <li key={d.id}><a href={`${import.meta.env.BASE_URL}equipements/${d.id}`} target="_blank" rel="noreferrer" className="mono">{d.tag}</a> — {d.name ?? ''} ({d.match.replace('_', ' ')}, {d.status})</li>)}</ul>
              <small>Aucune fusion n’est faite automatiquement.</small>
            </div>
          )}
        </Card>
        <Card title="Localisation et données techniques">
          <div className="form-grid">
            <Field label="Localisation (zone / sous-zone)" required={false}><select value={f.location_id} onChange={set('location_id')}><option value="">— à compléter —</option>
              {(locations.data ?? []).map(l => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}</select></Field>
            <Field label="Localisation descriptive"><input value={f.location_desc} onChange={set('location_desc')} /></Field>
            <Field label="Spécialité"><select value={f.specialty} onChange={set('specialty')}><option value="">—</option>{['Électricité', 'Instrumentation', 'Automatisme', 'Mécanique', 'Autre'].map(s => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Fabricant"><input value={f.manufacturer} onChange={set('manufacturer')} /></Field>
            <Field label="Modèle"><input value={f.model} onChange={set('model')} /></Field>
            <Field label="N° de série"><input value={f.serial_number} onChange={set('serial_number')} /></Field>
          </div>
          {missing.length > 0 && <p className="small muted">Complétude : à renseigner — {missing.join(', ')}.</p>}
        </Card>
        <div className="form-actions"><Button type="button" variant="secondary" onClick={() => nav(-1)}>Annuler</Button><Button type="submit" disabled={busy || !sites.data?.length}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button></div>
      </form>
    </>
  );
}
