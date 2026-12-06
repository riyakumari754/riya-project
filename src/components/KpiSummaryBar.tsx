import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  ShieldAlert,
} from 'lucide-react';
import { ProcessedInvoice } from '../types/invoice';
import { formatInr } from '../utils/matchingEngine';

interface KpiSummaryBarProps {
  invoices: ProcessedInvoice[];
}

export const KpiSummaryBar: React.FC<KpiSummaryBarProps> = ({ invoices }) => {
  const totalProcessed = invoices.length;

  const flaggedCount = invoices.filter(
    (inv) =>
      inv.currentStatus !== 'Ready for Approval' &&
      inv.currentStatus !== 'Approved'
  ).length;

  const matchedAndApprovedList = invoices.filter(
    (inv) =>
      inv.currentStatus === 'Ready for Approval' ||
      inv.currentStatus === 'Approved'
  );

  const matchedApprovedAmount = matchedAndApprovedList.reduce(
    (sum, inv) => sum + inv.totalBilledAmount,
    0
  );

  const totalOverbillingPrevented = invoices.reduce(
    (sum, inv) => sum + inv.overbillingPrevented,
    0
  );

  const avgSeconds =
    totalProcessed > 0
      ? (
          invoices.reduce((sum, inv) => sum + inv.processingTimeMs, 0) /
          totalProcessed /
          1000
        ).toFixed(1)
      : '0.0';

  const criticalCount = invoices.filter(
    (inv) => inv.currentStatus === 'CRITICAL: Duplicate Invoice'
  ).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Card 1: Total Invoices Processed */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Total Invoices Processed
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">
              {totalProcessed}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#1B365D]/8 flex items-center justify-center text-[#1B365D] shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
          <span>Avg AI pipeline speed</span>
          <span className="font-semibold text-[#1B365D] tabular-nums">
            {avgSeconds}s / invoice
          </span>
        </div>
      </div>

      {/* Card 2: Flagged / Pending Review */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Flagged / Pending Review
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#DC2626] tabular-nums">
              {flaggedCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#FEE2E2] flex items-center justify-center text-[#DC2626] shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">Human sign-off required</span>
          <span className="font-semibold text-[#D97706] tabular-nums">
            {criticalCount > 0 ? `${criticalCount} Duplicate Alert` : 'Active Guardrails'}
          </span>
        </div>
      </div>

      {/* Card 3: Matched & Approved */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Matched &amp; Approved
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#059669] tabular-nums">
              {matchedAndApprovedList.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#ECFDF5] flex items-center justify-center text-[#10B981] shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">Verified payable value</span>
          <span className="font-semibold text-[#047857] tabular-nums">
            {formatInr(matchedApprovedAmount)}
          </span>
        </div>
      </div>

      {/* Card 4: Total Overbilling Prevented */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between relative overflow-hidden">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Total Overbilling Prevented (₹)
            </p>
            <p className="mt-1.5 text-2xl font-bold text-[#1B365D] tabular-nums">
              {formatInr(totalOverbillingPrevented)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#FEF3C7] flex items-center justify-center text-[#D97706] shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">Qty, Price, GST &amp; Duplicate</span>
          <span className="font-semibold text-[#10B981]">100% Caught</span>
        </div>
      </div>
    </div>
  );
};
