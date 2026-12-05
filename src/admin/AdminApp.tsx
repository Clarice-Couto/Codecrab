import { useEffect, useState } from 'preact/hooks';
import { activeStages, STAGE_COLORS, type Stage, type StageColor } from '@shared/progress';
import { maskPhoneBR } from '@shared/validation';
import { apiJson } from '../lib/api';
import { useStages } from '../lib/stages';
import { onLinkClick } from '../router';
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
        <a class="btn btn--ghost btn--small" href="/f" onClick={onLinkClick}>
          ← marcar
        </a>
        <a class="btn btn--ghost btn--small" href="/" onClick={onLinkClick}>
          trilha
        </a>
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
      {tab === 'live' && <Live founder={founder} />}
      {tab === 'stages' && <StagesEditor founder={founder} />}
      {tab === 'export' && <Export founder={founder} />}
      {tab === 'lgpd' && <Lgpd founder={founder} />}
    </main>
  );
}

// ---------------------------------------------------------------- Ao vivo

interface LiveStats {
  stages: Stage[];
  total: number;
  started: number;
  aptos: number;
  perStage: Record<string, number>;
  perFounder: [string, number][];
  undone: number;
}

function Live({ founder }: { founder: Founder }) {
  const [stats, setStats] = useState<LiveStats | null>(null);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const res = await apiJson<LiveStats>('/api/admin?action=live', { token: founder.token });
        if (alive) setStats(res);
      } catch {
        /* mantém últimos números */
      } finally {
        if (alive) timer = setTimeout(load, 8000);
      }
    };
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [founder.token]);

  if (!stats) return <p class="mono">carregando números…</p>;
  const active = activeStages(stats.stages);
  const max = Math.max(1, ...active.map((s) => stats.perStage[s.id] ?? 0));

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
        {active.map((s, i) => {
          const n = stats.perStage[s.id] ?? 0;
          return (
            <li key={s.id}>
              <span class="bars__label">
                <span class="mono">{String(i + 1).padStart(2, '0')}</span> {s.name}
              </span>
              <span class="bars__track">
                <span class={`bars__fill bars__fill--${s.color}`} style={{ width: `${(n / max) * 100}%` }} />
              </span>
              <span class="mono bars__n">{n}</span>
            </li>
          );
        })}
      </ul>

      <h2>
        Marcações <b>por founder</b>
      </h2>
      <ul class="bars">
        {stats.perFounder.map(([name, n]) => (
          <li key={name}>
            <span class="bars__label">{name}</span>
            <span class="mono bars__n">{n}</span>
          </li>
        ))}
        {stats.perFounder.length === 0 && <li class="muted">Nenhuma marcação ainda.</li>}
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
      await apiJson('/api/stages', {
        method: 'PUT',
        token: founder.token,
        body: JSON.stringify({ stages }),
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

const phoneOut = (p?: string) => (p ? maskPhoneBR(p.replace(/^\+55/, '')) : '');
const toDate = (v?: string | null) => (v ? new Date(v) : null);

function stamp() {
  return formatRecife(new Date()).replace(/[/: ]/g, '-');
}

interface ExportRow {
  name: string;
  email: string;
  phone: string;
  code: string;
  optIn: boolean;
  optInAt: string | null;
  createdAt: string;
  consentVersion: string;
  dates: Record<string, string>;
}

function Export({ founder }: { founder: Founder }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function fetchExport() {
    const res = await apiJson<{ stages: Stage[]; rows: ExportRow[] }>('/api/admin?action=export', { token: founder.token });
    return {
      ids: activeStages(res.stages).map((s) => s.id),
      rows: res.rows.map((r) => ({
        ...r,
        dateMap: Object.fromEntries(Object.entries(r.dates).map(([k, v]) => [k, new Date(v)])),
      })),
    };
  }

  async function exportAptos() {
    setBusy('aptos');
    setMsg(null);
    try {
      const { ids, rows } = await fetchExport();
      const out = rows
        .map((p) => ({ p, at: completedAt(p.dateMap, ids) }))
        .filter((r) => r.at)
        .sort((a, b) => a.at!.getTime() - b.at!.getTime())
        .map(({ p, at }) => [p.name, p.email, phoneOut(p.phone), p.code, formatRecife(at), formatRecife(toDate(p.createdAt)), p.optIn ? 'sim' : 'não']);
      download(`crab-quest-aptos-${stamp()}.csv`, toCsv(['nome', 'email', 'telefone', 'codigo', 'concluiu_em', 'cadastrou_em', 'opt_in'], out));
      setMsg(`${out.length} apto(s) exportado(s).`);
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
      const { rows } = await fetchExport();
      const out = rows
        .filter((p) => p.optIn)
        .map((p) => [p.name, p.email, phoneOut(p.phone), formatRecife(toDate(p.optInAt)), p.consentVersion]);
      download(`crab-quest-optin-${stamp()}.csv`, toCsv(['nome', 'email', 'telefone', 'opt_in_em', 'versao_politica'], out));
      setMsg(`${out.length} contato(s) com opt-in exportado(s).`);
    } catch {
      setMsg('Falhou. Precisa de internet para exportar.');
    } finally {
      setBusy(null);
    }
  }

  async function exportAll() {
    setBusy('all');
    setMsg(null);
    try {
      const { ids, rows } = await fetchExport();
      const out = rows.map((p) => {
        const doneCount = ids.filter((id) => p.dateMap[id]).length;
        const at = completedAt(p.dateMap, ids);
        return [
          p.name,
          p.email,
          phoneOut(p.phone),
          p.code,
          doneCount,
          ids.length,
          at ? 'sim' : 'não',
          formatRecife(at),
          formatRecife(toDate(p.createdAt)),
          p.optIn ? 'sim' : 'não',
          p.consentVersion,
        ];
      });
      download(
        `crab-quest-todos-${stamp()}.csv`,
        toCsv(['nome', 'email', 'telefone', 'codigo', 'etapas_concluidas', 'total_etapas', 'apto', 'concluiu_em', 'cadastrou_em', 'opt_in', 'versao_politica'], out),
      );
      setMsg(`${out.length} inscrito(s) exportado(s).`);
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
        <button class="btn btn--primary" onClick={exportAptos} disabled={!!busy}>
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
      <div class="bubble stack">
        <h2>
          Backup <b>completo</b>
        </h2>
        <p>Todos os inscritos, com progresso na trilha, contato e opt-in. Para guardar o histórico do evento.</p>
        <button class="btn" onClick={exportAll} disabled={!!busy}>
          {busy === 'all' ? 'Gerando…' : 'Baixar CSV completo'}
        </button>
      </div>
      {msg && <div class="notice notice--info">{msg}</div>}
      <p class="mono muted">{'// o arquivo tem dados pessoais: não compartilhe fora da CodeCrab'}</p>
    </section>
  );
}

// ---------------------------------------------------------------- LGPD

function Lgpd({ founder }: { founder: Founder }) {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'idle' | 'confirm' | 'busy'>('idle');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function run() {
    setStep('busy');
    try {
      await apiJson('/api/admin', {
        method: 'POST',
        token: founder.token,
        body: JSON.stringify({ action: 'delete', email }),
      });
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
      <p>Apaga cadastro, código e etapas da pessoa. Não tem volta, e ela sai do sorteio.</p>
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
