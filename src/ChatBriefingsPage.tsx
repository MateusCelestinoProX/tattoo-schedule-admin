import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  MessageCircle,
  MessageSquareText,
  Paperclip,
  QrCode,
  Ruler,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

export type ChatStage = 'briefing_completo' | 'aguardando_pix' | 'cliente_confirmou_pagamento';

export interface ReferenceMeta {
  name: string;
  type: string;
  sizeBytes: number;
  blobPathname?: string;
}

export interface LinkedBooking {
  bookingId: string;
  guestName?: string;
  guestPhone?: string;
  startAt: string;
  endAt: string;
  durationMin: number;
  notes?: string;
  bookedAt?: string;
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
  booking?: LinkedBooking | null;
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

const STAGE_META: Record<ChatStage, { label: string; short: string; color: string; bg: string; border: string; dot: string }> = {
  briefing_completo: {
    label: 'Briefing recebido',
    short: 'Briefing',
    color: '#7dd3fc',
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.34)',
    dot: '#38bdf8',
  },
  aguardando_pix: {
    label: 'Aguardando Pix',
    short: 'Pix pendente',
    color: '#fcd34d',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.36)',
    dot: '#fbbf24',
  },
  cliente_confirmou_pagamento: {
    label: 'Pix confirmado',
    short: 'Pix pago',
    color: '#6ee7b7',
    bg: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.38)',
    dot: '#34d399',
  },
};

