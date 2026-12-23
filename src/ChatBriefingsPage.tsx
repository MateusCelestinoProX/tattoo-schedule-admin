import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Film,
  Image as ImageIcon,
  MessageCircle,
  MessageSquareText,
  Paperclip,
  QrCode,
  Ruler,
  Search,
  Sparkles,
  User,
  X,
  XCircle,
} from 'lucide-react';

export type ChatStage = 'briefing_completo' | 'aguardando_pix' | 'cliente_confirmou_pagamento';

export interface ReferenceMeta {
  name: string;
  type: string;
  sizeBytes: number;
}

export interface ChatBriefingRecord {
  id: string;
  submissionId: string;
  name: string;
  age: string;
  phone: string;
  bodyPart: string;
  tattooSize: string;
  projectDetails: string;
  referenceMeta: ReferenceMeta | null;
  stage: ChatStage;
  status: string;
  pixAmount: number;
  pixKey: string;
  receivedAt: string;
  isDemo?: boolean;
}

export interface RawLeadRow {
  id: string;
  name: string;
  phone: string;
  service_name: string;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string;
  notes: string;
  source?: string;
  created_at?: string;
  payload?: Record<string, unknown> | null;
}

const STAGE_RANK: Record<ChatStage, number> = {
  briefing_completo: 1,
  aguardando_pix: 2,
  cliente_confirmou_pagamento: 3,
};

const STAGE_META: Record<ChatStage, { label: string; short: string; bg: string; color: string; border: string; dot: string }> = {
  briefing_completo: {
    label: 'Briefing completo',
    short: 'Briefing',
    bg: 'rgba(56, 189, 248, 0.16)',
    color: '#7dd3fc',
    border: 'rgba(56, 189, 248, 0.45)',
    dot: '#38bdf8',
  },
  aguardando_pix: {
    label: 'Aguardando Pix',
    short: 'Pix pendente',
    bg: 'rgba(245, 158, 11, 0.18)',
    color: '#fcd34d',
    border: 'rgba(245, 158, 11, 0.48)',
    dot: '#fbbf24',
  },
  cliente_confirmou_pagamento: {
    label: 'Pix confirmado',
    short: 'Pix pago',
    bg: 'rgba(16, 185, 129, 0.18)',
    color: '#6ee7b7',
    border: 'rgba(16, 185, 129, 0.5)',
    dot: '#34d399',
  },
};

const STATUS_META: Record<string, { label: string; bg: string; color: string; border: string }> = {
  new: { label: 'Novo', bg: 'rgba(56, 189, 248, 0.16)', color: '#7dd3fc', border: 'rgba(56, 189, 248, 0.42)' },
  pending: { label: 'Pendente', bg: 'rgba(245, 158, 11, 0.16)', color: '#fcd34d', border: 'rgba(245, 158, 11, 0.42)' },
  confirmed: { label: 'Confirmado', bg: 'rgba(16, 185, 129, 0.16)', color: '#6ee7b7', border: 'rgba(16, 185, 129, 0.46)' },
  completed: { label: 'Concluído', bg: 'rgba(139, 92, 246, 0.18)', color: '#c4b5fd', border: 'rgba(139, 92, 246, 0.48)' },
  cancelled: { label: 'Cancelado', bg: 'rgba(239, 68, 68, 0.16)', color: '#fca5a5', border: 'rgba(239, 68, 68, 0.45)' },
};

function haptic() {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(8);
  } catch {
    // ignore
  }
}

