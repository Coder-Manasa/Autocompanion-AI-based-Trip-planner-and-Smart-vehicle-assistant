import { useMemo, useRef, useState } from 'react';
import {
  FileScan,
  Loader2,
  Plus,
  Search,
  Trash2,
  Pencil,
  MessageSquare,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import type { DocumentCategory, ExpiryStatus, TravelDocument } from '../types';
import { formatShortDate, getExpiryStatus } from '../lib/dateUtils';
import {
  createDocumentRecord,
  removeDocumentRecord,
  updateDocumentRecord,
} from '../lib/db';
import { apiUrl } from '../lib/api';

interface DocumentsViewProps {
  uid: string;
  documents: TravelDocument[];
  onAskAboutDocument: (prompt: string) => void;
  onError: (msg: string) => void;
}

const CATEGORIES: DocumentCategory[] = [
  'Vehicle',
  'Personal ID',
  'Insurance',
  'Travel Booking',
  'Other',
];

interface DocFormState {
  title: string;
  category: DocumentCategory;
  docNumber: string;
  holderName: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  notes: string;
  keyDetailsText: string;
}

const EMPTY_FORM: DocFormState = {
  title: '',
  category: 'Vehicle',
  docNumber: '',
  holderName: '',
  issuer: '',
  issueDate: '',
  expiryDate: '',
  notes: '',
  keyDetailsText: '',
};

export function DocumentsView({
  uid,
  documents,
  onAskAboutDocument,
  onError,
}: DocumentsViewProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | DocumentCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | ExpiryStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<DocFormState>(EMPTY_FORM);
  const [rawPaste, setRawPaste] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enriched = useMemo(
    () => documents.map((doc) => ({ doc, expiry: getExpiryStatus(doc.expiryDate) })),
    [documents]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ doc, expiry }) => {
      if (catFilter !== 'All' && doc.category !== catFilter) return false;
      if (statusFilter !== 'all' && expiry.status !== statusFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.docNumber.toLowerCase().includes(q) ||
        doc.holderName.toLowerCase().includes(q) ||
        doc.issuer.toLowerCase().includes(q)
      );
    });
  }, [enriched, search, catFilter, statusFilter]);

  const openNewModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setRawPaste('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (doc: TravelDocument) => {
    setEditingId(doc.id);
    setForm({
      title: doc.title,
      category: doc.category,
      docNumber: doc.docNumber,
      holderName: doc.holderName,
      issuer: doc.issuer,
      issueDate: doc.issueDate,
      expiryDate: doc.expiryDate,
      notes: doc.notes,
      keyDetailsText: (doc.keyDetails || []).join('\n'),
    });
    setRawPaste('');
    setFormError(null);
    setModalOpen(true);
  };

  const runExtraction = async (payload: { base64Data?: string; mimeType?: string; rawText?: string }) => {
    setExtracting(true);
    setFormError(null);
    try {
      const response = await fetch(apiUrl('/api/documents/extract'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not extract document details.');
      }

      const validCategory = CATEGORIES.includes(data.category) ? data.category : 'Other';
      setForm({
        title: String(data.title || ''),
        category: validCategory,
        docNumber: String(data.docNumber || ''),
        holderName: String(data.holderName || ''),
        issuer: String(data.issuer || ''),
        issueDate: String(data.issueDate || ''),
        expiryDate: String(data.expiryDate || ''),
        notes: String(data.notes || ''),
        keyDetailsText: Array.isArray(data.keyDetails)
          ? data.keyDetails.join('\n')
          : '',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Document extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFormError('File must be under 10 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64Data = result.includes(',') ? result.split(',')[1] : result;
      void runExtraction({ base64Data, mimeType: file.type, rawText: rawPaste || undefined });
    };
    reader.onerror = () => setFormError('Could not read the selected file.');
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setFormError('Document title is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const keyDetails = form.keyDetailsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);

      const payload = {
        title: form.title.trim(),
        category: form.category,
        docNumber: form.docNumber.trim(),
        holderName: form.holderName.trim(),
        issuer: form.issuer.trim(),
        issueDate: form.issueDate.trim(),
        expiryDate: form.expiryDate.trim(),
        notes: form.notes.trim(),
        keyDetails,
      };

      if (editingId) {
        await updateDocumentRecord(editingId, payload);
      } else {
        await createDocumentRecord(uid, payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save document.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await removeDocumentRecord(docId);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete document.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">Smart Document Vault</h2>
          <p className="text-sm text-slate-500">
            Scan photos or PDFs to extract dates and policy details automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add / Scan Document</span>
        </button>
      </div>

      {/* Quick Storage Folders (RC, Insurance, PUC, DL) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'RC Book', filter: 'Vehicle' as const, match: 'rc' },
          { label: 'Insurance', filter: 'Insurance' as const, match: 'insurance' },
          { label: 'PUC Certificate', filter: 'Vehicle' as const, match: 'puc' },
          { label: 'Driving License (DL)', filter: 'Personal ID' as const, match: 'license' },
        ].map((folder) => {
          const count = documents.filter(
            (d) =>
              d.title.toLowerCase().includes(folder.match) ||
              (folder.match === 'license' && d.title.toLowerCase().includes('dl')) ||
              (folder.match === 'insurance' && d.category === 'Insurance')
          ).length;
          return (
            <button
              key={folder.label}
              type="button"
              onClick={() => {
                setCatFilter(folder.filter);
                setSearch(folder.match === 'insurance' ? '' : folder.match === 'license' ? '' : folder.match);
              }}
              className="bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 text-left transition-colors"
            >
              <p className="text-sm font-semibold text-slate-900">{folder.label}</p>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {count} stored
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto w-fit max-w-full">
          {(['All', ...CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                catFilter === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ExpiryStatus)}
            aria-label="Filter by expiry status"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="all">All statuses</option>
            <option value="expired">Expired</option>
            <option value="expiring">Expiring within 30d</option>
            <option value="valid">Valid</option>
            <option value="none">No expiry</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, number, issuer..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Document Table / List */}
      {documents.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <FileScan className="w-8 h-8 mx-auto text-slate-400" strokeWidth={1.5} />
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">Your vault is empty</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Add your vehicle registration, driver&apos;s license, insurance certificate, or travel bookings. Only structured metadata is stored in the cloud vault.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Scan First Document</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No documents match the current filters.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-3 px-5">Document</th>
                <th className="py-3 px-4">Number</th>
                <th className="py-3 px-4">Expiry</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map(({ doc, expiry }) => (
                <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-5 align-top">
                    <p className="font-medium text-slate-900">{doc.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {doc.category}
                      {doc.issuer ? ` · ${doc.issuer}` : ''}
                      {doc.holderName ? ` · ${doc.holderName}` : ''}
                    </p>
                    {doc.keyDetails && doc.keyDetails.length > 0 && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                        {doc.keyDetails.join(' · ')}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 align-top font-mono text-xs text-slate-700 whitespace-nowrap">
                    {doc.docNumber || '—'}
                  </td>
                  <td className="py-3.5 px-4 align-top font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                    {formatShortDate(doc.expiryDate)}
                  </td>
                  <td className="py-3.5 px-4 align-top whitespace-nowrap">
                    <span
                      className={`text-xs font-medium ${
                        expiry.status === 'expired'
                          ? 'text-red-700'
                          : expiry.status === 'expiring'
                          ? 'text-amber-700'
                          : expiry.status === 'valid'
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {expiry.label}
                    </span>
                  </td>
                  <td className="py-3.5 px-5 align-top">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onAskAboutDocument(
                            `Tell me what I should check or prepare for renewing or traveling with "${doc.title}" (${doc.category}, expires ${doc.expiryDate || 'no date listed'}). Key details: ${(doc.keyDetails || []).join('; ') || doc.notes || 'none'}.`
                          )
                        }
                        aria-label={`Ask assistant about ${doc.title}`}
                        className="p-1.5 text-slate-500 hover:text-blue-700 rounded-md hover:bg-blue-50 transition-colors"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(doc)}
                        aria-label={`Edit ${doc.title}`}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        aria-label={`Delete ${doc.title}`}
                        className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Scan / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 overflow-y-auto">
          <div className="animate-modal-enter bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {editingId ? 'Edit document' : 'Add or scan document'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5">
              {/* AI Extraction Box */}
              {!editingId && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">Auto-fill with AI scanner</p>
                      <p className="text-xs text-slate-500">
                        Upload JPG/PNG/PDF (max 10 MB) or paste text below. Raw files are not stored.
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={extracting}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {extracting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>{extracting ? 'Scanning...' : 'Upload File'}</span>
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <textarea
                      rows={2}
                      value={rawPaste}
                      onChange={(e) => setRawPaste(e.target.value)}
                      placeholder="Or paste email confirmation / policy text..."
                      className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
                    />
                    <button
                      type="button"
                      disabled={extracting || !rawPaste.trim()}
                      onClick={() => void runExtraction({ rawText: rawPaste })}
                      className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap self-end"
                    >
                      Extract
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="docTitle" className="block text-xs font-medium text-slate-700 mb-1">
                    Title
                  </label>
                  <input
                    id="docTitle"
                    type="text"
                    required
                    maxLength={140}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Comprehensive Auto Insurance"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="docCat" className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    id="docCat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as DocumentCategory })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="docNumber" className="block text-xs font-medium text-slate-700 mb-1">
                    Document / policy number
                  </label>
                  <input
                    id="docNumber"
                    type="text"
                    maxLength={80}
                    value={form.docNumber}
                    onChange={(e) => setForm({ ...form, docNumber: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="docHolder" className="block text-xs font-medium text-slate-700 mb-1">
                    Holder / vehicle
                  </label>
                  <input
                    id="docHolder"
                    type="text"
                    maxLength={120}
                    value={form.holderName}
                    onChange={(e) => setForm({ ...form, holderName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="docIssuer" className="block text-xs font-medium text-slate-700 mb-1">
                    Issuer / provider
                  </label>
                  <input
                    id="docIssuer"
                    type="text"
                    maxLength={120}
                    value={form.issuer}
                    onChange={(e) => setForm({ ...form, issuer: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="docIssue" className="block text-xs font-medium text-slate-700 mb-1">
                    Issue date
                  </label>
                  <input
                    id="docIssue"
                    type="date"
                    value={form.issueDate}
                    onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="docExpiry" className="block text-xs font-medium text-slate-700 mb-1">
                    Expiry date
                  </label>
                  <input
                    id="docExpiry"
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="docDetails" className="block text-xs font-medium text-slate-700 mb-1">
                    Key details (one per line)
                  </label>
                  <textarea
                    id="docDetails"
                    rows={2}
                    value={form.keyDetailsText}
                    onChange={(e) => setForm({ ...form, keyDetailsText: e.target.value })}
                    placeholder="Roadside assistance included&#10;Collision deductible $500"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="docNotes" className="block text-xs font-medium text-slate-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    id="docNotes"
                    rows={2}
                    maxLength={1000}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
                  />
                </div>
              </div>

              {formError && (
                <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingId ? 'Save Changes' : 'Save Document'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