const STATUS_META: Record<string, { label: string; color: string; bg: string; border: string }> = {
  new: { label: 'Novo', color: '#7dd3fc', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.3)' },
  pending: { label: 'Pendente', color: '#fcd34d', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.3)' },
  confirmed: { label: 'Confirmado', color: '#6ee7b7', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.32)' },
  completed: { label: 'Concluído', color: '#c4b5fd', bg: 'rgba(139, 92, 246, 0.14)', border: 'rgba(139, 92, 246, 0.34)' },
  cancelled: { label: 'Cancelado', color: '#fca5a5', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.32)' },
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

function displayName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Cliente';
  return trimmed
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatRelativeOrShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin >= 0 && diffMin < 1) return 'agora';
  if (diffMin >= 1 && diffMin < 60) return `há ${diffMin} min`;
  if (diffMin >= 60 && diffMin < 24 * 60) {
    const h = Math.floor(diffMin / 60);
    return `há ${h}h`;
  }
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function formatDateTimeFull(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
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
      projectDetails: 'Fechamento em realismo preto e cinza com rosto de leão e relógio romano esmaecendo pro pulso.',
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
      bodyPart: 'Costela direita',
      tattooSize: '14x8cm',
      projectDetails: 'Fine line delicado com duas borboletas e ramo de lavanda, somente traço preto bem fino.',
      referenceMeta: { name: 'borboletas-fineline.png', type: 'image/png', sizeBytes: 942100 },
      stage: 'aguardando_pix',
      status: 'new',
      pixAmount: 199,
      pixKey: '31997746853',
      receivedAt: minAgo(64),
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
          blobPathname: refRaw.blobPathname ? String(refRaw.blobPathname) : undefined,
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

type FilterKey = 'all' | ChatStage | 'completed' | 'cancelled';

function formatBookingShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function formatBookingFull(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime())) return '—';
  const day = s.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
  const t1 = s.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const t2 = Number.isNaN(e.getTime()) ? '' : ` – ${e.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  return `${day} · ${t1}${t2}`;
}

export function ChatBriefingsPage({
  items,
  isCloudConnected,
  isMobile,
  mediaToken,
  onUpdateStatus,
  onDeleteBriefing,
  onOpenCalendarDate,
}: {
  items: ChatBriefingRecord[];
  isCloudConnected: boolean;
  isMobile: boolean;
  mediaToken: string | null;
  onUpdateStatus: (id: string, status: string) => Promise<void>;
  onDeleteBriefing?: (id: string) => Promise<void>;
  onOpenCalendarDate?: (isoDate: string) => void;
}) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(() => (items[0]?.id ?? null));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; name: string; meta: string } | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLightbox(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const getMediaUrl = (ref: ReferenceMeta | null): string | null => {
    if (!ref || !ref.blobPathname || !mediaToken) return null;
    return `/api/media?pathname=${encodeURIComponent(ref.blobPathname)}&token=${encodeURIComponent(mediaToken)}`;
  };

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
    const first = displayName(it.name).split(' ')[0] || 'tudo bem';
    const msg = [
      `Fala ${first}! Recebi seu briefing no Ink Studio.`,
      it.booking ? `Horário agendado: ${formatBookingFull(it.booking.startAt, it.booking.endAt)}` : '',
      it.bodyPart ? `Local: ${it.bodyPart}` : '',
      it.tattooSize ? `Tamanho: ${it.tattooSize}` : '',
      it.stage === 'cliente_confirmou_pagamento'
        ? 'Me manda o comprovante do Pix de R$ 199 e sua referência aqui pra já confirmarmos tudo!'
        : 'Vamos alinhar os detalhes e fechar seu horário?',
    ].filter(Boolean).join('\n');
    return `https://wa.me/55${digits}?text=${encodeURIComponent(msg)}`;
  };

  const copyValue = (key: string, text: string) => {
    haptic();
    try {
      void navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1600);
  };

  const handleCopySummary = (it: ChatBriefingRecord) => {
    const lines = [
      `INK STUDIO — BRIEFING`,
      `Cliente: ${displayName(it.name)}${it.age ? ` (${it.age} anos)` : ''}`,
      `WhatsApp: ${formatPhonePretty(it.phone)}`,
      it.booking ? `Horário agendado: ${formatBookingFull(it.booking.startAt, it.booking.endAt)} (${it.booking.durationMin} min)` : 'Horário agendado: ainda não reservado',
      `Local: ${it.bodyPart || '—'} · Tamanho: ${it.tattooSize || '—'}`,
      `Status: ${STAGE_META[it.stage].label}`,
      `Referência: ${it.referenceMeta ? `${it.referenceMeta.name} (${formatFileSize(it.referenceMeta.sizeBytes)})` : 'Não enviada'}`,
      `Ideia: ${it.projectDetails}`,
    ].join('\n');
    copyValue(`sum-${it.id}`, lines);
  };

  const renderDetail = (it: ChatBriefingRecord, inSheet: boolean) => {
    const st = STAGE_META[it.stage];
    const statusInfo = STATUS_META[it.status] ?? STATUS_META.new;
    const rank = STAGE_RANK[it.stage];
    const ageNum = Number(it.age);
    const isMinor = Number.isFinite(ageNum) && ageNum > 0 && ageNum < 18;
    const isVideo = Boolean(it.referenceMeta?.type.startsWith('video/'));
    const niceName = displayName(it.name);

    return (
      <div className={`ink-dossier ${inSheet ? 'is-sheet' : ''}`}>
        {inSheet && <div className="sheet-handle" aria-hidden="true" />}

        {/* Hero Header */}
        <div className="ink-dossier-hero">
          <div className="ink-hero-left">
            <div className="ink-avatar-lg" style={{ ['--ring' as string]: st.dot }}>
              {getInitials(niceName)}
            </div>
            <div className="ink-hero-meta">
              <div className="ink-hero-name-row">
                <h2 className="ink-hero-name">{niceName}</h2>
                {it.age && <span className={`ink-age-tag ${isMinor ? 'is-minor' : ''}`}>{it.age} anos</span>}
              </div>
              <div className="ink-hero-sub">
                <span className="ink-dot-label" style={{ color: st.color }}>
                  <i style={{ background: st.dot }} /> {st.label}
                </span>
                <span className="ink-sep">·</span>
                <span className="ink-status-text" style={{ color: statusInfo.color }}>{statusInfo.label}</span>
                <span className="ink-sep">·</span>
                <span className="ink-date-text"><Clock size={12} /> {formatDateTimeFull(it.receivedAt)}</span>
              </div>
            </div>
          </div>

          <div className="ink-hero-actions">
            {!inSheet && (
              <>
                <button
                  type="button"
                  className="btn-ghost ink-icon-label"
                  onClick={() => handleCopySummary(it)}
                  title="Copiar resumo completo"
                >
                  {copiedKey === `sum-${it.id}` ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedKey === `sum-${it.id}` ? 'Copiado' : 'Copiar'}</span>
                </button>
                <a href={buildWaUrl(it)} target="_blank" rel="noopener noreferrer" className="ink-wa-cta">
                  <MessageCircle size={15} />
                  <span>WhatsApp</span>
                </a>
              </>
            )}
            {inSheet && (
              <button type="button" className="icon-btn" aria-label="Fechar" onClick={() => setMobileOpen(false)}>
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        {isMinor && (
          <div className="ink-minor-note">
            <AlertTriangle size={14} />
            <span>Menor de 18 anos — exige autorização presencial do responsável.</span>
          </div>
        )}

        {/* Synced Booking Banner */}
        {it.booking && it.booking.startAt && (
          <div className="ink-booking-banner">
            <div className="ink-booking-left">
              <div className="ink-booking-icon"><CalendarCheck2 size={18} /></div>
              <div className="ink-booking-meta">
                <span className="ink-booking-eyebrow">Horário agendado</span>
                <strong>{formatBookingFull(it.booking.startAt, it.booking.endAt)} · {it.booking.durationMin} min</strong>
                {it.booking.notes && <span className="ink-booking-note">Obs: {it.booking.notes}</span>}
              </div>
            </div>
            {onOpenCalendarDate && (
              <button
                type="button"
                className="btn-ghost ink-dl-btn"
                onClick={() => {
                  haptic();
                  setMobileOpen(false);
                  onOpenCalendarDate(it.booking!.startAt);
                }}
              >
                Ver na Agenda
              </button>
            )}
          </div>
        )}

        {/* Slim Editorial Stepper */}
        <div className="ink-stepper" aria-label="Etapa do briefing">
          {[
            { n: 1, label: 'Briefing' },
            { n: 2, label: 'Chave Pix' },
            { n: 3, label: `Pago · R$ ${it.pixAmount}` },
          ].map((s, idx) => {
            const done = rank >= s.n;
            const current = rank === s.n;
            return (
              <div key={s.n} className="ink-step-wrap">
                <div className={`ink-step ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}`}>
                  <span className="ink-step-circle">
                    {done && s.n < rank ? <Check size={10} /> : s.n}
                  </span>
                  <span className="ink-step-label">{s.label}</span>
                </div>
                {idx < 2 && <div className={`ink-step-track ${rank > s.n ? 'is-lit' : ''}`} />}
              </div>
            );
          })}
        </div>

        {/* Clean 2-Column Content (Zero Wireframe Boxes!) */}
        <div className="ink-dossier-body">
          {/* Primary Column: Tattoo Idea */}
          <div className="ink-story-col">
            <div className="ink-eyebrow"><Sparkles size={13} /> Ideia do Projeto</div>
            <p className="ink-story-text">{it.projectDetails || 'Nenhuma descrição informada.'}</p>

            <div className="ink-chip-strip">
              <span className="ink-detail-chip"><MapPin size={13} /> {it.bodyPart || 'Local não informado'}</span>
              <span className="ink-detail-chip"><Ruler size={13} /> {it.tattooSize || 'Tamanho não informado'}</span>
            </div>

            <div className="ink-ref-block">
              <div className="ink-eyebrow"><Paperclip size={13} /> Referência visual</div>
              {it.referenceMeta ? (() => {
                const mediaUrl = getMediaUrl(it.referenceMeta);
                const metaLabel = `${isVideo ? 'Vídeo' : 'Imagem'} · ${formatFileSize(it.referenceMeta.sizeBytes)}`;
                if (mediaUrl && isVideo) {
                  return (
                    <div className="ink-ref-viewer">
                      <video className="ink-ref-video" src={mediaUrl} controls playsInline preload="metadata" />
                      <div className="ink-ref-caption">
                        <div className="ink-ref-meta">
                          <strong>{it.referenceMeta.name}</strong>
                          <span>{metaLabel}</span>
                        </div>
                        <a href={mediaUrl} download={it.referenceMeta.name} className="btn-ghost ink-dl-btn">
                          <Download size={14} /> Baixar
                        </a>
                      </div>
                    </div>
                  );
                }
                if (mediaUrl && !isVideo) {
                  return (
                    <div className="ink-ref-viewer">
                      <button
                        type="button"
                        className="ink-ref-img-btn"
                        onClick={() => setLightbox({ url: mediaUrl, name: it.referenceMeta!.name, meta: metaLabel })}
                        title="Ampliar imagem"
                      >
                        <img src={mediaUrl} alt={it.referenceMeta.name} className="ink-ref-img" loading="lazy" />
                        <span className="ink-ref-zoom-pill"><Maximize2 size={13} /> Ampliar</span>
                      </button>
                      <div className="ink-ref-caption">
                        <div className="ink-ref-meta">
                          <strong>{it.referenceMeta.name}</strong>
                          <span>{metaLabel}</span>
                        </div>
                        <a href={mediaUrl} download={it.referenceMeta.name} className="btn-ghost ink-dl-btn">
                          <Download size={14} /> Baixar
                        </a>
                      </div>
                    </div>
                  );
                }
                return (
                  <div className="ink-ref-item">
                    <div className="ink-ref-thumb">
                      {isVideo ? <Film size={20} /> : <ImageIcon size={20} />}
                    </div>
                    <div className="ink-ref-meta">
                      <strong>{it.referenceMeta.name}</strong>
                      <span>{metaLabel}</span>
                    </div>
                    <span className="ink-ref-badge">Sem prévia</span>
                  </div>
                );
              })() : (
                <p className="ink-muted-inline">Cliente continuou sem enviar arquivo.</p>
              )}
            </div>
          </div>

          {/* Secondary Column: Contact & Payment Facts */}
          <div className="ink-facts-col">
            <div className="ink-eyebrow">Contato & Sinal</div>
            <div className="ink-fact-list">
              <div className="ink-fact-row">
                <span>WhatsApp</span>
                <button
                  type="button"
                  className="ink-copy-inline"
                  onClick={() => copyValue(`ph-${it.id}`, formatPhonePretty(it.phone))}
                  title="Copiar telefone"
                >
                  <strong>{formatPhonePretty(it.phone)}</strong>
                  {copiedKey === `ph-${it.id}` ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
              <div className="ink-fact-row">
                <span>Idade</span>
                <strong>{it.age ? `${it.age} anos` : '—'}</strong>
              </div>
              <div className="ink-fact-row">
                <span>Sinal Pix</span>
                <strong className="ink-mono">R$ {it.pixAmount},00</strong>
              </div>
              <div className="ink-fact-row">
                <span>Chave Pix</span>
                <button
                  type="button"
                  className="ink-copy-inline"
                  onClick={() => copyValue(`px-${it.id}`, it.pixKey)}
                  title="Copiar chave Pix"
                >
                  <QrCode size={12} />
                  <strong>{it.pixKey}</strong>
                  {copiedKey === `px-${it.id}` ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
              <div className="ink-fact-row is-last">
                <span>Recebido</span>
                <strong>{formatRelativeOrShort(it.receivedAt)}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Compact Footer Actions */}
        <div className="ink-dossier-footer">
          <div className="ink-status-group" role="group" aria-label="Status do atendimento">
            <button
              type="button"
              className={`ink-status-btn is-confirm ${it.status === 'confirmed' ? 'is-selected' : ''}`}
              onClick={() => void onUpdateStatus(it.id, 'confirmed')}
            >
              <CheckCircle2 size={14} /> Confirmar
            </button>
            <button
              type="button"
              className={`ink-status-btn is-done ${it.status === 'completed' ? 'is-selected' : ''}`}
              onClick={() => void onUpdateStatus(it.id, 'completed')}
            >
              Concluir
            </button>
            <button
              type="button"
              className={`ink-status-btn is-cancel ${it.status === 'cancelled' ? 'is-selected' : ''}`}
              onClick={() => void onUpdateStatus(it.id, 'cancelled')}
            >
              <XCircle size={14} /> Cancelar
            </button>
          </div>

          {onDeleteBriefing && (
            <button
              type="button"
              className={`ink-del-btn ${confirmDeleteId === it.id ? 'is-armed' : ''}`}
              onClick={() => {
                haptic();
                if (confirmDeleteId === it.id) {
                  setConfirmDeleteId(null);
                  setMobileOpen(false);
                  void onDeleteBriefing(it.id);
                } else {
                  setConfirmDeleteId(it.id);
                  window.setTimeout(() => setConfirmDeleteId((cur) => (cur === it.id ? null : cur)), 3500);
                }
              }}
              title="Apagar briefing e mídia"
            >
              <Trash2 size={14} />
              <span>{confirmDeleteId === it.id ? 'Confirmar exclusão' : 'Excluir'}</span>
            </button>
          )}

          {inSheet && (
            <div className="ink-sheet-cta-row">
              <button type="button" className="btn-ghost" onClick={() => handleCopySummary(it)}>
                {copiedKey === `sum-${it.id}` ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === `sum-${it.id}` ? 'Copiado' : 'Copiar'}</span>
              </button>
              <a href={buildWaUrl(it)} target="_blank" rel="noopener noreferrer" className="ink-wa-cta is-full">
                <MessageCircle size={15} /> Abrir no WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="ink-page">
      {/* Single Clean Top Bar (no double KPI clutter!) */}
      <div className="ink-topbar">
        <div className="ink-topbar-title">
          <h2>Briefings</h2>
          <span className={`ink-live-dot ${isCloudConnected ? 'is-on' : ''}`} title={isCloudConnected ? 'Sincronizado em tempo real' : 'Modo prévia'}>
            <i /> {isCloudConnected ? 'Ao vivo' : 'Prévia'}
          </span>
          {counts.revenue > 0 && (
            <span className="ink-rev-pill">R$ {counts.revenue} em sinais</span>
          )}
        </div>

        <div className="ink-topbar-controls">
          <div className="ink-tabs" role="tablist" aria-label="Filtrar por etapa">
            {(
              [
                ['all', 'Todos', counts.total],
                ['briefing_completo', 'Briefing', counts.briefing],
                ['aguardando_pix', 'Pix', counts.pixPending],
                ['cliente_confirmou_pagamento', 'Pago', counts.pixPaid],
              ] as const
            ).map(([key, label, n]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={`ink-tab ${filter === key ? 'is-active' : ''}`}
                onClick={() => { haptic(); setFilter(key); }}
              >
                {label} <span>{n}</span>
              </button>
            ))}
          </div>

          <div className="ink-search-wrap">
            <Search size={14} className="ink-search-icon" />
            <input
              type="search"
              placeholder="Buscar cliente ou arte..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="ink-search-input"
            />
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      {filtered.length === 0 ? (
        <div className="ink-empty">
          <MessageSquareText size={26} />
          <strong>Nenhum briefing ainda</strong>
          <span>As respostas enviadas pelo chat de agendamento aparecem aqui automaticamente.</span>
        </div>
      ) : (
        <div className="ink-workspace">
          {/* Left Inbox Rail */}
          <div className="ink-rail">
            {filtered.map((it) => {
              const st = STAGE_META[it.stage];
              const isSel = activeItem?.id === it.id && !isMobile;
              const niceName = displayName(it.name);
              return (
                <button
                  key={it.id}
                  type="button"
                  className={`ink-row ${isSel ? 'is-selected' : ''}`}
                  style={{ ['--dot' as string]: st.dot }}
                  onClick={() => {
                    haptic();
                    setSelectedId(it.id);
                    if (isMobile) setMobileOpen(true);
                  }}
                >
                  <div className="ink-avatar-sm" style={{ ['--ring' as string]: st.dot }}>
                    {getInitials(niceName)}
                  </div>
                  <div className="ink-row-body">
                    <div className="ink-row-top">
                      <span className="ink-row-name">{niceName}</span>
                      <span className="ink-row-time">{formatRelativeOrShort(it.receivedAt)}</span>
                    </div>
                    <div className="ink-row-sub">
                      <span className="ink-row-stage" style={{ color: st.color }}>{st.short}</span>
                      {it.bodyPart && <><span>·</span><span>{it.bodyPart}</span></>}
                      {it.referenceMeta && <Paperclip size={11} className="ink-row-clip" />}
                    </div>
                    {it.booking && it.booking.startAt && (
                      <div className="ink-booked-pill">
                        <CalendarCheck2 size={11} /> {formatBookingShort(it.booking.startAt)}
                      </div>
                    )}
                    <p className="ink-row-preview">{it.projectDetails}</p>
                  </div>
                  {it.referenceMeta && !it.referenceMeta.type.startsWith('video/') && (() => {
                    const thumbUrl = getMediaUrl(it.referenceMeta);
                    return thumbUrl ? <img src={thumbUrl} alt="" className="ink-rail-thumb" loading="lazy" /> : null;
                  })()}
                </button>
              );
            })}
          </div>

          {/* Right Dossier View */}
          {!isMobile && activeItem && (
            <div className="ink-stage">
              {renderDetail(activeItem, false)}
            </div>
          )}
        </div>
      )}

      {/* Mobile Bottom Sheet */}
      {isMobile && mobileOpen && activeItem && (
        <div className="modal-backdrop" onClick={() => setMobileOpen(false)}>
          <div className="modal-glass ink-mobile-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            {renderDetail(activeItem, true)}
          </div>
        </div>
      )}

      {/* Fullscreen Media Lightbox */}
      {lightbox && (
        <div className="ink-lightbox-backdrop" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}>
          <div className="ink-lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <div className="ink-lightbox-info">
              <strong>{lightbox.name}</strong>
              <span>{lightbox.meta}</span>
            </div>
            <div className="ink-lightbox-actions">
              <a href={lightbox.url} download={lightbox.name} className="btn-ghost ink-dl-btn">
                <Download size={15} /> Baixar
              </a>
              <button type="button" className="icon-btn" aria-label="Fechar prévia" onClick={() => setLightbox(null)}>
                <X size={18} />
              </button>
            </div>
          </div>
          <img src={lightbox.url} alt={lightbox.name} className="ink-lightbox-img" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
