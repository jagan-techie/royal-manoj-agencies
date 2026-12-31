import { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  BookOpen,
  MessageSquare,
  HelpCircle,
  Sliders,
  Upload,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Plus,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { assetUrl } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import type {
  PanduAnalytics,
  PanduKnowledgeDoc,
  PanduConversationSummary,
  PanduUnansweredItem,
  PanduConfigData,
} from './panduTypes';

type SubTab = 'analytics' | 'knowledge' | 'conversations' | 'unanswered' | 'config';

export function PanduAdminPanel() {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<SubTab>('analytics');
  const [analytics, setAnalytics] = useState<PanduAnalytics | null>(null);
  const [docs, setDocs] = useState<PanduKnowledgeDoc[]>([]);
  const [conversations, setConversations] = useState<PanduConversationSummary[]>([]);
  const [unanswered, setUnanswered] = useState<PanduUnansweredItem[]>([]);
  const [config, setConfig] = useState<PanduConfigData | null>(null);
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [aiMode, setAiMode] = useState<'openai' | 'grounded_local'>('grounded_local');
  const [loading, setLoading] = useState(false);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [adminReplyDraft, setAdminReplyDraft] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});

  // Upload document form
  const [docForm, setDocForm] = useState({
    title: '',
    category: 'general',
    vehicleModel: '',
    productCategory: '',
    content: '',
  });
  const [docFile, setDocFile] = useState<File | null>(null);

  // Quick FAQ form
  const [faqForm, setFaqForm] = useState({
    title: '',
    question: '',
    answer: '',
    category: 'faq',
    vehicleModel: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [anRes, docRes, convRes, unRes, cfgRes] = await Promise.all([
        apiRequest<{ analytics: PanduAnalytics }>('/pandu/admin/analytics'),
        apiRequest<{ documents: PanduKnowledgeDoc[] }>('/pandu/admin/knowledge'),
        apiRequest<{ conversations: PanduConversationSummary[] }>('/pandu/admin/conversations'),
        apiRequest<{ items: PanduUnansweredItem[] }>('/pandu/admin/unanswered'),
        apiRequest<{
          config: PanduConfigData;
          apiKeyConfigured: boolean;
          aiMode: 'openai' | 'grounded_local';
        }>('/pandu/admin/config'),
      ]);
      setAnalytics(anRes.analytics);
      setDocs(docRes.documents || []);
      setConversations(convRes.conversations || []);
      setUnanswered(unRes.items || []);
      setConfig(cfgRes.config);
      setApiKeyConfigured(cfgRes.apiKeyConfigured);
      setAiMode(cfgRes.aiMode);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (docFile) {
        const fd = new FormData();
        fd.append('file', docFile);
        fd.append('title', docForm.title || docFile.name);
        fd.append('category', docForm.category);
        fd.append('vehicleModel', docForm.vehicleModel);
        fd.append('productCategory', docForm.productCategory);
        await apiRequest('/pandu/admin/knowledge', { method: 'POST', body: fd });
      } else {
        await apiRequest('/pandu/admin/knowledge', {
          method: 'POST',
          body: docForm as unknown as BodyInit,
        });
      }
      setDocForm({ title: '', category: 'general', vehicleModel: '', productCategory: '', content: '' });
      setDocFile(null);
      showToast('Knowledge document indexed!', 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/pandu/admin/knowledge/faq', {
        method: 'POST',
        body: faqForm as unknown as BodyInit,
      });
      setFaqForm({ title: '', question: '', answer: '', category: 'faq', vehicleModel: '' });
      showToast('Verified FAQ added to PANDU knowledge base!', 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleReindexAll = async () => {
    try {
      const res = await apiRequest<{ reindexedCount: number }>('/pandu/admin/knowledge/reindex-all', {
        method: 'POST',
      });
      showToast(`Re-indexed ${res.reindexedCount} document(s).`, 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleReindexOne = async (id: string) => {
    try {
      await apiRequest(`/pandu/admin/knowledge/${id}/reindex`, { method: 'POST' });
      showToast('Document re-indexed.', 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleDeleteDoc = async (id: string) => {
    try {
      await apiRequest(`/pandu/admin/knowledge/${id}`, { method: 'DELETE' });
      showToast('Knowledge document removed.', 'info');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleResolveUnanswered = async (id: string, addToKnowledgeBase: boolean) => {
    try {
      const verifiedAnswer = (answerDrafts[id] || '').trim();
      if (addToKnowledgeBase && !verifiedAnswer) {
        showToast('Enter a verified answer before adding to the knowledge base.', 'error');
        return;
      }
      await apiRequest(`/pandu/admin/unanswered/${id}/resolve`, {
        method: 'POST',
        body: { verifiedAnswer, addToKnowledgeBase } as unknown as BodyInit,
      });
      showToast(
        addToKnowledgeBase ? 'Verified answer promoted to Knowledge Base!' : 'Marked resolved.',
        'success'
      );
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleUpdateConversation = async (id: string, status: 'resolved' | 'active' | 'needs_human') => {
    try {
      await apiRequest(`/pandu/admin/conversations/${id}`, {
        method: 'PATCH',
        body: { status, adminReply: adminReplyDraft } as unknown as BodyInit,
      });
      showToast('Conversation updated.', 'success');
      setAdminReplyDraft('');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    try {
      await apiRequest('/pandu/admin/config', {
        method: 'PUT',
        body: config as unknown as BodyInit,
      });
      showToast('PANDU AI configuration saved!', 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const selectedConv = conversations.find((c) => c._id === selectedConvId) || null;

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-transparent">
            <img
              src={assetUrl('/images/pandu-avatar.png')}
              alt="PANDU"
              draggable={false}
              className="h-full w-full select-none object-contain drop-shadow-md"
            />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              PANDU AI Management
            </h2>
            <p className="text-xs text-[#96A5BD]">
              Parts Assistant &amp; Navigation for Dependable Utility · Live DB + RAG Control Center
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              aiMode === 'openai'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-[#F49B5A]/40 bg-[#F49B5A]/15 text-[#FCD0AD]'
            }`}
          >
            <Lock className="h-3 w-3" />
            {aiMode === 'openai' ? 'OpenAI Tool-Calling Mode' : 'Grounded Local Mode'}
          </span>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="btn-secondary py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'analytics', label: 'Analytics', icon: BarChart3 },
            { id: 'knowledge', label: `Knowledge Base (${docs.length})`, icon: BookOpen },
            { id: 'conversations', label: `Chats (${conversations.length})`, icon: MessageSquare },
            {
              id: 'unanswered',
              label: `Unanswered (${unanswered.filter((u) => u.status === 'open').length})`,
              icon: HelpCircle,
            },
            { id: 'config', label: 'AI Config', icon: Sliders },
          ] as { id: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
              subTab === t.id
                ? 'border-[#F49B5A] bg-[#F49B5A]/20 text-[#FCD0AD]'
                : 'border-white/10 bg-[#0E172B] text-[#96A5BD] hover:text-white'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* 1. ANALYTICS */}
      {subTab === 'analytics' && analytics && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Conversations', value: analytics.totalConversations },
              { label: 'Customer Questions', value: analytics.totalUserQuestions },
              { label: 'Orders via PANDU', value: analytics.ordersCreatedViaPandu ?? 0 },
              { label: 'Quotations via PANDU', value: analytics.quotationsCreatedViaPandu ?? 0 },
              { label: 'Handoff Requests', value: analytics.handoffRequests },
              { label: 'Unanswered Open', value: analytics.unansweredOpen },
              { label: 'Knowledge Docs', value: analytics.totalKnowledgeDocs },
              {
                label: 'Satisfaction',
                value: analytics.satisfactionPct != null ? `${analytics.satisfactionPct}%` : '—',
              },
            ].map((k) => (
              <div key={k.label} className="glass-panel rounded-xl p-4">
                <div className="text-[11px] text-[#96A5BD]">{k.label}</div>
                <div className="mt-1 font-display text-2xl font-bold text-white">{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card-surface rounded-2xl p-5">
              <h3 className="mb-3 font-display text-base font-bold text-white">
                Most Searched Parts &amp; Queries
              </h3>
              {analytics.mostSearched.length === 0 ? (
                <p className="text-xs text-[#6C7D99]">No searches recorded yet.</p>
              ) : (
                <div className="divide-y divide-white/[0.06] text-xs">
                  {analytics.mostSearched.map((s) => (
                    <div key={s.query} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{s.query}</div>
                        {s.productName && (
                          <div className="truncate text-[11px] text-[#96A5BD]">
                            → {s.productName} ({s.partNumber})
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] ${
                            s.matched
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {s.matched ? 'Matched' : 'No Match'}
                        </span>
                        <span className="font-mono font-semibold text-[#F8B17C]">{s.count}×</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card-surface rounded-2xl p-5">
              <h3 className="mb-3 font-display text-base font-bold text-white">
                Frequently Asked Customer Messages
              </h3>
              {analytics.frequentlyAsked.length === 0 ? (
                <p className="text-xs text-[#6C7D99]">No customer messages recorded yet.</p>
              ) : (
                <div className="divide-y divide-white/[0.06] text-xs">
                  {analytics.frequentlyAsked.map((f) => (
                    <div key={f.question} className="flex items-center justify-between gap-2 py-2.5">
                      <span className="truncate text-[#CCD5E3]">{f.question}</span>
                      <span className="shrink-0 font-mono font-semibold text-[#F8B17C]">
                        {f.count}×
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. KNOWLEDGE BASE */}
      {subTab === 'knowledge' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Upload Document */}
            <form onSubmit={handleUploadDoc} className="glass-panel space-y-3 rounded-2xl p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
                <Upload className="h-4 w-4 text-[#F49B5A]" /> Upload Knowledge Document
              </h3>
              <input
                placeholder="Document title"
                value={docForm.title}
                onChange={(e) => setDocForm((f) => ({ ...f, title: e.target.value }))}
                className="input-field text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={docForm.category}
                  onChange={(e) => setDocForm((f) => ({ ...f, category: e.target.value }))}
                  className="input-field text-sm"
                >
                  <option value="general">General</option>
                  <option value="shop_info">Shop Info &amp; Policies</option>
                  <option value="wholesale">Wholesale Rules</option>
                  <option value="technical">Technical Guide</option>
                  <option value="compatibility">Vehicle Compatibility</option>
                  <option value="faq">FAQ</option>
                </select>
                <input
                  placeholder="Vehicle model (optional)"
                  value={docForm.vehicleModel}
                  onChange={(e) => setDocForm((f) => ({ ...f, vehicleModel: e.target.value }))}
                  className="input-field text-sm"
                />
              </div>
              <input
                type="file"
                accept=".txt,.csv,.json,.md,.pdf,.docx"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="block w-full rounded-xl border border-dashed border-white/20 bg-[#060B16] p-2.5 text-xs text-[#96A5BD] file:mr-3 file:rounded-lg file:border-0 file:bg-[#F49B5A]/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#FCD0AD]"
              />
              <textarea
                rows={3}
                placeholder="Or paste verified text content directly..."
                value={docForm.content}
                onChange={(e) => setDocForm((f) => ({ ...f, content: e.target.value }))}
                className="input-field text-sm"
              />
              <button type="submit" className="btn-primary py-2 text-xs">
                <Upload className="h-3.5 w-3.5" /> Ingest &amp; Index Document
              </button>
            </form>

            {/* Quick FAQ Entry */}
            <form onSubmit={handleAddFaq} className="glass-panel space-y-3 rounded-2xl p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
                <Plus className="h-4 w-4 text-[#F49B5A]" /> Add Verified FAQ
              </h3>
              <input
                required
                placeholder="Short title (e.g. Bolero Delivery Policy)"
                value={faqForm.title}
                onChange={(e) => setFaqForm((f) => ({ ...f, title: e.target.value }))}
                className="input-field text-sm"
              />
              <input
                required
                placeholder="Customer question"
                value={faqForm.question}
                onChange={(e) => setFaqForm((f) => ({ ...f, question: e.target.value }))}
                className="input-field text-sm"
              />
              <textarea
                required
                rows={3}
                placeholder="Approved verified answer (never invent promises)"
                value={faqForm.answer}
                onChange={(e) => setFaqForm((f) => ({ ...f, answer: e.target.value }))}
                className="input-field text-sm"
              />
              <input
                placeholder="Vehicle tag (optional, e.g. Bolero Pickup)"
                value={faqForm.vehicleModel}
                onChange={(e) => setFaqForm((f) => ({ ...f, vehicleModel: e.target.value }))}
                className="input-field text-sm"
              />
              <button type="submit" className="btn-primary py-2 text-xs">
                <Plus className="h-3.5 w-3.5" /> Save &amp; Index FAQ
              </button>
            </form>
          </div>

          {/* Indexed Documents List */}
          <div className="card-surface rounded-2xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-white">
                Indexed Knowledge Documents
              </h3>
              <button type="button" onClick={handleReindexAll} className="btn-secondary py-1.5 text-xs">
                <RefreshCw className="h-3.5 w-3.5" /> Re-index All
              </button>
            </div>
            <div className="space-y-3">
              {docs.map((d) => (
                <div
                  key={d._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0A1326] p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-white">{d.title}</div>
                    <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-[#96A5BD]">
                      <span className="rounded bg-white/5 px-1.5 py-0.5">{d.category}</span>
                      <span>{d.fileName}</span>
                      <span>v{d.version}</span>
                      <span>{d.chunkCount} chunk(s)</span>
                      <span className={d.hasEmbeddings ? 'text-emerald-300' : 'text-[#96A5BD]'}>
                        {d.hasEmbeddings ? 'Hybrid Vector+KW' : 'Keyword Index'}
                      </span>
                    </div>
                    {d.extractionWarning && (
                      <div className="mt-1.5 flex items-start gap-1 text-[11px] text-amber-300">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{d.extractionWarning}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReindexOne(d._id)}
                      className="btn-secondary py-1.5 text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Re-index
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(d._id)}
                      className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10"
                      aria-label="Delete document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. CONVERSATIONS */}
      {subTab === 'conversations' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="card-surface max-h-[520px] space-y-2 overflow-y-auto rounded-2xl p-4 lg:col-span-1">
            {conversations.length === 0 ? (
              <p className="text-xs text-[#6C7D99]">No conversations recorded yet.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => setSelectedConvId(c._id)}
                  className={`w-full rounded-xl border p-3 text-left transition-all ${
                    selectedConvId === c._id
                      ? 'border-[#F49B5A] bg-[#F49B5A]/15'
                      : 'border-white/10 bg-[#0A1326] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-white">
                      {c.user?.name || `Guest (${c.sessionId.slice(0, 12)})`}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        c.status === 'needs_human'
                          ? 'bg-red-500/15 text-red-300'
                          : c.status === 'resolved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-white/10 text-[#CCD5E3]'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-[#96A5BD]">
                    {c.messages[c.messages.length - 1]?.content.slice(0, 60)}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="card-surface flex max-h-[520px] flex-col rounded-2xl p-4 lg:col-span-2">
            {!selectedConv ? (
              <div className="flex flex-1 items-center justify-center text-xs text-[#6C7D99]">
                Select a conversation on the left to inspect transcript and respond.
              </div>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {selectedConv.user?.name || 'Guest Session'} ({selectedConv.language})
                    </div>
                    <div className="font-mono text-[10px] text-[#96A5BD]">
                      {selectedConv.sessionId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpdateConversation(selectedConv._id, 'resolved')}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                  </button>
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
                  {selectedConv.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl p-2.5 ${
                        m.role === 'user'
                          ? 'ml-8 bg-[#F49B5A]/15 text-[#FCD0AD]'
                          : 'mr-8 bg-[#121D35] text-[#E4ECF7]'
                      }`}
                    >
                      <div className="mb-0.5 text-[10px] uppercase tracking-wider opacity-70">
                        {m.role} {m.feedback ? `· ${m.feedback}` : ''}
                      </div>
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2 border-t border-white/10 pt-3">
                  <input
                    placeholder="Record admin follow-up note / reply..."
                    value={adminReplyDraft}
                    onChange={(e) => setAdminReplyDraft(e.target.value)}
                    className="input-field flex-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdateConversation(selectedConv._id, 'resolved')}
                    className="btn-primary py-2 text-xs"
                  >
                    Save &amp; Resolve
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 4. UNANSWERED QUESTIONS */}
      {subTab === 'unanswered' && (
        <div className="space-y-3">
          {unanswered.length === 0 ? (
            <div className="card-surface rounded-2xl p-8 text-center text-sm text-[#6C7D99]">
              No unanswered questions logged yet.
            </div>
          ) : (
            unanswered.map((u) => (
              <div key={u._id} className="glass-panel space-y-3 rounded-2xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">{u.question}</div>
                    <div className="mt-0.5 text-[11px] text-[#96A5BD]">
                      Language: {u.language} · Reason: {u.reason}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      u.status === 'added_to_kb'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : u.status === 'resolved'
                          ? 'bg-sky-500/15 text-sky-300'
                          : 'bg-amber-500/15 text-amber-200'
                    }`}
                  >
                    {u.status}
                  </span>
                </div>
                {u.status === 'open' ? (
                  <>
                    <textarea
                      rows={2}
                      placeholder="Write admin-verified answer (customer messages are never auto-trusted)..."
                      value={answerDrafts[u._id] || ''}
                      onChange={(e) =>
                        setAnswerDrafts((prev) => ({ ...prev, [u._id]: e.target.value }))
                      }
                      className="input-field text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleResolveUnanswered(u._id, true)}
                        className="btn-primary py-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Verified Answer to KB
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveUnanswered(u._id, false)}
                        className="btn-secondary py-1.5 text-xs"
                      >
                        Mark Resolved
                      </button>
                    </div>
                  </>
                ) : (
                  u.verifiedAnswer && (
                    <div className="rounded-lg bg-[#0A1326] p-2.5 text-xs text-[#CCD5E3]">
                      <strong className="text-[#F8B17C]">Verified Answer:</strong> {u.verifiedAnswer}
                    </div>
                  )
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. AI CONFIGURATION */}
      {subTab === 'config' && config && (
        <form onSubmit={handleSaveConfig} className="glass-panel space-y-4 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0A1326] p-3.5 text-xs">
            <div className="flex items-center gap-2 text-[#CCD5E3]">
              <Lock className="h-4 w-4 text-[#F49B5A]" />
              <span>
                OpenAI API key is strictly backend-only (<code>server/.env</code> →{' '}
                <code>OPENAI_API_KEY</code>) and is never exposed to the browser.
              </span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-semibold ${
                apiKeyConfigured
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-amber-500/15 text-amber-200'
              }`}
            >
              {apiKeyConfigured ? 'API Key Configured' : 'Not Set (Grounded Local Mode)'}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label-field">Assistant Enabled</label>
              <select
                value={config.enabled ? 'yes' : 'no'}
                onChange={(e) => setConfig({ ...config, enabled: e.target.value === 'yes' })}
                className="input-field text-sm"
              >
                <option value="yes">Enabled</option>
                <option value="no">Disabled</option>
              </select>
            </div>
            <div>
              <label className="label-field">OpenAI Model</label>
              <input
                value={config.modelName}
                onChange={(e) => setConfig({ ...config, modelName: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-field">Default Language</label>
              <select
                value={config.defaultLanguage}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    defaultLanguage: e.target.value as PanduConfigData['defaultLanguage'],
                  })
                }
                className="input-field text-sm"
              >
                <option value="auto">Auto (English / Telugu / Tinglish)</option>
                <option value="en">English</option>
                <option value="te">Telugu</option>
                <option value="hi">Hindi</option>
              </select>
            </div>
            <div>
              <label className="label-field">Max Tokens</label>
              <input
                type="number"
                min={150}
                max={2000}
                value={config.maxTokens}
                onChange={(e) => setConfig({ ...config, maxTokens: Number(e.target.value) })}
                className="input-field text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Confidence Threshold (0.05 – 0.95)</label>
              <input
                type="number"
                step={0.05}
                min={0.05}
                max={0.95}
                value={config.confidenceThreshold}
                onChange={(e) =>
                  setConfig({ ...config, confidenceThreshold: Number(e.target.value) })
                }
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-field">Daily Message Limit</label>
              <input
                type="number"
                min={10}
                max={1000}
                value={config.dailyMessageLimit}
                onChange={(e) =>
                  setConfig({ ...config, dailyMessageLimit: Number(e.target.value) })
                }
                className="input-field text-sm"
              />
            </div>
          </div>

          <div>
            <label className="label-field">Fallback Message</label>
            <textarea
              rows={2}
              value={config.fallbackMessage}
              onChange={(e) => setConfig({ ...config, fallbackMessage: e.target.value })}
              className="input-field text-sm"
            />
          </div>

          <div>
            <label className="label-field">System Prompt</label>
            <textarea
              rows={8}
              value={config.systemPrompt}
              onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
              className="input-field font-mono text-xs leading-relaxed"
            />
          </div>

          <button type="submit" className="btn-primary">
            Save AI Configuration
          </button>
        </form>
      )}
    </div>
  );
}
