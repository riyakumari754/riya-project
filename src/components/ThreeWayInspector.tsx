import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Code2,
  FileText,
  Info,
  MessageSquarePlus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TableProperties,
  XCircle,
} from 'lucide-react';
import { DecisionAction, ProcessedInvoice } from '../types/invoice';
import { formatInr, formatNumber } from '../utils/matchingEngine';
import { StatusBadge } from './StatusBadge';

interface ThreeWayInspectorProps {
  invoice: ProcessedInvoice | null;
  onDecision: (
    invoiceId: string,
    decision: DecisionAction,
    remarks: string
  ) => void;
}

type InspectorTab = 'reconciliation' | 'ocr_json' | 'document_preview';

export const ThreeWayInspector: React.FC<ThreeWayInspectorProps> = ({
  invoice,
  onDecision,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('reconciliation');
  const [remarksInput, setRemarksInput] = useState('');

  useEffect(() => {
    setRemarksInput(invoice?.reviewerRemarks ?? '');
  }, [invoice?.id, invoice?.reviewerRemarks]);

  if (!invoice) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center text-sm text-[#64748B]">
        Select an invoice from the Master Verification Queue above to inspect its 3-way reconciliation details.
      </div>
    );
  }

  const isCriticalOrFlagged =
    invoice.currentStatus.startsWith('Flagged') ||
    invoice.currentStatus.startsWith('CRITICAL') ||
    invoice.currentStatus === 'Held for Vendor Query';
  const isUnderReview = invoice.currentStatus === 'Under Review';

  const alertBoxStyle = isCriticalOrFlagged
    ? 'bg-[#FEE2E2]/70 border-[#DC2626] text-[#991B1B]'
    : isUnderReview
      ? 'bg-[#FEF3C7]/80 border-[#D97706] text-[#92400E]'
      : 'bg-[#ECFDF5] border-[#10B981] text-[#065F46]';

  const checkItems: Array<{
    label: string;
    state: 'PASS' | 'FAIL' | 'WARN';
  }> = [
    { label: 'Duplicate Gatekeeper', state: invoice.checksSummary.duplicateCheck },
    { label: 'PO Existence', state: invoice.checksSummary.poExistenceCheck },
    { label: 'Qty ≤ GRN Received', state: invoice.checksSummary.quantityCheck },
    { label: 'PO Unit Price', state: invoice.checksSummary.priceCheck },
    { label: 'CGST/SGST Math', state: invoice.checksSummary.gstMathCheck },
    {
      label: 'Semantic ≥ 85%',
      state: invoice.checksSummary.semanticConfidenceCheck,
    },
  ];

  const structuredJsonPreview = {
    invoice_number: invoice.invoiceNumber,
    invoice_date: invoice.invoiceDate,
    vendor_name: invoice.vendorName,
    vendor_gstin: invoice.vendorGstin,
    po_number: invoice.poNumber,
    grn_reference: invoice.grnReference,
    line_items: invoice.reconciledLines.map((l) => ({
      line_no: l.lineNo,
      raw_description: l.rawDescription,
      mapped_catalog_code: l.matchedItemCode,
      mapped_catalog_description: l.matchedCatalogDescription,
      semantic_confidence_pct: l.matchConfidence,
      billed_qty: l.billedQty,
      billed_unit_price: l.billedUnitPrice,
      stated_tax_amount: l.statedTaxAmount,
      stated_line_total: l.statedLineTotal,
    })),
    grand_total: invoice.totalBilledAmount,
    automated_status: invoice.automatedStatus,
  };

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      {/* Inspector Header */}
      <div className="px-4 sm:px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-bold text-[#0F172A]">
              3-Way Reconciliation Inspector —{' '}
              <span className="font-mono text-[#1B365D]">
                {invoice.invoiceNumber}
              </span>
            </h3>
            <StatusBadge status={invoice.currentStatus} />
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[#475569]">
              {invoice.scenarioTag}
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Vendor: <strong className="text-[#334155]">{invoice.vendorName}</strong> ({invoice.vendorGstin}) • PO:{' '}
            <span className="font-mono font-medium text-[#1E293B]">
              {invoice.poNumber || 'MISSING'}
            </span>{' '}
            • GRN:{' '}
            <span className="font-mono font-medium text-[#1E293B]">
              {invoice.grnReference}
            </span>{' '}
            • File: <span className="font-medium">{invoice.fileName}</span>
          </p>
        </div>

        {/* Inspector View Tabs */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-[#E2E8F0] self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('reconciliation')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'reconciliation'
                ? 'bg-[#1B365D] text-white'
                : 'text-[#475569] hover:bg-[#F8FAFC]'
            }`}
          >
            <TableProperties className="w-3.5 h-3.5" />
            3-Way Line Audit
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ocr_json')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'ocr_json'
                ? 'bg-[#1B365D] text-white'
                : 'text-[#475569] hover:bg-[#F8FAFC]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            OCR &amp; AI JSON
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('document_preview')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'document_preview'
                ? 'bg-[#1B365D] text-white'
                : 'text-[#475569] hover:bg-[#F8FAFC]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Invoice Source
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-5">
        {/* Plain-English AI Audit Explanation Banner */}
        <div
          className={`rounded-xl border-l-4 border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${alertBoxStyle}`}
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 shrink-0">
              {isCriticalOrFlagged ? (
                invoice.isDuplicate ? (
                  <AlertOctagon className="w-5 h-5 text-[#DC2626]" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
                )
              ) : isUnderReview ? (
                <Info className="w-5 h-5 text-[#D97706]" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider">
                  AI Audit Explanation
                </span>
                <span className="text-[11px] opacity-80 tabular-nums">
                  (Verified in {(invoice.processingTimeMs / 1000).toFixed(2)}s)
                </span>
              </div>
              <p className="text-sm font-medium mt-1 leading-relaxed">
                {invoice.aiAuditExplanation}
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0 bg-white/75 rounded-lg px-3 py-2 border border-current/15">
            <div className="text-[11px] font-medium uppercase opacity-75">
              {invoice.overbillingPrevented > 0
                ? 'Overbilling Prevented'
                : 'Verified Payable'}
            </div>
            <div className="text-base font-bold tabular-nums">
              {invoice.overbillingPrevented > 0
                ? formatInr(invoice.overbillingPrevented)
                : formatInr(invoice.totalExpectedAmount)}
            </div>
          </div>
        </div>

        {/* 6 Automated Rule Guardrails Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {checkItems.map((chk) => (
            <div
              key={chk.label}
              className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-1.5 text-xs ${
                chk.state === 'PASS'
                  ? 'bg-[#ECFDF5]/60 border-[#A7F3D0] text-[#065F46]'
                  : chk.state === 'WARN'
                    ? 'bg-[#FEF3C7]/70 border-[#FDE68A] text-[#92400E]'
                    : 'bg-[#FEE2E2]/80 border-[#FCA5A5] text-[#991B1B]'
              }`}
            >
              <span className="font-medium truncate">{chk.label}</span>
              <span className="font-bold text-[10px] uppercase px-1.5 py-0.5 rounded bg-white/80">
                {chk.state}
              </span>
            </div>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'reconciliation' && (
          <div className="space-y-4">
            {/* Side-by-Side 3-Way Line-Item Table */}
            <div className="rounded-xl border border-[#E2E8F0] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#1B365D] text-white text-[11px] font-semibold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Line / Supplier Description</th>
                    <th className="py-2.5 px-3">PO Catalog Semantic Match</th>
                    <th className="py-2.5 px-3 text-right">PO Ordered</th>
                    <th className="py-2.5 px-3 text-right">GRN Received</th>
                    <th className="py-2.5 px-3 text-right">Invoice Billed</th>
                    <th className="py-2.5 px-3 text-right">PO Rate (₹)</th>
                    <th className="py-2.5 px-3 text-right">Billed Rate (₹)</th>
                    <th className="py-2.5 px-3 text-right">CGST / SGST Audit</th>
                    <th className="py-2.5 px-3 text-right">Line Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-xs">
                  {invoice.reconciledLines.map((line) => (
                    <tr key={line.lineNo} className="bg-white align-top">
                      {/* Supplier Invoice Raw Description */}
                      <td className="py-3 px-3 min-w-[180px]">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                            #{line.lineNo}
                          </span>
                          <span className="font-semibold text-[#0F172A]">
                            {line.rawDescription}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          HSN: <span className="font-mono">{line.hsnCode}</span>
                        </div>
                      </td>

                      {/* PO Catalog & Semantic Confidence */}
                      <td className="py-3 px-3 min-w-[210px]">
                        {line.matchedCatalogDescription ? (
                          <div>
                            <div className="font-medium text-[#0F172A]">
                              {line.matchedCatalogDescription}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569]">
                                {line.matchedItemCode}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border tabular-nums ${
                                  line.isLowConfidenceMatch
                                    ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
                                    : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                                }`}
                              >
                                <Sparkles className="w-2.5 h-2.5" />
                                {line.matchConfidence}% match
                              </span>
                            </div>
                            <p className="text-[11px] text-[#64748B] mt-1 leading-snug">
                              {line.semanticReasoning}
                            </p>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] bg-[#FEE2E2] px-2 py-1 rounded">
                            No PO Catalog Match
                          </span>
                        )}
                      </td>

                      {/* PO Ordered Qty */}
                      <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-[#475569]">
                        {line.orderedQty !== null
                          ? `${formatNumber(line.orderedQty)} ${line.unit}`
                          : '—'}
                      </td>

                      {/* GRN Received Qty */}
                      <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums font-medium text-[#0F172A]">
                        {line.receivedQty !== null ? (
                          <div>
                            <span>
                              {formatNumber(line.receivedQty)} {line.unit}
                            </span>
                            {line.orderedQty !== null &&
                              line.receivedQty < line.orderedQty && (
                                <div className="text-[10px] text-[#D97706] font-medium">
                                  Partial GRN
                                </div>
                              )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>

                      {/* Invoice Billed Qty */}
                      <td
                        className={`py-3 px-3 text-right whitespace-nowrap tabular-nums font-semibold ${
                          line.qtyMismatch
                            ? 'bg-[#FEE2E2] text-[#DC2626] border-x border-[#FCA5A5]'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        <div>
                          {formatNumber(line.billedQty)} {line.unit}
                        </div>
                        {line.qtyMismatch && (
                          <div className="text-[10px] font-bold text-[#DC2626] mt-0.5">
                            +{formatNumber(line.qtyVariance)} over GRN
                          </div>
                        )}
                      </td>

                      {/* PO Unit Price */}
                      <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-[#475569]">
                        {line.poUnitPrice !== null
                          ? formatInr(line.poUnitPrice)
                          : '—'}
                      </td>

                      {/* Billed Unit Price */}
                      <td
                        className={`py-3 px-3 text-right whitespace-nowrap tabular-nums font-semibold ${
                          line.priceMismatch
                            ? 'bg-[#FEE2E2] text-[#DC2626] border-x border-[#FCA5A5]'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        <div>{formatInr(line.billedUnitPrice)}</div>
                        {line.priceMismatch && (
                          <div className="text-[10px] font-bold text-[#DC2626] mt-0.5">
                            {line.priceVariance > 0 ? '+' : ''}
                            {formatInr(line.priceVariance)} vs PO
                          </div>
                        )}
                      </td>

                      {/* CGST / SGST Audit */}
                      <td
                        className={`py-3 px-3 text-right whitespace-nowrap tabular-nums ${
                          line.taxOrMathMismatch
                            ? 'bg-[#FEE2E2] text-[#DC2626] border-x border-[#FCA5A5]'
                            : 'text-[#334155]'
                        }`}
                      >
                        <div className="font-semibold">
                          {formatInr(line.statedTaxAmount)}
                        </div>
                        <div className="text-[10px] opacity-80">
                          {line.statedGstRate / 2}% CGST + {line.statedGstRate / 2}% SGST
                        </div>
                        {line.taxOrMathMismatch && (
                          <div className="text-[10px] font-bold text-[#DC2626] mt-0.5">
                            Exp: {formatInr(line.expectedCgst + line.expectedSgst)}
                          </div>
                        )}
                      </td>

                      {/* Line Total & Overcharge */}
                      <td
                        className={`py-3 px-3 text-right whitespace-nowrap tabular-nums ${
                          line.lineOverbillingAmount > 0
                            ? 'bg-[#FEE2E2]/60 text-[#991B1B]'
                            : 'text-[#0F172A]'
                        }`}
                      >
                        <div className="font-bold">
                          {formatInr(line.statedLineTotal)}
                        </div>
                        {line.lineOverbillingAmount > 0 ? (
                          <div className="text-[10px] font-bold text-[#DC2626] mt-0.5">
                            Exp: {formatInr(line.expectedLineTotal)}
                          </div>
                        ) : (
                          <div className="text-[10px] text-[#10B981] font-medium mt-0.5">
                            Math Exact
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#F8FAFC] border-t border-[#E2E8F0] text-xs font-semibold">
                    <td colSpan={7} className="py-2.5 px-3 text-right text-[#475569]">
                      Invoice Grand Total vs. Verified PO/GRN Payable:
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#047857]">
                      Exp: {formatInr(invoice.totalExpectedAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#0F172A]">
                      Billed: {formatInr(invoice.totalBilledAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'ocr_json' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#334155]">
                Stage 2: Raw OCR Transcript ({invoice.fileName})
              </div>
              <pre className="p-3.5 text-xs font-mono text-[#1E293B] bg-white whitespace-pre-wrap leading-relaxed overflow-x-auto max-h-72">
                {invoice.rawOcrSnippet}
              </pre>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#334155]">
                Stage 3: AI Normalized JSON Schema Output
              </div>
              <pre className="p-3.5 text-xs font-mono text-[#0F172A] bg-[#F8FAFC]/50 whitespace-pre-wrap overflow-x-auto max-h-72">
                {JSON.stringify(structuredJsonPreview, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {activeTab === 'document_preview' && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            {invoice.filePreviewUrl ? (
              invoice.fileType === 'PDF' ? (
                <iframe
                  title={invoice.fileName}
                  src={invoice.filePreviewUrl}
                  className="w-full h-96 rounded-lg border border-[#CBD5E1] bg-white"
                />
              ) : (
                <div className="flex justify-center">
                  <img
                    src={invoice.filePreviewUrl}
                    alt={invoice.fileName}
                    className="max-h-96 rounded-lg border border-[#CBD5E1] shadow-xs object-contain bg-white"
                  />
                </div>
              )
            ) : (
              <div className="max-w-2xl mx-auto bg-white rounded-lg border border-[#CBD5E1] p-6 shadow-xs font-mono text-xs text-[#1E293B] space-y-3">
                <div className="flex justify-between items-start border-b border-[#E2E8F0] pb-3">
                  <div>
                    <div className="text-sm font-bold text-[#1B365D]">
                      {invoice.vendorName}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      GSTIN: {invoice.vendorGstin}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">TAX INVOICE</div>
                    <div>No: {invoice.invoiceNumber}</div>
                    <div>Date: {invoice.invoiceDate}</div>
                    <div>PO Ref: {invoice.poNumber || 'N/A'}</div>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap leading-relaxed text-[11px]">
                  {invoice.rawOcrSnippet}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Human-in-the-Loop Governance Bar */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1">
            <label
              htmlFor="reviewer-remarks"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] mb-1.5"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[#1B365D]" />
              Add Reviewer Remarks (Recorded in Audit CSV)
            </label>
            <textarea
              id="reviewer-remarks"
              rows={2}
              value={remarksInput}
              onChange={(e) => setRemarksInput(e.target.value)}
              placeholder="e.g., Confirmed GRN #104 short delivery with store supervisor; requesting credit note for 60 kg..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20 focus:border-[#1B365D]"
            />
            {invoice.reviewedAt && (
              <p className="text-[11px] text-[#64748B] mt-1">
                Last decision: <strong>{invoice.humanDecision}</strong> by{' '}
                {invoice.reviewedBy} at{' '}
                {new Date(invoice.reviewedAt).toLocaleString('en-IN')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {invoice.humanDecision !== 'PENDING' && (
              <button
                type="button"
                onClick={() => onDecision(invoice.id, 'PENDING', remarksInput)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-medium text-[#475569] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Status
              </button>
            )}

            <button
              type="button"
              onClick={() => onDecision(invoice.id, 'HELD', remarksInput)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              Hold / Flag for Vendor Query
            </button>

            <button
              type="button"
              onClick={() => onDecision(invoice.id, 'APPROVED', remarksInput)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Approve for Payment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
