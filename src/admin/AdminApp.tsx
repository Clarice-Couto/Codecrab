import { collection, doc, getDocs, onSnapshot, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { activeStages, STAGE_COLORS, type Stage, type StageColor } from '@shared/progress';
import { maskPhoneBR } from '@shared/validation';
import { db, functions } from '../lib/firebase';
import type { Mark } from '../lib/marks';
import { useStages } from '../lib/stages';
import { Gate } from '../founder/Gate';
import type { Founder } from '../founder/useFounder';
import { completedAt, download, formatRecife, toCsv } from './csv';

type Tab = 'live' | 'stages' | 'export' | 'lgpd';

export default function AdminApp() {
  return <Gate title="Admin">{(founder, logout) => <Admin founder={founder} onLogout={logout} />}</Gate>;
}

function Admin({ founder, onLogout }: { founder: Founder; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('live');
  const tabs: [Tab, string][] = [
    ['live', 'Ao vivo'],
    ['stages', 'Etapas'],
    ['export', 'Exportar'],
    ['lgpd', 'LGPD'],
  ];
  return (
    <main class="screen admin">
      <div class="topbar">
        <span class="pill pill--dark">{'// crab quest admin'}</span>
        <span class="mono topbar__who">{founder.name}</span>
        <button class="btn btn--ghost btn--small" onClick={onLogout}>
          sair
        </button>
      </div>
      <nav class="tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} class={`tab ${tab === id ? 'is-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      {tab === 'live' && <Live />}
      {tab === 'stages' && <StagesEditor founder={founder} />}
      {tab === 'export' && <Export />}
      {tab === 'lgpd' && <Lgpd />}
    </main>
  );
}

// ---------------------------------------------------------------- Ao vivo

interface CodeDoc {
  pid: string;
  firstName: string;
  done?: Record<string, Timestamp>;
}

function useLive() {
  const [codes, setCodes] = useState<CodeDoc[] | null>(null);
  const [marks, setMarks] = useState<Mark[] | null>(null);
  useEffect(() => onSnapshot(collection(db, 'codes'), (s) => setCodes(s.docs.map((d) => d.data() as CodeDoc)), () => {}), []);
  useEffect(() => onSnapshot(collection(db, 'marks'), (s) => setMarks(s.docs.map((d) => d.data() as Mark)), () => {}), []);
  return { codes, marks };
}

function Live() {
  const stages = useStages();
  const { codes, marks } = useLive();
  const active = stages ? activeStages(stages) : [];

  const stats = useMemo(() => {
    if (!codes || !marks) return null;
    const ids = active.map((s) => s.id);
    const perStage = new Map(ids.map((id) => [id, 0]));
    let aptos = 0;
    let started = 0;
    for (const c of codes) {
      const done = Object.keys(c.done ?? {});
      if (done.length) started++;
      done.forEach((id) => perStage.has(id) && perStage.set(id, perStage.get(id)! + 1));
      if (ids.length && ids.every((id) => c.done?.[id])) aptos++;
    }
    const perFounder = new Map<string, number>();
    for (const m of marks) if (!m.undone) perFounder.set(m.byName || m.by, (perFounder.get(m.byName || m.by) ?? 0) + 1);
    return { total: codes.length, aptos, started, perStage, perFounder, undone: marks.filter((m) => m.undone).length };
  }, [codes, marks, stages]);

  if (!stats || !stages) return <p class="mono">carregando números…</p>;
  const max = Math.max(1, ...stats.perStage.values());

  return (
    <section class="stack">
      <div class="kpis">
        <Kpi label="cadastros" value={stats.total} />
        <Kpi label="começaram a trilha" value={stats.started} />
        <Kpi label="aptos ao sorteio" value={stats.aptos} accent />
      </div>

      <h2>
        Conclusões <b>por etapa</b>
      </h2>
      <ul class="bars">
        {active.map((s, i) => (
          <li key={s.id}>
            <span class="bars__label">
              <span class="mono">{String(i + 1).padStart(2, '0')}</span> {s.name}
            </span>
            <span class="bars__track">
              <span class={`bars__fill bars__fill--${s.color}`} style={{ width: `${(stats.perStage.get(s.id)! / max) * 100}%` }} />
            </span>
            <span class="mono bars__n">{stats.perStage.get(s.id)}</span>
          </li>
        ))}
      </ul>

      <h2>
        Marcações <b>por founder</b>
      </h2>
      <ul class="bars">
        {[...stats.perFounder.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([name, n]) => (
            <li key={name}>
              <span class="bars__label">{name}</span>
              <span class="mono bars__n">{n}</span>
            </li>
          ))}
        {stats.perFounder.size === 0 && <li class="muted">Nenhuma marcação ainda.</li>}
      </ul>
      <p class="mono muted">{stats.undone} marcação(ões) desfeita(s)</p>
    </section>
  );
}

function Kpi({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div class={`kpi ${accent ? 'kpi--accent' : ''}`}>
      <span class="kpi__value">{value.toLocaleString('pt-BR')}</span>
      <span class="mono kpi__label">{label}</span>
    </div>
  );
}

// ---------------------------------------------------------------- Etapas

function StagesEditor({ founder }: { founder: Founder }) {
  const remote = useStages();
  const [draft, setDraft] = useState<Stage[] | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (remote && !draft) setDraft([...remote].sort((a, b) => a.order - b.order));
  }, [remote]);

  if (!draft) return <p class="mono">carregando etapas…</p>;
  const dirty = JSON.stringify(draft) !== JSON.stringify([...(remote ?? [])].sort((a, b) => a.order - b.order));

  const update = (i: number, patch: Partial<Stage>) => setDraft(draft.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= draft.length) return;
    const next = [...draft];
    [next[i], next[j]] = [next[j], next[i]];
    setDraft(next);
  };
  const add = () =>
    setDraft([
      ...draft,
      { id: `etapa-${Date.now().toString(36)}`, name: 'Nova etapa', order: draft.length + 1, active: false, color: STAGE_COLORS[draft.length % 4] },
    ]);

  async function save() {
    const stages = draft!.map((s, i) => ({ ...s, name: s.name.trim() || `Etapa ${i + 1}`, order: i + 1 }));
    setBusy(true);
    setMsg(null);
    try {
      await setDoc(doc(db, 'config', 'stages'), {
        stages,
        activeIds: stages.filter((s) => s.active).map((s) => s.id),
        updatedAt: serverTimestamp(),
        updatedBy: founder.email,
      });
      setDraft(stages);
      setMsg({ kind: 'ok', text: 'Etapas salvas. Participantes e painéis já veem a mudança.' });
    } catch {
      setMsg({ kind: 'error', text: 'Não salvou. Confere a conexão e tenta de novo.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section class="stack">
      <p>
        Renomear e reordenar não afeta quem já concluiu. <b>Apto = concluiu todas as etapas ativas</b>: ativar uma etapa nova
        tira o apto de quem ainda não passou nela.
      </p>
      <ol class="stage-edit">
        {draft.map((s, i) => (
          <li key={s.id} class={s.active ? '' : 'is-off'}>
            <span class="mono">{String(i + 1).padStart(2, '0')}</span>
            <input class="field__input" value={s.name} aria-label={`Nome da etapa ${i + 1}`} onInput={(e) => update(i, { name: e.currentTarget.value })} />
            <select class="field__input" value={s.color} aria-label="Cor" onChange={(e) => update(i, { color: e.currentTarget.value as StageColor })}>
              <option value="blue">azul</option>
              <option value="red">vermelho</option>
              <option value="yellow">amarelo</option>
              <option value="green">verde</option>
            </select>
            <label class="check">
              <input type="checkbox" checked={s.active} onChange={(e) => update(i, { active: e.currentTarget.checked })} /> ativa
            </label>
            <span class="row">
              <button class="btn btn--small" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir">
                ↑
              </button>
              <button class="btn btn--small" onClick={() => move(i, 1)} disabled={i === draft.length - 1} aria-label="Descer">
                ↓
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div class="row">
        <button class="btn" onClick={add}>
          + Nova etapa
        </button>
        <button class="btn btn--primary" onClick={save} disabled={!dirty || busy}>
          {busy ? 'Salvando…' : 'Salvar etapas'}
        </button>
        {dirty && (
          <button class="btn btn--ghost" onClick={() => setDraft([...(remote ?? [])].sort((a, b) => a.order - b.order))}>
            descartar
          </button>
        )}
      </div>
      {msg && <div class={`notice notice--${msg.kind}`}>{msg.text}</div>}
    </section>
  );
}

// ---------------------------------------------------------------- Exportar

/** "+5581966665555" → "(81) 96666-5555" (o "+" viraria fórmula no Excel). */
const phoneOut = (p?: string) => (p ? maskPhoneBR(p.replace(/^\+55/, '')) : '');

function stamp() {
  return formatRecife(new Date()).replace(/[/: ]/g, '-');
}

function Export() {
  const stages = useStages();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [ps, cs] = await Promise.all([getDocs(collection(db, 'participants')), getDocs(collection(db, 'codes'))]);
    const done = new Map(cs.docs.map((d) => [d.id, (d.get('done') ?? {}) as Record<string, Timestamp>]));
    return ps.docs.map((d) => {
      const p = d.data();
      const dates = Object.fromEntries(Object.entries(done.get(p.code) ?? {}).map(([k, v]) => [k, v.toDate()]));
      return { ...p, dates } as Record<string, any>;
    });
  }

  async function exportAptos() {
    setBusy('aptos');
    setMsg(null);
    try {
      const ids = activeStages(stages ?? []).map((s) => s.id);
      const rows = (await load())
        .map((p) => ({ p, at: completedAt(p.dates, ids) }))
        .filter((r) => r.at)
        .sort((a, b) => a.at!.getTime() - b.at!.getTime())
        .map(({ p, at }) => [p.name, p.email, phoneOut(p.phone), p.code, formatRecife(at), formatRecife(p.createdAt?.toDate()), p.optIn ? 'sim' : 'não']);
      download(`crab-quest-aptos-${stamp()}.csv`, toCsv(['nome', 'email', 'telefone', 'codigo', 'concluiu_em', 'cadastrou_em', 'opt_in'], rows));
      setMsg(`${rows.length} apto(s) exportado(s).`);
    } catch {
      setMsg('Falhou. Precisa de internet para exportar.');
    } finally {
      setBusy(null);
    }
  }

  async function exportOptIn() {
    setBusy('optin');
    setMsg(null);
    try {
      const rows = (await load())
        .filter((p) => p.optIn)
        
        .map((p) => [p.name, p.email, phoneOut(p.phone), formatRecife(p.optInAt?.toDate()), p.consentVersion]);
      download(`crab-quest-optin-${stamp()}.csv`, toCsv(['nome', 'email', 'telefone', 'opt_in_em', 'versao_politica'], rows));
      setMsg(`${rows.length} contato(s) com opt-in exportado(s).`);
    } catch {
      setMsg('Falhou. Precisa de internet para exportar.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section class="stack">
      <div class="bubble bubble--green stack">
        <h2>
          Lista de <b>aptos</b>
        </h2>
        <p>Quem concluiu todas as etapas ativas, com data e hora da conclusão (horário de Recife). Para o sorteio.</p>
        <button class="btn btn--primary" onClick={exportAptos} disabled={!!busy || !stages}>
          {busy === 'aptos' ? 'Gerando…' : 'Baixar CSV de aptos'}
        </button>
      </div>
      <div class="bubble bubble--blue stack">
        <h2>
          Quem quer <b>novidades</b>
        </h2>
        <p>Só quem marcou o opt-in, com data e hora do aceite. Usar apenas para comunicação da CodeCrab.</p>
        <button class="btn btn--primary" onClick={exportOptIn} disabled={!!busy}>
          {busy === 'optin' ? 'Gerando…' : 'Baixar CSV de opt-in'}
        </button>
      </div>
      {msg && <div class="notice notice--info">{msg}</div>}
      <p class="mono muted">{'// o arquivo tem dados pessoais: não compartilhe fora da CodeCrab'}</p>
    </section>
  );
}

// ---------------------------------------------------------------- LGPD

function Lgpd() {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function run() {
    setStep('busy');
    try {
      await httpsCallable(functions, 'deleteParticipant')({ email });
      setMsg({ kind: 'ok', text: `Dados de ${email} apagados.` });
      setEmail('');
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message || 'Não deu certo.' });
    } finally {
      setStep('idle');
    }
  }

  return (
    <section class="stack">
      <h2>
        Pedido de <b>exclusão</b>
      </h2>
      <p>Apaga cadastro, código, etapas e sessões da pessoa. Não tem volta, e ela sai do sorteio.</p>
      <input
        class="field__input"
        type="email"
        placeholder="e-mail do cadastro"
        aria-label="E-mail do cadastro"
        value={email}
        onInput={(e) => {
          setEmail(e.currentTarget.value);
          setStep('idle');
        }}
      />
      {step === 'confirm' ? (
        <div class="row">
          <button class="btn btn--danger" onClick={run}>
            Apagar de vez
          </button>
          <button class="btn btn--ghost" onClick={() => setStep('idle')}>
            cancelar
          </button>
        </div>
      ) : (
        <button class="btn" disabled={!email || step === 'busy'} onClick={() => setStep('confirm')}>
          {step === 'busy' ? 'Apagando…' : 'Apagar dados'}
        </button>
      )}
      {msg && <div class={`notice notice--${msg.kind}`}>{msg.text}</div>}
    </section>
  );
}
