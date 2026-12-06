import React, { useMemo, useState } from 'react';
import {
  Eye,
  FileImage,
  FileText,
  Filter,
  Search,
} from 'lucide-react';
import { ProcessedInvoice } from '../types/invoice';
import { formatInr } from '../utils/matchingEngine';
import { getRowTintClass, StatusBadge } from './StatusBadge';

interface MasterQueueTableProps {
  invoices: ProcessedInvoice[];
  selectedInvoiceId: string | null;
  onSelectInvoice: (id: string) => void;
}

type FilterMode = 'ALL' | 'FLAGGED' | 'UNDER_REVIEW' | 'READY_APPROVED';

export const MasterQueueTable: React.FC<MasterQueueTableProps> = ({
  invoices,
  selectedInvoiceId,
  onSelectInvoice,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('ALL');

  const counts = useMemo(() => {
    const flagged = invoices.filter(
      (i) =>
        i.currentStatus === 'Flagged: Qty > GRN' ||
        i.currentStatus === 'Flagged: Price Mismatch' ||
        i.currentStatus === 'Flagged: Missing PO' ||
        i.currentStatus === 'CRITICAL: Duplicate Invoice' ||
        i.currentStatus === 'Held for Vendor Query'
    ).length;
    const review = invoices.filter(
      (i) => i.currentStatus === 'Under Review'
    ).length;
    const ready = invoices.filter(
      (i) =>
        i.currentStatus === 'Ready for Approval' ||
        i.currentStatus === 'Approved'
    ).length;
    return { all: invoices.length, flagged, review, ready };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (filterMode === 'FLAGGED') {
        const isFlagged =
          inv.currentStatus.startsWith('Flagged') ||
          inv.currentStatus.startsWith('CRITICAL') ||
          inv.currentStatus === 'Held for Vendor Query';
        if (!isFlagged) return false;
      } else if (filterMode === 'UNDER_REVIEW') {
        if (inv.currentStatus !== 'Under Review') return false;
      } else if (filterMode === 'READY_APPROVED') {
        if (
          inv.currentStatus !== 'Ready for Approval' &&
          inv.currentStatus !== 'Approved'
        ) {
          return false;
        }
      }

      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.vendorName.toLowerCase().includes(q) ||
        inv.poNumber.toLowerCase().includes(q) ||
        inv.grnReference.toLowerCase().includes(q) ||
        inv.discrepancySummary.toLowerCase().includes(q)
      );
    });
  }, [invoices, filterMode, searchQuery]);

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      {/* Header & Filter Toolbar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#E2E8F0] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Master Verification Queue
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Click any invoice row to inspect line-by-line 3-way reconciliation (Invoice vs. PO vs. GRN) and record reviewer sign-off.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Quick Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F8FAFC] p-1 rounded-lg border border-[#E2E8F0]">
            <Filter className="w-3.5 h-3.5 text-[#64748B] ml-1.5 mr-0.5 hidden sm:block" />
            {(
              [
                ['ALL', `All (${counts.all})`],
                ['FLAGGED', `Flagged (${counts.flagged})`],
                ['UNDER_REVIEW', `Under Review (${counts.review})`],
                ['READY_APPROVED', `Ready/Approved (${counts.ready})`],
              ] as Array<[FilterMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterMode(mode)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  filterMode === mode
                    ? 'bg-[#1B365D] text-white shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Invoice, Vendor, PO, GRN..."
              className="w-full sm:w-64 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20 focus:border-[#1B365D]"
            />
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              <th className="py-3 px-4">Invoice ID</th>
              <th className="py-3 px-4">Vendor Name</th>
              <th className="py-3 px-4">PO Reference</th>
              <th className="py-3 px-4">GRN Reference</th>
              <th className="py-3 px-4 text-right">Billed Amount (₹)</th>
              <th className="py-3 px-4">Discrepancy Summary</th>
              <th className="py-3 px-4">Status Badge</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-xs">
            {filteredInvoices.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="py-10 px-4 text-center text-[#64748B]"
                >
                  No invoices match the current filter. Try clearing the search or loading the sample manufacturing dataset.
                </td>
              </tr>
            ) : (
              filteredInvoices.map((inv) => {
                const isSelected = inv.id === selectedInvoiceId;
                return (
                  <tr
                    key={inv.id}
                    onClick={() => onSelectInvoice(inv.id)}
                    className={`transition-colors cursor-pointer ${getRowTintClass(
                      inv.currentStatus,
                      isSelected
                    )}`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-md bg-white border border-[#E2E8F0] text-[#475569]">
                          {inv.fileType === 'PDF' ? (
                            <FileText className="w-3.5 h-3.5 text-[#1B365D]" />
                          ) : (
                            <FileImage className="w-3.5 h-3.5 text-[#0284C7]" />
                          )}
                        </span>
                        <div>
                          <div className="font-semibold text-[#0F172A] tabular-nums">
                            {inv.invoiceNumber}
                          </div>
                          <div className="text-[11px] text-[#64748B] tabular-nums">
                            {inv.invoiceDate}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A] max-w-[200px] truncate">
                        {inv.vendorName}
                      </div>
                      <div className="text-[11px] text-[#64748B] font-mono">
                        {inv.vendorGstin}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs font-medium text-[#1E293B]">
                      {inv.poNumber || (
                        <span className="text-[#DC2626] font-semibold">
                          MISSING PO
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-[#475569]">
                      {inv.grnReference}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="font-semibold text-[#0F172A] tabular-nums">
                        {formatInr(inv.totalBilledAmount)}
                      </div>
                      {inv.overbillingPrevented > 0 && (
                        <div className="text-[11px] font-semibold text-[#DC2626] tabular-nums">
                          +{formatInr(inv.overbillingPrevented)} excess
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-[240px]">
                      <p
                        className={`text-xs truncate ${
                          inv.overbillingPrevented > 0 || inv.isDuplicate
                            ? 'text-[#B91C1C] font-medium'
                            : inv.currentStatus === 'Under Review'
                              ? 'text-[#B45309] font-medium'
                              : 'text-[#475569]'
                        }`}
                        title={inv.discrepancySummary}
                      >
                        {inv.discrepancySummary}
                      </p>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={inv.currentStatus} compact />
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectInvoice(inv.id);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#1B365D] text-white border-[#1B365D]'
                            : 'bg-white text-[#1B365D] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {isSelected ? 'Inspecting' : 'Inspect'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
