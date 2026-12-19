import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { userMessage } from '@/lib/errors';
import { useAuth } from '@/app/AuthProvider';
import { Button, Field } from '@/components/ui';

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="brand"><span className="brand-mark">T3</span><div><strong>GMAO TSP3</strong><small>Électricité & Instrumentation</small></div></div>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function LoginPage() {
  const { session } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) { setError(userMessage(error)); return; }
    nav('/');
  }
  return (
    <AuthShell title="Connexion">
      <form onSubmit={submit} className="stack">
        <Field label="Email professionnel" required><input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
        <Field label="Mot de passe" required><input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></Field>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <Button type="submit" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</Button>
        <Link to="/mot-de-passe-oublie" className="small">Mot de passe oublié ?</Link>
        <p className="small muted">Les comptes sont créés par un administrateur GMAO.</p>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}nouveau-mot-de-passe` });
    if (error) setError(userMessage(error)); else setSent(true);
  }
  return (
    <AuthShell title="Réinitialiser le mot de passe">
      {sent ? <p>Si un compte existe pour cette adresse, un lien de réinitialisation a été envoyé.</p> : (
        <form onSubmit={submit} className="stack">
          <Field label="Email professionnel" required><input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
          {error && <div className="alert alert-danger">{error}</div>}
          <Button type="submit">Envoyer le lien</Button>
        </form>
      )}
      <Link to="/connexion" className="small">Retour à la connexion</Link>
    </AuthShell>
  );
}

export function UpdatePasswordPage() {
  const nav = useNavigate();
  const [p1, setP1] = useState(''); const [p2, setP2] = useState('');
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null);
    if (p1.length < 10) { setError('10 caractères minimum (majuscule, minuscule et chiffre).'); return; }
    if (p1 !== p2) { setError('Les deux mots de passe diffèrent.'); return; }
    const { error } = await supabase.auth.updateUser({ password: p1 });
    if (error) setError(userMessage(error)); else nav('/');
  }
  return (
    <AuthShell title="Définir un nouveau mot de passe">
      <form onSubmit={submit} className="stack">
        <Field label="Nouveau mot de passe" required hint="10 caractères minimum, avec majuscule, minuscule et chiffre"><input type="password" autoComplete="new-password" value={p1} onChange={e => setP1(e.target.value)} /></Field>
        <Field label="Confirmation" required><input type="password" autoComplete="new-password" value={p2} onChange={e => setP2(e.target.value)} /></Field>
        {error && <div className="alert alert-danger">{error}</div>}
        <Button type="submit">Enregistrer</Button>
      </form>
    </AuthShell>
  );
}
