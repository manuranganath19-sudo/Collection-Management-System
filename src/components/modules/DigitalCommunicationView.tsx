import React, { useState } from 'react';
import { Plus, Send, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { CommunicationTemplate } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';
import { StatusText } from '../ui/KpiCard';

export function DigitalCommunicationView() {
  const { templates, campaigns, saveTemplate, createCampaign, canPerform, pushToast } = useApp();

  const [tab, setTab] = useState<'templates' | 'campaigns'>('templates');
  const [tplModal, setTplModal] = useState<CommunicationTemplate | null>(null);
  const [campModal, setCampModal] = useState(false);

  const [campForm, setCampForm] = useState({
    name: '',
    channel: 'WhatsApp' as 'SMS' | 'WhatsApp' | 'Email' | 'IVR',
    templateId: templates[0]?.id || 'TPL-001',
    audience: 'South Zone DPD 1-30 Borrowers',
    schedule: '2026-12-05 09:30 AM',
    status: 'Active' as 'Active' | 'Scheduled' | 'Completed',
  });

  const canManageTemplates = canPerform('digital_communication', 'create');
  const canCreateCampaign = canPerform('digital_communication', 'createCampaign');

  const renderPreview = (content: string) =>
    content
      .replace(/\{name\}/g, 'Lakshmi Devi')
      .replace(/\{amt\}/g, '2,450')
      .replace(/\{date\}/g, '06 Dec 2026')
      .replace(/\{upi_link\}/g, 'https://pay.iiflsamasta.in/u/98421');

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplModal) return;
    saveTemplate({ ...tplModal, updatedAt: new Date().toISOString().slice(0, 10) });
    setTplModal(null);
  };

  const handleLaunchCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campForm.name.trim()) return;
    createCampaign(campForm);
    setCampModal(false);
    setCampForm({ ...campForm, name: '' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Digital Communication Center
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Omnichannel templates (SMS, WhatsApp, Email, IVR) with dynamic placeholders and automated collection campaigns
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canManageTemplates}
            onClick={() =>
              setTplModal({
                id: `TPL-${String(templates.length + 1).padStart(3, '0')}`,
                name: '',
                channel: 'WhatsApp',
                content: 'Dear {name}, your EMI of Rs.{amt} is due on {date}. Pay instantly: {upi_link}',
                active: true,
                updatedAt: '2026-12-04',
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5" /> New Template
          </button>
          <button
            type="button"
            disabled={!canCreateCampaign}
            onClick={() => setCampModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] disabled:opacity-45"
          >
            <Send className="w-3.5 h-3.5" /> Create Campaign
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit text-xs">
        <button
          type="button"
          onClick={() => setTab('templates')}
          className={`px-3.5 py-1.5 rounded-md font-medium ${
            tab === 'templates' ? 'bg-white dark:bg-slate-900 text-[#0052CC] font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Communication Templates ({templates.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('campaigns')}
          className={`px-3.5 py-1.5 rounded-md font-medium ${
            tab === 'campaigns' ? 'bg-white dark:bg-slate-900 text-[#0052CC] font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Digital Campaigns &amp; Funnel KPIs ({campaigns.length})
        </button>
      </div>

      {tab === 'templates' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div key={tpl.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#0052CC] dark:text-blue-400">
                    {tpl.id} · {tpl.channel}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{tpl.name}</h3>
                </div>
                <StatusText label={tpl.active ? 'Active' : 'Paused'} tone={tpl.active ? 'success' : 'neutral'} />
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-300 leading-relaxed">
                {tpl.content}
              </div>

              <div className="text-[11px] text-slate-500">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Live Preview: </span>
                {renderPreview(tpl.content)}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-[11px] text-slate-400">Updated {tpl.updatedAt}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (!canManageTemplates) {
                      pushToast('Template editing requires HO permission', 'warning');
                      return;
                    }
                    setTplModal({ ...tpl });
                  }}
                  className="font-medium text-[#0052CC] dark:text-blue-400 hover:underline"
                >
                  Edit Template
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {campaigns.map((c) => {
            const steps = [
              { label: 'Sent', value: c.sent },
              { label: 'Delivered', value: c.delivered },
              { label: 'Opened', value: c.opened },
              { label: 'Clicked', value: c.clicked },
              { label: 'Paid', value: c.paid },
            ];
            return (
              <div key={c.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-[#0052CC] dark:text-blue-400">
                      {c.id} · {c.channel} · Template {c.templateId}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">{c.name}</h3>
                    <p className="text-xs text-slate-500">
                      Audience: {c.audience} · Schedule: {c.schedule}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatusText label={c.status} tone={c.status === 'Active' ? 'info' : c.status === 'Completed' ? 'success' : 'warning'} />
                    <div className="text-sm font-mono font-bold text-[#36B37E] mt-1">{formatINR(c.recoveredAmount)}</div>
                  </div>
                </div>

                {/* Funnel KPIs: Sent -> Delivered -> Opened -> Clicked -> Paid */}
                <div className="grid grid-cols-5 gap-2">
                  {steps.map((st) => {
                    const pct = c.sent > 0 ? Math.round((st.value / c.sent) * 100) : 0;
                    return (
                      <div key={st.label} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
                        <div className="text-[11px] text-slate-500">{st.label}</div>
                        <div className="text-base font-bold font-mono mt-0.5 text-slate-900 dark:text-slate-100">{st.value}</div>
                        <div className="text-[11px] font-mono text-[#0052CC] dark:text-blue-400">{pct}%</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Template Editor Modal */}
      {tplModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleSaveTemplate} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg p-5 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Manage Communication Template ({tplModal.id})</h3>
              <button type="button" onClick={() => setTplModal(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Template Name</label>
                <input
                  value={tplModal.name}
                  onChange={(e) => setTplModal({ ...tplModal, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  required
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Channel</label>
                <select
                  value={tplModal.channel}
                  onChange={(e) => setTplModal({ ...tplModal, channel: e.target.value as CommunicationTemplate['channel'] })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="SMS">SMS</option>
                  <option value="Email">Email</option>
                  <option value="IVR">IVR</option>
                </select>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium">Message Content</label>
                <div className="flex gap-1">
                  {['{name}', '{amt}', '{date}', '{upi_link}'].map((ph) => (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => setTplModal({ ...tplModal, content: `${tplModal.content} ${ph}` })}
                      className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-100 dark:bg-slate-800 text-[#0052CC]"
                    >
                      +{ph}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={4}
                value={tplModal.content}
                onChange={(e) => setTplModal({ ...tplModal, content: e.target.value })}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                required
              />
              <div className="mt-2 p-2.5 rounded bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300">
                <strong>Preview:</strong> {renderPreview(tplModal.content)}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setTplModal(null)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 font-semibold rounded-lg bg-[#0052CC] text-white">
                Save Template
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Campaign Modal */}
      {campModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleLaunchCampaign} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Launch Digital Collection Campaign</h3>
              <button type="button" onClick={() => setCampModal(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Campaign Name</label>
              <input value={campForm.name} onChange={(e) => setCampForm({ ...campForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Channel</label>
                <select value={campForm.channel} onChange={(e) => setCampForm({ ...campForm, channel: e.target.value as typeof campForm.channel })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="SMS">SMS</option>
                  <option value="Email">Email</option>
                  <option value="IVR">IVR</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Template</label>
                <select value={campForm.templateId} onChange={(e) => setCampForm({ ...campForm, templateId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Target Audience</label>
              <input value={campForm.audience} onChange={(e) => setCampForm({ ...campForm, audience: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-medium mb-1">Schedule</label>
              <input value={campForm.schedule} onChange={(e) => setCampForm({ ...campForm, schedule: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCampModal(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold rounded-lg bg-[#0052CC] text-white">Launch Campaign</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
