import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  FileImage,
  FileText,
  FileUp,
  RotateCw,
  Search,
  ShieldQuestion,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader, StatusBadge, EmptyState, Modal } from '@/components/shared/ui';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import type { DocCategory, DocumentItem, ExtractedField } from '@/types';
import { cn, fmtDate, humanize, statusTone } from '@/utils';

const fileUrls = new Map<string, { url: string; mime: string }>();

const CATEGORY_OPTIONS: { value: DocCategory; label: string }[] = [
  { value: 'premises', label: 'Premises proof' },
  { value: 'identity', label: 'Identity proof' },
  { value: 'layout_plan', label: 'Layout plan' },
  { value: 'machinery', label: 'Machinery & equipment list' },
  { value: 'gst', label: 'GST certificate' },
  { value: 'product_list', label: 'Product list declaration' },
  { value: 'water_test', label: 'Water test report' },
  { value: 'product_approval', label: 'Product approval' },
  { value: 'other', label: 'Other supporting document' },
];

const STATE_ORDER: DocumentItem['state'][] = ['uploaded', 'processing', 'extracted', 'compared', 'validated'];

function SyntheticSheet({ doc, page, extracted, highlight }: { doc: DocumentItem; page: number; extracted: ExtractedField[]; highlight: boolean }) {
  const pages = 3;
  return (
    <div className="mx-auto w-full max-w-[520px] select-none rounded-[6px] bg-[#f4f1e9] p-6 text-[#20242b] shadow-lift sm:p-8" aria-label={`Document preview: ${doc.name}`}>
      <div className="flex items-start justify-between border-b border-[#c9c3b4] pb-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7a7462]">Demo document · page {page} of {pages}</p>
          <p className="mt-1 text-[13px] font-semibold text-[#20242b]">{doc.name}</p>
        </div>
        <span className="rounded border border-[#b3403a] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-[#b3403a]">Demo</span>
      </div>

      {page === 1 && (
        <div className="mt-4 space-y-2.5">
          {extracted.length === 0 ? (
            <p className="text-[11px] text-[#6b6658]">Processing has not extracted fields yet.</p>
          ) : (
            extracted.map((f, i) => (
              <div
                key={i}
                className={cn(
                  'relative rounded-sm border px-2.5 py-2 transition-colors',
                  highlight
                    ? f.status === 'mismatch'
                      ? 'border-[#c84b44] bg-[#fbe9e7]'
                      : f.status === 'unconfirmed'
                        ? 'border-[#c19232] bg-[#fbf3dc]'
                        : 'border-[#3a8f77] bg-[#e7f3ee]'
                    : 'border-[#d5cfc0] bg-white/40',
                )}
              >
                <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[#7a7462]">{f.label}</p>
                <p className="mt-0.5 text-[12px] font-medium leading-snug">{f.value}</p>
                {highlight && (
                  <span
                    className={cn(
                      'absolute right-1.5 top-1.5 rounded px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wide',
                      f.status === 'mismatch' ? 'bg-[#c84b44] text-white' : f.status === 'unconfirmed' ? 'bg-[#c19232] text-white' : 'bg-[#3a8f77] text-white',
                    )}
                  >
                    {f.status === 'mismatch' ? 'Mismatch' : f.status === 'unconfirmed' ? 'Review' : 'Extracted'}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {page === 2 && (
        <div className="mt-4 space-y-2">
          <div className="h-2 w-2/3 rounded bg-[#d5cfc0]" />
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-2 rounded bg-[#e2ddd0]" style={{ width: `${92 - ((i * 13) % 38)}%` }} />
          ))}
          <div className="mt-4 rounded border border-dashed border-[#c9c3b4] p-3 text-[10px] leading-relaxed text-[#6b6658]">
            Supporting terms and conditions (fictional demonstration content). This page is not extracted for structured fields.
          </div>
        </div>
      )}

      {page === 3 && (
        <div className="mt-4 space-y-3">
          <p className="text-[11px] font-semibold">Annexure — declaration</p>
          <p className="text-[10px] leading-relaxed text-[#494538]">
            I declare that this demonstration document is synthetic. NiyamSetu X parses and compares uploaded content for the demo workflow. It does not verify a government-issued certificate with the issuing authority.
          </p>
          <div className="mt-6 h-10 w-36 rounded border border-[#c9c3b4] bg-white/40" />
          <p className="text-[9px] text-[#7a7462]">Authorised signatory</p>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between border-t border-[#c9c3b4] pt-2 text-[8px] uppercase tracking-[0.12em] text-[#8a8474]">
        <span>Demo record — not a government certificate</span>
        <span>{doc.fileName}</span>
      </div>
    </div>
  );
}

export function Documents() {
  const documents = useAppStore((s) => s.documents);
  const profile = useAppStore((s) => s.profile);
  const addDocument = useAppStore((s) => s.addDocument);
  const removeDocument = useAppStore((s) => s.removeDocument);
  const revalidateDocument = useAppStore((s) => s.revalidateDocument);
  const applyScenario = useAppStore((s) => s.applyScenario);
  const pushToast = toast;

  const [selectedId, setSelectedId] = useState<string | null>(documents[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<'all' | 'validated' | 'needs_review' | 'in_progress'>('all');
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [highlight, setHighlight] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<DocCategory>('premises');
  const [uploadError, setUploadError] = useState('');
  const [removeTarget, setRemoveTarget] = useState<DocumentItem | null>(null);
  const [tick, setTick] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = documents.find((d) => d.id === selectedId) ?? documents[0] ?? null;

  const filtered = useMemo(() => {
    return documents.filter((d) => {
      const q = query.trim().toLowerCase();
      if (q && !`${d.name} ${d.fileName} ${d.category}`.toLowerCase().includes(q)) return false;
      if (stateFilter === 'all') return true;
      if (stateFilter === 'validated') return d.state === 'validated';
      if (stateFilter === 'needs_review') return d.state === 'needs_review';
      return ['uploaded', 'processing', 'extracted', 'compared'].includes(d.state);
    });
  }, [documents, query, stateFilter]);

  const reviewCount = documents.filter((d) => d.state === 'needs_review').length;
  const validatedCount = documents.filter((d) => d.state === 'validated').length;

  const selectDoc = (id: string) => {
    setSelectedId(id);
    setPage(1);
    setZoom(1);
    setRotation(0);
  };

  const processFile = (file: File) => {
    setUploadError('');
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    const extOk = /\.(pdf|jpe?g|png)$/i.test(file.name);
    if (!allowed.includes(file.type) && !extOk) {
      setUploadError('Unsupported file type. Upload a PDF, JPG or PNG.');
      pushToast('error', 'Upload rejected', 'Only PDF, JPG and PNG files are supported.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('File is larger than 10 MB.');
      pushToast('error', 'Upload rejected', 'The demo accepts files up to 10 MB.');
      return;
    }
    const label = CATEGORY_OPTIONS.find((c) => c.value === uploadCategory)?.label ?? 'Supporting document';
    const id = addDocument({
      name: label,
      category: uploadCategory,
      fileName: file.name,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
    });
    const url = URL.createObjectURL(file);
    fileUrls.set(id, { url, mime: file.type || (extOrPdf(file.name) ? 'application/pdf' : 'image/png') });
    setTick((t) => t + 1);
    selectDoc(id);
    pushToast('success', 'Document uploaded', `${file.name} is processing. Status updates automatically.`);
  };

  function extOrPdf(name: string) {
    return /\.pdf$/i.test(name);
  }

  const onFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    processFile(files[0]);
  };

  const previewUrl = selected ? fileUrls.get(selected.id) : undefined;

  return (
    <>
      <PageHeader
        index="05"
        eyebrow="Document Intelligence"
        title={<>Every page, <em>read and reconciled.</em></>}
        subtitle="Upload, extract, compare and validate. Each document carries independent checks; parsing a document is not proof that a government-issued certificate is authentic."
        meta={
          <>
            <Badge tone="ok">{validatedCount} validated</Badge>
            <Badge tone={reviewCount ? 'danger' : 'neutral'}>{reviewCount} need review</Badge>
            <Badge tone="neutral">{documents.length} total</Badge>
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => { applyScenario('s2'); setSelectedId(null); pushToast('info', 'Scenario S2 applied', 'Layout plan and machinery list removed.'); }}>
              Demo: remove layout + machinery
            </Button>
            <Button variant="primary" onClick={() => inputRef.current?.click()}>
              <Upload size={14} /> Upload document
            </Button>
          </>
        }
      />

      {/* Upload drop zone + category */}
      <Panel
        className={cn('mb-4 border-dashed transition-colors', dragOver && 'border-accent/60 bg-accent/[0.04]')}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); onFiles(e.dataTransfer.files); }}
      >
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-accent/30 bg-accent/[0.09] text-accent">
              <FileUp size={18} />
            </span>
            <div>
              <p className="text-[13px] font-medium text-ink">Drag and drop a document here, or choose a file</p>
              <p className="mt-0.5 text-xs text-muted">PDF, JPG or PNG · up to 10 MB · demo extraction runs locally in your browser</p>
              {uploadError && <p className="mt-1.5 text-xs text-danger">{uploadError}</p>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="upload-category" className="sr-only">Document category</label>
            <select id="upload-category" className="input h-9 w-[200px] text-xs" value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value as DocCategory)}>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            <Button variant="secondary" onClick={() => inputRef.current?.click()}>
              <Upload size={14} /> Choose file
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="hidden"
              aria-label="Choose a document file"
              onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5 sm:px-5">
          <span className="text-[11px] text-muted">Reproduce document scenarios:</span>
          {[
            ['s5', 'S5 · Conflicting premises addresses'],
            ['b2', 'B2 · Legal-name mismatch on GST'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                applyScenario(id as 's5' | 'b2');
                setSelectedId(null);
                pushToast('info', `Scenario ${id.toUpperCase()} applied`, 'Open the premises or GST document to see the discrepancy.');
              }}
              className="rounded-md border border-line bg-ink/[0.03] px-2 py-1 text-[11px] text-ink2 transition-colors hover:border-accent/30 hover:text-accent"
            >
              {label}
            </button>
          ))}
          <span className="ml-auto text-[10px] text-muted">Workflow: uploaded → processing → extracted → compared → validated / needs review</span>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left panel: file list */}
        <Panel className="lg:col-span-3">
          <PanelHeader title="Documents" subtitle={`${filtered.length} shown`} />
          <div className="space-y-2 border-b border-line p-3">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                aria-label="Search documents"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search documents…"
                className="h-8 w-full rounded-lg border border-line bg-bg/60 pl-8 pr-2.5 text-xs text-ink placeholder:text-muted focus:border-accent/50 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {([
                ['all', 'All'],
                ['validated', 'Validated'],
                ['needs_review', 'Review'],
                ['in_progress', 'In progress'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStateFilter(id)}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[10px] font-medium transition-colors',
                    stateFilter === id ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line bg-ink/[0.02] text-ink2 hover:text-ink',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<FileText size={16} />}
              title="No documents here"
              description="Upload a PDF, JPG or PNG, or clear the filters."
              action={<Button size="sm" variant="secondary" onClick={() => { setQuery(''); setStateFilter('all'); }}>Clear filters</Button>}
            />
          ) : (
            <ul className="scroll-thin max-h-[560px] divide-y divide-line overflow-y-auto">
              {filtered.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => selectDoc(d.id)}
                    aria-current={selected?.id === d.id}
                    className={cn(
                      'flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors',
                      selected?.id === d.id ? 'bg-accent/[0.08]' : 'hover:bg-ink/[0.03]',
                    )}
                  >
                    <span className={cn('mt-0.5 shrink-0', selected?.id === d.id ? 'text-accent' : 'text-muted')}>
                      {/\.(jpe?g|png)$/i.test(d.fileName) ? <FileImage size={14} /> : <FileText size={14} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-ink">{d.name}</span>
                      <span className="mt-0.5 block text-[10px] text-muted">{humanize(d.category)} · {fmtDate(d.uploadedAt)}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1">
                        <StatusBadge status={d.state} className="!text-[9px]" />
                        {d.checks.consistency === 'fail' && <Badge tone="danger" className="!text-[9px]">Inconsistent</Badge>}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Central panel: preview */}
        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Document preview"
            subtitle={selected ? `${selected.fileName} · ${selected.sizeKb} KB` : 'Select a document'}
            icon={<FileText size={15} />}
            actions={
              selected ? (
                <>
                  <button type="button" onClick={() => setHighlight((v) => !v)} className={cn('rounded-md border px-2 py-1 text-[10px] font-medium transition-colors', highlight ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line text-ink2')} aria-pressed={highlight}>
                    {highlight ? 'Highlights on' : 'Highlights off'}
                  </button>
                  <button type="button" onClick={() => setZoom((z) => Math.max(0.7, Math.round((z - 0.1) * 10) / 10))} aria-label="Zoom out" className="grid h-7 w-7 place-items-center rounded-md border border-line text-ink2 hover:text-ink"><ZoomOut size={13} /></button>
                  <span className="w-9 text-center font-mono text-[10px] text-muted">{Math.round(zoom * 100)}%</span>
                  <button type="button" onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))} aria-label="Zoom in" className="grid h-7 w-7 place-items-center rounded-md border border-line text-ink2 hover:text-ink"><ZoomIn size={13} /></button>
                  <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)} aria-label="Rotate clockwise" className="grid h-7 w-7 place-items-center rounded-md border border-line text-ink2 hover:text-ink"><RotateCw size={13} /></button>
                </>
              ) : undefined
            }
          />
          {!selected ? (
            <EmptyState icon={<FileText size={16} />} title="No document selected" description="Choose a file from the list, or upload a new one." className="py-20" />
          ) : (
            <>
              <div className="scroll-thin grid-paper relative flex min-h-[460px] items-start justify-center overflow-auto bg-[#070809] p-5 sm:p-8">
                <div style={{ transform: `scale(${zoom}) rotate(${rotation}deg)`, transition: 'transform 150ms ease' }} className="w-full origin-top">
                  {previewUrl ? (
                    previewUrl.mime.startsWith('image/') ? (
                      <img src={previewUrl.url} alt={`Preview of ${selected.name}`} className="mx-auto max-h-[560px] w-auto rounded-md shadow-lift" />
                    ) : (
                      <iframe src={previewUrl.url} title={`Preview of ${selected.name}`} className="h-[560px] w-full rounded-md bg-white" />
                    )
                  ) : (
                    <SyntheticSheet doc={selected} page={page} extracted={selected.extracted} highlight={highlight} />
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 sm:px-5">
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1 || !!previewUrl} aria-label="Previous page" className="grid h-7 w-7 place-items-center rounded-md border border-line text-ink2 hover:text-ink disabled:opacity-35"><ChevronLeft size={13} /></button>
                  <span className="font-mono text-[11px] text-ink2">Page {page} of 3</span>
                  <button type="button" onClick={() => setPage((p) => Math.min(3, p + 1))} disabled={page >= 3 || !!previewUrl} aria-label="Next page" className="grid h-7 w-7 place-items-center rounded-md border border-line text-ink2 hover:text-ink disabled:opacity-35"><ChevronRight size={13} /></button>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {STATE_ORDER.map((s, i) => {
                    const currentIdx = STATE_ORDER.indexOf(selected.state === 'needs_review' ? 'compared' : selected.state);
                    const done = selected.state === 'validated' || selected.state === 'needs_review' ? i <= 3 : i <= currentIdx;
                    return (
                      <span key={s} className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.05em]',
                            done ? 'bg-accent/10 text-accent' : 'bg-ink/[0.03] text-muted',
                          )}
                        >
                          {s}
                        </span>
                        {i < STATE_ORDER.length - 1 && <span className={cn('h-px w-2.5', done ? 'bg-accent/40' : 'bg-line')} aria-hidden />}
                      </span>
                    );
                  })}
                  {selected.state === 'needs_review' && <Badge tone="danger" className="!text-[9px]">Needs review</Badge>}
                </div>
              </div>
            </>
          )}
        </Panel>

        {/* Right panel: extracted information + checks */}
        <Panel className="lg:col-span-4">
          <PanelHeader
            title="Extraction & comparison"
            subtitle={selected ? `Compared with business twin v${useAppStore.getState().twinVersion}` : 'No selection'}
            icon={<ShieldQuestion size={15} />}
          />
          {!selected ? (
            <EmptyState title="Nothing to compare" description="Select a document to see extracted fields and checks." className="py-16" />
          ) : (
            <div className="space-y-4 p-4 sm:p-5">
              <div>
                <p className="eyebrow mb-2">Extracted information</p>
                {selected.extracted.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
                    {['uploaded', 'processing'].includes(selected.state) ? 'Extraction in progress…' : 'No structured fields were extracted.'}
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {selected.extracted.map((f, i) => (
                      <li key={i} className={cn('rounded-lg border px-3 py-2', f.status === 'mismatch' ? 'border-danger/35 bg-danger/[0.06]' : f.status === 'unconfirmed' ? 'border-warn/30 bg-warn/[0.05]' : 'border-line bg-ink/[0.02]')}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-medium uppercase tracking-[0.07em] text-muted">{f.label}</p>
                          <StatusBadge status={f.status} className="!text-[9px]" />
                        </div>
                        <p className="mt-1 break-words text-xs font-medium leading-relaxed text-ink">{f.value}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <p className="eyebrow mb-2">Business profile comparison</p>
                <dl className="space-y-1.5 rounded-lg border border-line bg-ink/[0.015] p-3">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] text-muted">Twin legal name</dt>
                    <dd className="max-w-[60%] text-right text-[11px] font-medium text-ink">{profile.legalName}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] text-muted">Twin premises address</dt>
                    <dd className="max-w-[60%] text-right text-[11px] font-medium text-ink">{profile.address}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[11px] text-muted">Rated capacity</dt>
                    <dd className="text-right text-[11px] font-medium text-ink">{profile.capacityKgPerDay} kg/day</dd>
                  </div>
                </dl>
              </div>

              {(selected.checks.consistency === 'fail' || selected.note) && (
                <div className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/[0.06] px-3 py-2.5" role="alert">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-danger" />
                  <div>
                    <p className="text-xs font-medium text-danger">Discrepancy details</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink2">
                      {selected.note ?? 'Extracted values do not match the business twin.'} The candidate pathway is held until this is resolved; no value is overwritten automatically.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <p className="eyebrow mb-2">Independent statuses</p>
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {([
                    ['Presence', selected.checks.presence],
                    ['Legibility', selected.checks.legibility],
                    ['Completeness', selected.checks.completeness],
                    ['Relevance', selected.checks.relevance],
                    ['Consistency', selected.checks.consistency],
                    ['Authenticity verification', selected.checks.authenticity],
                  ] as const).map(([label, val]) => (
                    <li key={label} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="text-[11px] text-ink2">{label}</span>
                      <StatusBadge
                        status={val}
                        label={val === 'not_verified' ? 'Not independently verified' : humanize(val)}
                        className="!text-[9px]"
                      />
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
                  Parsing a file shows it is readable and consistent. It does not prove a certificate was issued by a government authority.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-line pt-3.5">
                <Button size="sm" variant="secondary" onClick={() => { revalidateDocument(selected.id); pushToast('info', 'Comparison re-run', 'Extracted fields were compared with the business twin.'); }}>
                  <Check size={13} /> Re-run comparison
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRemoveTarget(selected)}>
                  <Trash2 size={13} /> Remove
                </Button>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <Modal
        open={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        title="Remove document"
        description={removeTarget ? `Remove “${removeTarget.name}” from this case? The requirement will show as missing until a replacement is uploaded.` : ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRemoveTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (removeTarget) {
                  removeDocument(removeTarget.id);
                  if (selectedId === removeTarget.id) setSelectedId(null);
                  pushToast('info', 'Document removed', removeTarget.fileName);
                }
                setRemoveTarget(null);
              }}
            >
              <Trash2 size={14} /> Remove document
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-ink2">You can upload a replacement at any time. This action is recorded in the audit trail.</p>
      </Modal>
    </>
  );
}
