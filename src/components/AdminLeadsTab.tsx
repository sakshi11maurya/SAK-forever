import { useMemo, useState } from 'react';
import {
  Download,
  MessageCircle,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  buildWhatsAppUrl,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { InterestType, LeadRecord, LeadStatus } from '../types';

interface AdminLeadsTabProps {
  leads: LeadRecord[];
  loading: boolean;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const LEAD_STATUSES: LeadStatus[] = [
  'New',
  'Contacted',
  'Interested',
  'Follow-up',
  'Closed',
];

const INTEREST_FILTERS: ('All' | InterestType)[] = [
  'All',
  'Work From Home Business Opportunity',
  'Product Information',
  'Both',
];

function formatDate(ts: LeadRecord['submittedAt']): string {
  if (!ts) return 'Just now';
  try {
    return ts.toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

function escapeCsv(val: unknown): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function AdminLeadsTab({
  leads,
  loading,
  onNotify,
}: AdminLeadsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [interestFilter, setInterestFilter] = useState<'All' | InterestType>(
    'All',
  );
  const [statusFilter, setStatusFilter] = useState<'All' | LeadStatus>('All');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmDeleteLead, setConfirmDeleteLead] = useState<LeadRecord | null>(
    null,
  );

  const metrics = useMemo(() => {
    const total = leads.length;
    const newLeads = leads.filter((l) => l.leadStatus === 'New').length;
    const businessLeads = leads.filter(
      (l) =>
        l.interestType === 'Work From Home Business Opportunity' ||
        l.interestType === 'Work From Home Opportunity' ||
        l.interestType === 'Both',
    ).length;
    const productEnquiries = leads.filter(
      (l) =>
        l.interestType === 'Product Information' || l.interestType === 'Both',
    ).length;
    const contacted = leads.filter((l) => l.leadStatus === 'Contacted').length;
    const interested = leads.filter(
      (l) => l.leadStatus === 'Interested',
    ).length;

    return [
      { label: 'Total Leads', value: total },
      { label: 'New Leads', value: newLeads },
      { label: 'Business Opportunity', value: businessLeads },
      { label: 'Product Enquiries', value: productEnquiries },
      { label: 'Contacted Leads', value: contacted },
      { label: 'Interested Leads', value: interested },
    ];
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (interestFilter !== 'All') {
        if (interestFilter === 'Work From Home Business Opportunity') {
          if (
            lead.interestType !== 'Work From Home Business Opportunity' &&
            lead.interestType !== 'Work From Home Opportunity'
          ) {
            return false;
          }
        } else if (lead.interestType !== interestFilter) {
          return false;
        }
      }
      if (statusFilter !== 'All' && lead.leadStatus !== statusFilter) {
        return false;
      }
      if (q) {
        const matchesName = lead.fullName.toLowerCase().includes(q);
        const matchesPhone = lead.whatsappNumber.toLowerCase().includes(q);
        const matchesCity = lead.city.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesCity) {
          return false;
        }
      }
      return true;
    });
  }, [leads, searchQuery, interestFilter, statusFilter]);

  const handleStatusChange = async (lead: LeadRecord, newStatus: LeadStatus) => {
    setUpdatingId(lead.id);
    try {
      await updateDoc(doc(db, 'leads', lead.id), {
        fullName: lead.fullName,
        whatsappNumber: lead.whatsappNumber,
        ...(lead.email ? { email: lead.email } : {}),
        city: lead.city,
        state: lead.state,
        ageConfirmed: lead.ageConfirmed,
        interestType: lead.interestType,
        ...(lead.message ? { message: lead.message } : {}),
        consent: lead.consent,
        leadStatus: newStatus,
        submittedAt: lead.submittedAt,
        updatedAt: serverTimestamp(),
      });
      onNotify(`Updated ${lead.fullName} to "${newStatus}".`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `leads/${lead.id}`);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteLead = async () => {
    if (!confirmDeleteLead) return;
    const target = confirmDeleteLead;
    setConfirmDeleteLead(null);
    try {
      await deleteDoc(doc(db, 'leads', target.id));
      onNotify(`Removed lead record for ${target.fullName}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `leads/${target.id}`);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Full Name',
      'WhatsApp Number',
      'Email',
      'City',
      'State',
      'Interest Type',
      'Age 18+ Confirmed',
      'Consent Given',
      'Lead Status',
      'Message',
      'Enquiry Date',
    ];

    const rows = filteredLeads.map((l) => [
      escapeCsv(l.fullName),
      escapeCsv(l.whatsappNumber),
      escapeCsv(l.email || ''),
      escapeCsv(l.city),
      escapeCsv(l.state),
      escapeCsv(l.interestType),
      escapeCsv(l.ageConfirmed ? 'Yes' : 'No'),
      escapeCsv(l.consent ? 'Yes' : 'No'),
      escapeCsv(l.leadStatus),
      escapeCsv(l.message || ''),
      escapeCsv(formatDate(l.submittedAt)),
    ]);

    const csvContent = [
      headers.map(escapeCsv).join(','),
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

  return (
    <div className="space-y-6">
      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/10 p-4"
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
      <div className="rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/10 p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#5C4738] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, mobile, or city..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#2C1E16]/15 bg-white text-sm text-[#2C1E16] placeholder:text-[#5C4738]/50 focus:outline-none focus:border-[#96722E]"
            />
          </div>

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

      {/* Leads Table */}
      <div className="rounded-xl bg-[#FAF7F2] border border-[#2C1E16]/10 overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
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
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F3ECE1] border-b border-[#2C1E16]/10 text-[11px] font-semibold uppercase tracking-wider text-[#5C4738]">
                  <th className="py-3 px-4">Visitor</th>
                  <th className="py-3 px-4">WhatsApp</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Interest</th>
                  <th className="py-3 px-4">Enquiry Date</th>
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
                      <p className="font-semibold text-[#2C1E16]">
                        {lead.fullName}
                      </p>
                      {lead.email && (
                        <p className="text-xs text-[#5C4738]">{lead.email}</p>
                      )}
                      {lead.message && (
                        <p className="text-xs text-[#5C4738]/85 mt-1 max-w-xs line-clamp-2">
                          &ldquo;{lead.message}&rdquo;
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top font-mono text-xs tabular-nums text-[#2C1E16] whitespace-nowrap">
                      +91 {lead.whatsappNumber}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-[#5C4738]">
                      {lead.city}, {lead.state}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs font-medium text-[#2C1E16]">
                      {lead.interestType}
                    </td>
                    <td className="py-3.5 px-4 align-top font-mono text-xs tabular-nums text-[#5C4738] whitespace-nowrap">
                      {formatDate(lead.submittedAt)}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <select
                        aria-label={`Lead status for ${lead.fullName}`}
                        value={lead.leadStatus}
                        disabled={updatingId === lead.id}
                        onChange={(e) =>
                          handleStatusChange(lead, e.target.value as LeadStatus)
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[#2C1E16]/18 bg-white text-xs font-medium text-[#2C1E16] focus:outline-none focus:border-[#96722E] cursor-pointer"
                      >
                        {LEAD_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={buildWhatsAppUrl(
                            `91${lead.whatsappNumber}`,
                            `Hello ${lead.fullName}! Thank you for your enquiry with SAK Glow & Wellness regarding ${lead.interestType}.`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Message lead on WhatsApp"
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
        )}
      </div>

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
                {confirmDeleteLead.fullName}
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