function normalizeStage(raw: unknown): ChatStage {
  const s = String(raw || '').trim();
  if (s === 'cliente_confirmou_pagamento' || s === 'aguardando_pix' || s === 'briefing_completo') {
    return s;
  }
  return 'briefing_completo';
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function formatDateTimeFull(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatPhonePretty(raw: string): string {
  const d = raw.replace(/\D+/g, '').replace(/^55/, '').slice(0, 11);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return raw;
}

export function seedDemoBriefings(): ChatBriefingRecord[] {
  const now = Date.now();
  const minAgo = (m: number) => new Date(now - m * 60 * 1000).toISOString();
  return [
    {
      id: 'chat-demo-1',
      submissionId: 'demo-sub-001',
      name: 'Gabriel Oliveira',
      age: '26',
      phone: '31996332244',
      bodyPart: 'Antebraço interno',
      tattooSize: '22cm · fechamento parcial',
      projectDetails: 'Quero um fechamento em realismo preto e cinza com rosto de leão e relógio romano esmaecendo pro pulso. Primeira tatuagem nesse braço, pele sem cicatrizes e sem cobertura.',
      referenceMeta: { name: 'ref-leao-relogio.jpg', type: 'image/jpeg', sizeBytes: 1840320 },
      stage: 'cliente_confirmou_pagamento',
      status: 'confirmed',
      pixAmount: 199,
      pixKey: '31997746853',
      receivedAt: minAgo(18),
      isDemo: true,
    },
    {
      id: 'chat-demo-2',
      submissionId: 'demo-sub-002',
      name: 'Larissa Ferreira',
      age: '23',
      phone: '31994118877',
      bodyPart: 'Costela lateral direita',
      tattooSize: '14x8cm',
      projectDetails: 'Fine line delicado com duas borboletas e ramo de lavanda subindo em curva leve. Somente traço preto bem fino, sem cor e sem sombra pesada.',
      referenceMeta: { name: 'borboletas-fineline.png', type: 'image/png', sizeBytes: 942100 },
      stage: 'aguardando_pix',
      status: 'new',
      pixAmount: 199,
      pixKey: '31997746853',
      receivedAt: minAgo(64),
      isDemo: true,
    },
    {
      id: 'chat-demo-3',
      submissionId: 'demo-sub-003',
      name: 'Thiago Martins',
      age: '31',
      phone: '31998225511',
      bodyPart: 'Costas inteiras',
      tattooSize: 'Cobertura / projeto grande',
      projectDetails: 'Blackwork geométrico cobrindo uma tribal antiga na escápula esquerda. Tenho disponibilidade para sessões longas aos sábados e quero orçamento completo do fechamento.',
      referenceMeta: { name: 'video-costas-atual.mp4', type: 'video/mp4', sizeBytes: 5420800 },
      stage: 'briefing_completo',
      status: 'new',
      pixAmount: 199,
      pixKey: '31997746853',
      receivedAt: minAgo(195),
      isDemo: true,
    },
    {
      id: 'chat-demo-4',
      submissionId: 'demo-sub-004',
      name: 'Enzo Ribeiro',
      age: '17',
      phone: '31993774422',
      bodyPart: 'Panturrilha esquerda',
      tattooSize: '16cm',
      projectDetails: 'Estilo old school preto e cinza com adaga e rosa tradicional. Minha mãe vai me acompanhar para assinar a autorização presencial.',
      referenceMeta: null,
      stage: 'briefing_completo',
      status: 'pending',
      pixAmount: 199,
      pixKey: '31997746853',
      receivedAt: minAgo(410),
      isDemo: true,
    },
  ];
}

export function extractChatBriefings(leads: RawLeadRow[], isCloudConnected: boolean): ChatBriefingRecord[] {
  if (!isCloudConnected) return seedDemoBriefings();

  const chatRows = leads.filter((l) => {
    if (l.source === 'tatuador-studio-pro-schedule') return true;
    const p = l.payload && typeof l.payload === 'object' ? l.payload : null;
    return Boolean(p && (p.source === 'tatuador-studio-pro-schedule' || p.bodyPart || p.tattooSize || p.stage));
  });

  // Deduplicate multi-stage pushes (briefing_completo -> aguardando_pix -> cliente_confirmou_pagamento)
  const grouped = new Map<string, ChatBriefingRecord>();
  for (const row of chatRows) {
    const p = (row.payload && typeof row.payload === 'object' ? row.payload : {}) as Record<string, unknown>;
    const subId = String(p.submissionId || `${row.phone.replace(/\D+/g, '')}-${row.name.trim().toLowerCase()}`);
    const stage = normalizeStage(p.stage);
    const receivedAt = String(p.receivedAt || p.updatedAt || row.created_at || new Date().toISOString());
    const refRaw = p.referenceMeta && typeof p.referenceMeta === 'object' ? (p.referenceMeta as Record<string, unknown>) : null;
    const referenceMeta: ReferenceMeta | null = refRaw && refRaw.name
      ? {
          name: String(refRaw.name),
          type: String(refRaw.type || 'application/octet-stream'),
          sizeBytes: Number(refRaw.sizeBytes || 0),
        }
      : null;

    const candidate: ChatBriefingRecord = {
      id: row.id,
      submissionId: subId,
      name: String(p.name || row.name),
      age: String(p.age || ''),
      phone: String(p.phone || row.phone),
      bodyPart: String(p.bodyPart || row.service_name || ''),
      tattooSize: String(p.tattooSize || ''),
      projectDetails: String(p.projectDetails || p.serviceDescription || row.notes || ''),
      referenceMeta,
      stage,
      status: row.status,
      pixAmount: Number(p.pixAmount || 199),
      pixKey: String(p.pixKey || '31997746853'),
      receivedAt,
    };

    const existing = grouped.get(subId);
    if (!existing) {
      grouped.set(subId, candidate);
    } else {
      const rankNew = STAGE_RANK[candidate.stage];
      const rankOld = STAGE_RANK[existing.stage];
      const isNewer = new Date(candidate.receivedAt).getTime() >= new Date(existing.receivedAt).getTime();
      if (rankNew > rankOld || (rankNew === rankOld && isNewer)) {
        grouped.set(subId, {
          ...candidate,
          referenceMeta: candidate.referenceMeta ?? existing.referenceMeta,
          projectDetails: candidate.projectDetails || existing.projectDetails,
        });
      }
    }
  }

  return Array.from(grouped.values()).sort(
    (a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()
  );
}

type FilterKey = 'all' | ChatStage | 'confirmed' | 'completed' | 'cancelled';

export function ChatBriefingsPage({
  items,
  isCloudConnected,
  isMobile,
  onUpdateStatus,
}: {
  items: ChatBriefingRecord[];
  isCloudConnected: boolean;
  isMobile: boolean;
  onUpdateStatus: (id: string, status: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(() => (items[0]?.id ?? null));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const briefing = items.filter((i) => i.stage === 'briefing_completo').length;
    const pixPending = items.filter((i) => i.stage === 'aguardando_pix').length;
    const pixPaid = items.filter((i) => i.stage === 'cliente_confirmou_pagamento').length;
    return { total: items.length, briefing, pixPending, pixPaid, revenue: pixPaid * 199 };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === 'briefing_completo' || filter === 'aguardando_pix' || filter === 'cliente_confirmou_pagamento') {
        if (it.stage !== filter) return false;
      } else if (filter !== 'all' && it.status !== filter) {
        return false;
      }
      if (!q) return true;
      return `${it.name} ${it.phone} ${it.bodyPart} ${it.tattooSize} ${it.projectDetails}`.toLowerCase().includes(q);
    });
  }, [items, filter, query]);

  const activeItem = useMemo(() => {
    if (!filtered.length) return null;
    return filtered.find((i) => i.id === selectedId) ?? filtered[0];
  }, [filtered, selectedId]);

  const buildWaUrl = (it: ChatBriefingRecord) => {
    const digits = it.phone.replace(/\D+/g, '').replace(/^55/, '');
    const first = it.name.split(' ')[0] || 'tudo bem';
    const msg = [
      `Fala ${first}! Recebi seu briefing no Ink Studio.`,
      it.bodyPart ? `Local: ${it.bodyPart}` : '',
      it.tattooSize ? `Tamanho: ${it.tattooSize}` : '',
      it.stage === 'cliente_confirmou_pagamento'
        ? 'Confirma pra mim o comprovante do Pix de R$ 199 e sua referência aqui pra já deixarmos tudo reservado!'
        : 'Vamos finalizar os detalhes e confirmar seu horário?',
    ].filter(Boolean).join('\n');
    return `https://wa.me/55${digits}?text=${encodeURIComponent(msg)}`;
  };

  const handleCopySummary = (it: ChatBriefingRecord) => {
    haptic();
    const lines = [
      `BRIEFING — INK STUDIO TATTOO`,
      `Cliente: ${it.name}${it.age ? ` (${it.age} anos)` : ''}`,
      `WhatsApp: ${formatPhonePretty(it.phone)}`,
      `Parte do corpo: ${it.bodyPart || '—'}`,
      `Tamanho: ${it.tattooSize || '—'}`,
      `Etapa: ${STAGE_META[it.stage].label}`,
      `Referência: ${it.referenceMeta ? `${it.referenceMeta.name} (${formatFileSize(it.referenceMeta.sizeBytes)})` : 'Não enviada'}`,
      `Descrição: ${it.projectDetails}`,
      `Recebido em: ${formatDateTimeFull(it.receivedAt)}`,
    ].join('\n');
    try {
      void navigator.clipboard.writeText(lines);
    } catch {
      // ignore
    }
    setCopiedId(it.id);
    window.setTimeout(() => setCopiedId((cur) => (cur === it.id ? null : cur)), 1800);
  };

  const renderDetail = (it: ChatBriefingRecord, inSheet: boolean) => {
    const st = STAGE_META[it.stage];
    const statusInfo = STATUS_META[it.status] ?? STATUS_META.new;
    const rank = STAGE_RANK[it.stage];
    const ageNum = Number(it.age);
    const isMinor = Number.isFinite(ageNum) && ageNum > 0 && ageNum < 18;
    const isVideo = Boolean(it.referenceMeta?.type.startsWith('video/'));

    return (
      <div className={`cb-detail ${inSheet ? 'is-sheet' : ''}`}>
        {inSheet && <div className="sheet-handle" aria-hidden="true" />}

        <div className="cb-detail-head">
          <div className="cb-detail-identity">
            <div className="cb-avatar-lg" style={{ borderColor: st.dot, boxShadow: `0 0 24px ${st.bg}` }}>
              {getInitials(it.name)}
            </div>
            <div className="cb-detail-title-wrap">
              <div className="cb-detail-badges">
                <span className="cb-stage-pill" style={{ background: st.bg, color: st.color, borderColor: st.border }}>
                  <span className="cb-stage-dot" style={{ background: st.dot }} />
                  {st.label}
                </span>
                <span className="status-badge" style={{ background: statusInfo.bg, color: statusInfo.color, border: `1px solid ${statusInfo.border}` }}>
                  {statusInfo.label}
                </span>
                {it.age && <span className={`cb-age-pill ${isMinor ? 'is-minor' : ''}`}>{it.age} anos</span>}
              </div>
              <h3 className="cb-detail-name">{it.name}</h3>
              <div className="cb-detail-time">
                <Clock size={12} /> Recebido em {formatDateTimeFull(it.receivedAt)}
              </div>
            </div>
          </div>
          {inSheet && (
            <button type="button" className="icon-btn" aria-label="Fechar" onClick={() => setMobileOpen(false)}>
              <X size={18} />
            </button>
          )}
        </div>

        {isMinor && (
          <div className="cb-minor-alert">
            <AlertTriangle size={15} />
            <span>Menor de 18 anos — exige autorização presencial do responsável legal.</span>
          </div>
        )}

        {/* Funnel 3-step Stepper */}
        <div className="cb-stepper" aria-label="Progresso no chat">
          {[
            { n: 1, title: 'Briefing', desc: 'Dados & arte' },
            { n: 2, title: 'Chave Pix', desc: 'Sinal R$ 199' },
            { n: 3, title: 'Pago', desc: 'Confirmado' },
          ].map((step, idx) => {
            const done = rank >= step.n;
            const current = rank === step.n;
            return (
              <div key={step.n} className={`cb-step ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}`}>
                <div className="cb-step-node">
                  {done && step.n < rank ? <Check size={12} /> : step.n}
                </div>
                <div className="cb-step-text">
                  <strong>{step.title}</strong>
                  <span>{step.desc}</span>
                </div>
                {idx < 2 && <div className={`cb-step-line ${rank > step.n ? 'is-lit' : ''}`} />}
              </div>
            );
          })}
        </div>

        {/* 4 Spec Tiles */}
        <div className="cb-specs-grid">
          <div className="cb-spec-tile">
            <div className="cb-spec-label"><User size={13} /> Parte do corpo</div>
            <div className="cb-spec-value">{it.bodyPart || 'Não informado'}</div>
          </div>
          <div className="cb-spec-tile">
            <div className="cb-spec-label"><Ruler size={13} /> Tamanho</div>
            <div className="cb-spec-value">{it.tattooSize || 'Não informado'}</div>
          </div>
          <div className="cb-spec-tile">
            <div className="cb-spec-label"><MessageCircle size={13} /> WhatsApp</div>
            <div className="cb-spec-value cb-mono">{formatPhonePretty(it.phone)}</div>
          </div>
          <div className="cb-spec-tile">
            <div className="cb-spec-label"><QrCode size={13} /> Sinal Pix</div>
            <div className="cb-spec-value cb-mono">R$ {it.pixAmount},00 <small>· {it.pixKey}</small></div>
          </div>
        </div>

        {/* Detailed Project Description */}
        <div className="cb-section-card">
          <div className="cb-section-head">
            <Sparkles size={14} />
            <span>Descrição detalhada do projeto</span>
          </div>
          <p className="cb-desc-text">{it.projectDetails || 'Nenhuma descrição informada.'}</p>
        </div>

        {/* Reference File Card */}
        <div className="cb-section-card">
          <div className="cb-section-head">
            <Paperclip size={14} />
            <span>Referência visual</span>
          </div>
          {it.referenceMeta ? (
            <div className="cb-ref-row">
              <div className="cb-ref-icon">
                {isVideo ? <Film size={18} /> : <ImageIcon size={18} />}
              </div>
              <div className="cb-ref-info">
                <strong>{it.referenceMeta.name}</strong>
                <span>{isVideo ? 'Vídeo' : 'Imagem'} · {it.referenceMeta.type} · {formatFileSize(it.referenceMeta.sizeBytes)}</span>
              </div>
              <span className="cb-ref-hint">Confirmar no WhatsApp</span>
            </div>
          ) : (
            <div className="cb-ref-empty">Cliente optou por continuar sem anexar arquivo de referência.</div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="cb-actions-bar">
          <a href={buildWaUrl(it)} target="_blank" rel="noopener noreferrer" className="btn-primary cb-wa-btn">
            <MessageCircle size={16} /> Abrir no WhatsApp
          </a>
          <button type="button" className="btn-ghost cb-copy-btn" onClick={() => handleCopySummary(it)}>
            {copiedId === it.id ? <Check size={15} /> : <Copy size={15} />}
            {copiedId === it.id ? 'Copiado!' : 'Copiar resumo'}
          </button>
        </div>
        <div className="cb-status-actions">
          <button type="button" className="btn-ghost modal-action-btn" onClick={() => void onUpdateStatus(it.id, 'confirmed')}>
            <CheckCircle2 size={14} /> Confirmar
          </button>
          <button type="button" className="btn-ghost modal-action-btn" onClick={() => void onUpdateStatus(it.id, 'completed')}>
            Concluir
          </button>
          <button type="button" className="btn-ghost modal-action-btn" onClick={() => void onUpdateStatus(it.id, 'cancelled')}>
            <XCircle size={14} /> Cancelar
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="cb-shell">
      {/* Header */}
      <div className="cb-header">
        <div className="settings-title-group">
          <div className="settings-icon-badge">
            <MessageSquareText size={18} />
          </div>
          <div>
            <h2 className="settings-title">Briefings do Chat</h2>
            <p className="settings-subtitle">
              Destino único das respostas de <code>tatuador-studio-pro-schedule/agendar</code>
            </p>
          </div>
        </div>
        <span className={`settings-sync-pill ${isCloudConnected ? 'is-cloud' : 'is-local'}`}>
          {isCloudConnected ? 'Destino único · Vercel Blob ao vivo' : 'Conectando armazenamento · prévia demo'}
        </span>
      </div>

      {/* Funnel KPI Strip */}
      <div className="cb-kpi-grid">
        <div className="cb-kpi-card">
          <span className="cb-kpi-label">Total no Chat</span>
          <strong className="cb-kpi-value">{counts.total}</strong>
        </div>
        <div className="cb-kpi-card">
          <span className="cb-kpi-label">Briefing Completo</span>
          <strong className="cb-kpi-value" style={{ color: '#7dd3fc' }}>{counts.briefing}</strong>
        </div>
        <div className="cb-kpi-card">
          <span className="cb-kpi-label">Aguardando Pix</span>
          <strong className="cb-kpi-value" style={{ color: '#fcd34d' }}>{counts.pixPending}</strong>
        </div>
        <div className="cb-kpi-card is-emerald">
          <span className="cb-kpi-label">Pix Confirmado</span>
          <strong className="cb-kpi-value" style={{ color: '#6ee7b7' }}>
            {counts.pixPaid} <small>· R$ {counts.revenue}</small>
          </strong>
        </div>
      </div>

      {/* Toolbar: Search + Filter Pills */}
      <div className="cb-toolbar">
        <div className="search-wrap cb-search">
          <Search size={15} className="search-icon" />
          <input
            type="search"
            placeholder="Buscar nome, parte do corpo, tamanho ou descrição..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="cb-filter-pills" role="tablist" aria-label="Filtrar briefings">
          {(
            [
              ['all', 'Todos'],
              ['briefing_completo', 'Briefing'],
              ['aguardando_pix', 'Pix pendente'],
              ['cliente_confirmou_pagamento', 'Pix pago'],
              ['completed', 'Concluídos'],
              ['cancelled', 'Cancelados'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`cb-filter-chip ${filter === key ? 'is-active' : ''}`}
              onClick={() => { haptic(); setFilter(key); }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Split Master-Detail Body */}
      {filtered.length === 0 ? (
        <div className="cb-empty-state">
          <MessageSquareText size={28} />
          <strong>Nenhum briefing encontrado</strong>
          <span>Ajuste os filtros ou aguarde novas respostas do chat de agendamento.</span>
        </div>
      ) : (
        <div className="cb-split">
          <div className="cb-list">
            {filtered.map((it) => {
              const st = STAGE_META[it.stage];
              const isSelected = activeItem?.id === it.id && !isMobile;
              const ageNum = Number(it.age);
              const isMinor = Number.isFinite(ageNum) && ageNum > 0 && ageNum < 18;
              return (
                <button
                  key={it.id}
                  type="button"
                  className={`cb-card ${isSelected ? 'is-selected' : ''}`}
                  style={{ ['--stage-dot' as string]: st.dot }}
                  onClick={() => {
                    haptic();
                    setSelectedId(it.id);
                    if (isMobile) setMobileOpen(true);
                  }}
                >
                  <div className="cb-card-top">
                    <div className="cb-avatar-sm" style={{ borderColor: st.dot }}>
                      {getInitials(it.name)}
                    </div>
                    <div className="cb-card-head-meta">
                      <div className="cb-card-name-row">
                        <span className="cb-card-name">{it.name}</span>
                        {it.age && <span className={`cb-age-pill ${isMinor ? 'is-minor' : ''}`}>{it.age}a</span>}
                      </div>
                      <span className="cb-card-time">{formatDateTimeShort(it.receivedAt)}</span>
                    </div>
                    <span className="cb-stage-pill is-sm" style={{ background: st.bg, color: st.color, borderColor: st.border }}>
                      {st.short}
                    </span>
                  </div>

                  <div className="cb-card-chips">
                    {it.bodyPart && <span className="cb-meta-chip">{it.bodyPart}</span>}
                    {it.tattooSize && <span className="cb-meta-chip">{it.tattooSize}</span>}
                    {it.referenceMeta && (
                      <span className="cb-meta-chip is-file">
                        <Paperclip size={11} /> {it.referenceMeta.type.startsWith('video/') ? 'Vídeo' : 'Foto'}
                      </span>
                    )}
                  </div>

                  <p className="cb-card-excerpt">{it.projectDetails}</p>
                </button>
              );
            })}
          </div>

          {!isMobile && activeItem && (
            <aside className="cb-detail-pane">
              {renderDetail(activeItem, false)}
            </aside>
          )}
        </div>
      )}

      {/* Mobile Bottom Sheet Dossier */}
      {isMobile && mobileOpen && activeItem && (
        <div className="modal-backdrop" onClick={() => setMobileOpen(false)}>
          <div className="modal-glass cb-mobile-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            {renderDetail(activeItem, true)}
          </div>
        </div>
      )}
    </div>
  );
}
