import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  PhoneCall,
  Search,
  Sparkles,
  ThumbsUp,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { INDIAN_STATES } from '../data/defaults';
import {
  formatSupabaseError,
  getSupabaseClient,
} from '../lib/supabase';
import { buildWhatsAppUrl, normalizeIndianMobile } from '../lib/utils';
import type { InterestType, LeadRecord, LeadStatus } from '../types';

interface AdminLeadsTabProps {
  leads: LeadRecord[];
  loading: boolean;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onLeadsChanged: () => Promise<void> | void;
  initialViewLeadId?: string | null;
  onClearInitialViewLead?: () => void;
}

export const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Interested',
  'Follow-up',
  'Converted',
  'Not Interested',
];

const INTEREST_OPTIONS: InterestType[] = [
  'Work From Home Business Opportunity',
  'Product Information',
  'Both',
];

const INTEREST_FILTERS: ('All' | InterestType)[] = [
  'All',
  'Work From Home Business Opportunity',
  'Product Information',
  'Both',
];

export function formatLeadDateTime(iso: string | null): string {
  if (!iso) return 'Just now';
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function formatLeadDateShort(iso: string | null): string {
  if (!iso) return 'Just now';
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  const styles: Record<
    LeadStatus,
    { bg: string; text: string; border: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    New: {
      bg: 'bg-[#F8EFE0]',
      text: 'text-[#8A631E]',
      border: 'border-[#C9A45C]/65',
      icon: Sparkles,
    },
    Contacted: {
      bg: 'bg-[#EFF6FF]',
      text: 'text-[#1E40AF]',
      border: 'border-[#93C5FD]',
      icon: PhoneCall,
    },
    Interested: {
      bg: 'bg-[#ECFDF5]',
      text: 'text-[#047857]',
      border: 'border-[#6EE7B7]',
      icon: ThumbsUp,
    },
    'Follow-up': {
      bg: 'bg-[#FFFBEB]',
      text: 'text-[#B45309]',
      border: 'border-[#FCD34D]',
      icon: Clock,
    },
    Converted: {
      bg: 'bg-[#E6F4EC]',
      text: 'text-[#14532D]',
      border: 'border-[#1B5E3A]/40',
      icon: CheckCircle2,
    },
    'Not Interested': {
      bg: 'bg-[#F3ECE1]',
      text: 'text-[#5C4738]',
      border: 'border-[#2C1E16]/20',
      icon: XCircle,
    },
  };

  const cfg = styles[status] || styles.New;
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

function escapeCsv(val: unknown, allowLeadingPlus = false): string {
  const s = String(val ?? '');
  const trimmedStart = s.trimStart();
  const isFormulaTrigger =
    trimmedStart.startsWith('=') ||
    trimmedStart.startsWith('-') ||
    trimmedStart.startsWith('@') ||
    s.startsWith('\t') ||
    s.startsWith('\r') ||
    (!allowLeadingPlus && trimmedStart.startsWith('+'));
  const safeVal = isFormulaTrigger ? `'${s}` : s;
  return `"${safeVal.replace(/"/g, '""')}"`;
}

export function AdminLeadsTab({
  leads,
  loading,
  onNotify,
  onLeadsChanged,
  initialViewLeadId,
  onClearInitialViewLead,
}: AdminLeadsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [interestFilter, setInterestFilter] = useState<'All' | InterestType>(
    'All',
  );
  const [statusFilter, setStatusFilter] = useState<'All' | LeadStatus>('All');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [selectedLead, setSelectedLead] = useState<LeadRecord | null>(null);
  const [editingLead, setEditingLead] = useState<LeadRecord | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    phone: string;
    email: string;
    city: string;
    state: string;
    interest: InterestType;
    status: LeadStatus;
    ageConfirmed: boolean;
    message: string;
  } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteLead, setConfirmDeleteLead] = useState<LeadRecord | null>(
    null,
  );

  // Sync initialViewLeadId when navigating from Overview recent leads
  const activeViewLead = useMemo(() => {
    if (selectedLead) {
      return leads.find((l) => l.id === selectedLead.id) || selectedLead;
    }
    if (initialViewLeadId) {
      return leads.find((l) => l.id === initialViewLeadId) || null;
    }
    return null;
  }, [leads, selectedLead, initialViewLeadId]);

  const metrics = useMemo(() => {
    const total = leads.length;
    const newLeads = leads.filter((l) => l.status === 'New').length;
    const contacted = leads.filter((l) => l.status === 'Contacted').length;
    const interested = leads.filter((l) => l.status === 'Interested').length;
    const converted = leads.filter((l) => l.status === 'Converted').length;

    return [
      { label: 'Total Leads', value: total },
      { label: 'New Leads', value: newLeads },
      { label: 'Contacted Leads', value: contacted },
      { label: 'Interested Leads', value: interested },
      { label: 'Converted Leads', value: converted },
    ];
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (interestFilter !== 'All') {
        if (interestFilter === 'Work From Home Business Opportunity') {
          if (
            lead.interest !== 'Work From Home Business Opportunity' &&
            lead.interest !== 'Work From Home Opportunity'
          ) {
            return false;
          }
        } else if (lead.interest !== interestFilter) {
          return false;
        }
      }
      if (statusFilter !== 'All' && lead.status !== statusFilter) {
        return false;
      }
      if (q) {
        const matchesName = lead.name.toLowerCase().includes(q);
        const matchesPhone = lead.phone.toLowerCase().includes(q);
        const matchesCity = (lead.city || '').toLowerCase().includes(q);
        const matchesEmail = (lead.email || '').toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesCity && !matchesEmail) {
          return false;
        }
      }
      return true;
    });
  }, [leads, searchQuery, interestFilter, statusFilter]);

  const handleStatusChange = async (lead: LeadRecord, newStatus: LeadStatus) => {
    setUpdatingId(lead.id);
    try {
      const client = getSupabaseClient();
      const { error } = await client
        .from('leads')
        .update({ status: newStatus })
        .eq('id', lead.id);

      if (error) throw error;
      await onLeadsChanged();
      onNotify(`Updated ${lead.name} to "${newStatus}".`);
    } catch (error) {
      onNotify(
        `Unable to update lead status: ${formatSupabaseError(error)}`,
        'error',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const openEditModal = (lead: LeadRecord) => {
    setEditingLead(lead);
    setEditError(null);
    setEditForm({
      name: lead.name,
      phone: lead.phone,
      email: lead.email || '',
      city: lead.city || '',
      state: lead.state || '',
      interest: lead.interest,
      status: lead.status,
      ageConfirmed: Boolean(lead.ageConfirmed),
      message: lead.message || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead || !editForm || savingEdit) return;
    setEditError(null);

    const trimmedName = editForm.name.trim();
    const cleanedPhone = normalizeIndianMobile(editForm.phone);
    const trimmedEmail = editForm.email.trim();
    const trimmedCity = editForm.city.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setEditError('Full Name must be between 2 and 100 characters.');
      return;
    }
    if (!/^[6-9][0-9]{9}$/.test(cleanedPhone)) {
      setEditError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (
      trimmedEmail.length > 0 &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      setEditError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (trimmedCity.length === 1 || trimmedCity.length > 80) {
      setEditError('City must be empty or between 2 and 80 characters.');
      return;
    }

    const requiresAge =
      editForm.interest === 'Work From Home Business Opportunity' ||
      editForm.interest === 'Work From Home Opportunity' ||
      editForm.interest === 'Both';
    if (requiresAge && !editForm.ageConfirmed) {
      setEditError(
        'Business opportunity leads require 18+ age confirmation to be checked.',
      );
      return;
    }

    setSavingEdit(true);
    try {
      const client = getSupabaseClient();
      const trimmedState = editForm.state.trim();
      const trimmedMessage = editForm.message.trim();

      const { error } = await client
        .from('leads')
        .update({
          name: trimmedName,
          phone: cleanedPhone,
          email: trimmedEmail ? trimmedEmail.slice(0, 150) : null,
          city: trimmedCity ? trimmedCity.slice(0, 80) : null,
          state: trimmedState ? trimmedState.slice(0, 80) : null,
          interest: editForm.interest,
          status: editForm.status,
          age_confirmed: editForm.ageConfirmed,
          message: trimmedMessage ? trimmedMessage.slice(0, 1000) : null,
        })
        .eq('id', editingLead.id);

      if (error) throw error;
      await onLeadsChanged();
      onNotify(`Saved updated details for ${trimmedName}.`);
      setEditingLead(null);
      setEditForm(null);
    } catch (error) {
      setEditError(`Failed to save lead: ${formatSupabaseError(error)}`);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteLead = async () => {
    if (!confirmDeleteLead) return;
    const target = confirmDeleteLead;
    setConfirmDeleteLead(null);
    try {
      const client = getSupabaseClient();
      const { error } = await client.from('leads').delete().eq('id', target.id);
      if (error) throw error;

      if (selectedLead?.id === target.id) {
        setSelectedLead(null);
      }
      if (initialViewLeadId === target.id) {
        onClearInitialViewLead?.();
      }
      await onLeadsChanged();
      onNotify(`Removed lead record for ${target.name}.`);
    } catch (error) {
      onNotify(
        `Unable to delete lead: ${formatSupabaseError(error)}`,
        'error',
      );
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Lead ID',
      'Full Name',
      'Mobile Number',
      'Email',
      'City',
      'State',
      'Interest / Service',
      'Lead Status',
      'Age 18+ Confirmed',
      'Consent Given',
      'Message',
      'Submitted Date & Time',
    ];

    const rows = filteredLeads.map((l) => [
      escapeCsv(l.id),
      escapeCsv(l.name),
      escapeCsv(`+91 ${l.phone}`, true),
      escapeCsv(l.email || ''),
      escapeCsv(l.city || ''),
      escapeCsv(l.state || ''),
      escapeCsv(l.interest),
      escapeCsv(l.status),
      escapeCsv(l.ageConfirmed ? 'Yes' : 'No'),
      escapeCsv(l.consent ? 'Yes' : 'No'),
      escapeCsv(l.message || ''),
      escapeCsv(formatLeadDateTime(l.createdAt)),
    ]);

    const csvContent = [
      headers.map((h) => escapeCsv(h)).join(','),
      ...rows.map((r) => r.join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `sak-glow-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredLeads.length} lead(s) to CSV.`);
  };

  const closeViewModal = () => {
    setSelectedLead(null);
    onClearInitialViewLead?.();
  };

  return (
    <div className="space-y-6">
      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/12 p-4"
          >
            <p className="text-xs font-medium text-[#5C4738] truncate">
              {m.label}
            </p>
            <p className="font-mono text-2xl font-semibold text-[#2C1E16] tabular-nums mt-1.5">
              {loading ? '—' : m.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters & Export Toolbar */}
      <div className="rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/12 p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#5C4738] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, phone, city, email..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#2C1E16]/15 bg-white text-sm text-[#2C1E16] placeholder:text-[#5C4738]/50 focus:outline-none focus:border-[#96722E]"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'All' | LeadStatus)
            }
            className="px-3 py-2 rounded-lg border border-[#2C1E16]/15 bg-white text-sm text-[#2C1E16] focus:outline-none focus:border-[#96722E]"
          >
            <option value="All">All Statuses</option>
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by interest"
            value={interestFilter}
            onChange={(e) =>
              setInterestFilter(e.target.value as 'All' | InterestType)
            }
            className="px-3 py-2 rounded-lg border border-[#2C1E16]/15 bg-white text-sm text-[#2C1E16] focus:outline-none focus:border-[#96722E]"
          >
            {INTEREST_FILTERS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'All' ? 'All Interests' : opt}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredLeads.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#C9A45C]" />
          <span>Export CSV ({filteredLeads.length})</span>
        </button>
      </div>

      {/* Leads Table & Responsive Mobile Cards */}
      <div className="rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/12 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((r) => (
              <div
                key={r}
                className="h-11 rounded-lg bg-[#EAE0D0]/60 animate-pulse"
              />
            ))}
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-11 h-11 rounded-full bg-[#F3ECE1] border border-[#2C1E16]/10 flex items-center justify-center mx-auto mb-3">
              <Users className="w-5 h-5 text-[#96722E]" />
            </div>
            <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16] mb-1">
              No matching leads found
            </h3>
            <p className="text-sm text-[#5C4738]">
              {leads.length === 0
                ? 'Visitor enquiries submitted from the homepage form will appear here automatically.'
                : 'Try adjusting your search query or interest/status filters.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F3ECE1] border-b border-[#2C1E16]/10 text-[11px] font-semibold uppercase tracking-wider text-[#5C4738]">
                    <th className="py-3 px-4">Visitor</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">City / State</th>
                    <th className="py-3 px-4">Interest</th>
                    <th className="py-3 px-4">Date &amp; Time</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2C1E16]/8 text-sm">
                  {filteredLeads.map((lead) => (
                    <tr
                      key={lead.id}
                      className="hover:bg-[#F3ECE1]/45 transition-colors"
                    >
                      <td className="py-3.5 px-4 align-top">
                        <button
                          type="button"
                          onClick={() => setSelectedLead(lead)}
                          className="font-semibold text-[#2C1E16] hover:text-[#96722E] text-left cursor-pointer"
                        >
                          {lead.name}
                        </button>
                        {lead.email && (
                          <p className="text-xs text-[#5C4738] mt-0.5">
                            {lead.email}
                          </p>
                        )}
                        {lead.message && (
                          <p className="text-xs text-[#5C4738]/85 mt-1 max-w-xs line-clamp-1">
                            &ldquo;{lead.message}&rdquo;
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top font-mono text-xs tabular-nums text-[#2C1E16] whitespace-nowrap">
                        +91 {lead.phone}
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-[#5C4738]">
                        {lead.city || lead.state
                          ? [lead.city, lead.state].filter(Boolean).join(', ')
                          : 'Not provided'}
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs font-medium text-[#2C1E16] max-w-[180px]">
                        {lead.interest}
                      </td>
                      <td className="py-3.5 px-4 align-top font-mono text-xs tabular-nums text-[#5C4738] whitespace-nowrap">
                        {formatLeadDateTime(lead.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex flex-col gap-1.5 items-start">
                          <LeadStatusBadge status={lead.status} />
                          <select
                            aria-label={`Update status for ${lead.name}`}
                            value={lead.status}
                            disabled={updatingId === lead.id}
                            onChange={(e) =>
                              handleStatusChange(
                                lead,
                                e.target.value as LeadStatus,
                              )
                            }
                            className="px-2 py-1 rounded-md border border-[#2C1E16]/15 bg-white text-[11px] font-medium text-[#2C1E16] focus:outline-none focus:border-[#96722E] cursor-pointer"
                          >
                            {LEAD_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                Set: {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedLead(lead)}
                            title="View complete lead details"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#2C1E16]/15 text-[#2C1E16] hover:bg-[#EAE0D0] transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(lead)}
                            title="Edit lead details"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#2C1E16]/15 text-[#96722E] hover:bg-[#EAE0D0] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <a
                            href={buildWhatsAppUrl(
                              `91${lead.phone}`,
                              `Hello ${lead.name}! Thank you for your enquiry with SAK Glow & Wellness regarding ${lead.interest}. Let us connect and share complete details.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Contact on WhatsApp"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#2C1E16]/15 text-[#1B5E3A] hover:bg-[#EAE0D0] transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLead(lead)}
                            title="Delete lead"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#2C1E16]/15 text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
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

            {/* Mobile Card View */}
            <div className="lg:hidden divide-y divide-[#2C1E16]/10">
              {filteredLeads.map((lead) => (
                <div key={lead.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedLead(lead)}
                        className="font-semibold text-base text-[#2C1E16] text-left hover:text-[#96722E] cursor-pointer"
                      >
                        {lead.name}
                      </button>
                      <p className="font-mono text-xs tabular-nums text-[#5C4738] mt-0.5">
                        +91 {lead.phone}
                      </p>
                      {lead.email && (
                        <p className="text-xs text-[#5C4738] mt-0.5">
                          {lead.email}
                        </p>
                      )}
                    </div>
                    <LeadStatusBadge status={lead.status} />
                  </div>

                  <div className="text-xs text-[#5C4738] space-y-1">
                    <p>
                      <strong className="text-[#2C1E16]">Interest:</strong>{' '}
                      {lead.interest}
                    </p>
                    {(lead.city || lead.state) && (
                      <p>
                        <strong className="text-[#2C1E16]">Location:</strong>{' '}
                        {[lead.city, lead.state].filter(Boolean).join(', ')}
                      </p>
                    )}
                    <p className="font-mono tabular-nums">
                      {formatLeadDateTime(lead.createdAt)}
                    </p>
                    {lead.message && (
                      <p className="italic text-[#5C4738]/90 pt-1">
                        &ldquo;{lead.message}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2C1E16]/8">
                    <select
                      aria-label={`Update status for ${lead.name}`}
                      value={lead.status}
                      disabled={updatingId === lead.id}
                      onChange={(e) =>
                        handleStatusChange(lead, e.target.value as LeadStatus)
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-[#2C1E16]/15 bg-white text-xs font-medium text-[#2C1E16]"
                    >
                      {LEAD_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedLead(lead)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(lead)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#96722E] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <a
                        href={buildWhatsAppUrl(
                          `91${lead.phone}`,
                          `Hello ${lead.name}! Thank you for your enquiry with SAK Glow & Wellness regarding ${lead.interest}.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#1B5E3A] inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLead(lead)}
                        title="Delete lead"
                        className="p-1.5 rounded-lg border border-[#2C1E16]/15 text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* View Complete Lead Details Modal */}
      {activeViewLead && (
        <div
          className="fixed inset-0 z-50 bg-[#2C1E16]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={closeViewModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-xl w-full bg-[#FAF7F2] border border-[#2C1E16]/15 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#F3ECE1] border-b border-[#2C1E16]/10 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] text-[#96722E] uppercase tracking-wider tabular-nums">
                  {activeViewLead.id}
                </p>
                <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                  {activeViewLead.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeViewModal}
                aria-label="Close lead details"
                className="p-1.5 rounded-lg border border-[#2C1E16]/15 text-[#2C1E16] hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2C1E16]/10">
                <LeadStatusBadge status={activeViewLead.status} />
                <span className="font-mono text-xs text-[#5C4738] tabular-nums">
                  Submitted: {formatLeadDateTime(activeViewLead.createdAt)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-[#96722E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C4738]">
                      Mobile / WhatsApp
                    </p>
                    <p className="font-mono text-sm font-semibold text-[#2C1E16] tabular-nums">
                      +91 {activeViewLead.phone}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#96722E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C4738]">
                      Email Address
                    </p>
                    <p className="text-sm text-[#2C1E16] break-all">
                      {activeViewLead.email || 'Not provided'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#96722E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C4738]">
                      City &amp; State
                    </p>
                    <p className="text-sm text-[#2C1E16]">
                      {[activeViewLead.city, activeViewLead.state]
                        .filter(Boolean)
                        .join(', ') || 'Not provided'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#96722E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C4738]">
                      Interest / Service
                    </p>
                    <p className="text-sm font-medium text-[#2C1E16]">
                      {activeViewLead.interest}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#F3ECE1]/80 border border-[#2C1E16]/10 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C4738] mb-1">
                  Visitor Message / Notes
                </p>
                <p className="text-sm text-[#2C1E16] leading-relaxed whitespace-pre-wrap">
                  {activeViewLead.message || 'No additional message provided.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4738] pt-1">
                <span>
                  18+ Confirmed:{' '}
                  <strong className="text-[#2C1E16]">
                    {activeViewLead.ageConfirmed ? 'Yes' : 'No'}
                  </strong>
                </span>
                <span>
                  Contact Consent:{' '}
                  <strong className="text-[#2C1E16]">
                    {activeViewLead.consent ? 'Granted' : 'No'}
                  </strong>
                </span>
                <span className="font-mono tabular-nums">
                  Updated: {formatLeadDateTime(activeViewLead.updatedAt)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#2C1E16]/10">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeViewLead;
                      closeViewModal();
                      openEditModal(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C1E16]/20 text-xs font-semibold text-[#2C1E16] hover:bg-[#F3ECE1] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#96722E]" />
                    <span>Edit Lead</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteLead(activeViewLead)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#991B1B]/25 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                <a
                  href={buildWhatsAppUrl(
                    `91${activeViewLead.phone}`,
                    `Hello ${activeViewLead.name}! Thank you for your enquiry with SAK Glow & Wellness regarding ${activeViewLead.interest}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1B5E3A] text-white text-xs font-semibold hover:opacity-95"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Chat on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Lead Details Modal */}
      {editingLead && editForm && (
        <div
          className="fixed inset-0 z-50 bg-[#2C1E16]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            setEditingLead(null);
            setEditForm(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full bg-[#FAF7F2] border border-[#2C1E16]/15 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 bg-[#F3ECE1] border-b border-[#2C1E16]/10 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold text-[#96722E] uppercase tracking-wider">
                  Edit Lead Record
                </p>
                <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16]">
                  {editingLead.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingLead(null);
                  setEditForm(null);
                }}
                aria-label="Close edit modal"
                className="p-1.5 rounded-lg border border-[#2C1E16]/15 text-[#2C1E16] hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEdit}
              className="p-6 space-y-3.5 overflow-y-auto"
            >
              {editError && (
                <div className="rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, name: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={14}
                    value={editForm.phone}
                    onChange={(e) =>
                      setEditForm({ ...editForm, phone: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm text-[#2C1E16] font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  maxLength={150}
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({ ...editForm, email: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editForm.city}
                    onChange={(e) =>
                      setEditForm({ ...editForm, city: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
                    State
                  </label>
                  <select
                    value={editForm.state}
                    onChange={(e) =>
                      setEditForm({ ...editForm, state: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  >
                    <option value="">Not specified</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
                    Interest / Service *
                  </label>
                  <select
                    value={editForm.interest}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        interest: e.target.value as InterestType,
                      })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  >
                    {INTEREST_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
                    Lead Status *
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        status: e.target.value as LeadStatus,
                      })
                    }
                    className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm text-[#2C1E16]"
                  >
                    {LEAD_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2C1E16] mb-1">
                  Message / Follow-up Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={editForm.message}
                  onChange={(e) =>
                    setEditForm({ ...editForm, message: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#2C1E16]/15 bg-white px-3 py-2 text-sm text-[#2C1E16] resize-none"
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={editForm.ageConfirmed}
                  onChange={(e) =>
                    setEditForm({ ...editForm, ageConfirmed: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-[#2C1E16]/30 accent-[#2C1E16] cursor-pointer"
                />
                <span className="text-xs text-[#2C1E16] leading-snug">
                  Adult 18+ age confirmed (required for business opportunity
                  enquiries).
                </span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#2C1E16]/10">
                <button
                  type="button"
                  onClick={() => {
                    setEditingLead(null);
                    setEditForm(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3F2B20] disabled:opacity-60 cursor-pointer"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Lead Delete Dialog */}
      {confirmDeleteLead && (
        <div className="fixed inset-0 z-50 bg-[#2C1E16]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-[#FAF7F2] border border-[#2C1E16]/15 rounded-2xl p-6 shadow-xl">
            <h3 className="font-editorial text-2xl font-semibold text-[#2C1E16] mb-2">
              Delete Lead Record?
            </h3>
            <p className="text-sm text-[#5C4738] mb-5">
              Permanently remove the enquiry from{' '}
              <strong className="text-[#2C1E16]">
                {confirmDeleteLead.name}
              </strong>
              ? This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteLead(null)}
                className="px-4 py-2 rounded-lg border border-[#2C1E16]/15 text-xs font-medium text-[#2C1E16] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteLead}
                className="px-4 py-2 rounded-lg bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
