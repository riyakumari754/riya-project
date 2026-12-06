import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Search,
  Upload,
} from 'lucide-react';
import { POLedgerRow } from '../types/invoice';
import { formatInr, formatNumber } from '../utils/matchingEngine';

interface LedgersViewProps {
  ledger: POLedgerRow[];
  ledgerSourceName: string;
  onUploadLedgerFile: (file: File) => void;
  onDownloadSampleExcel: () => void;
}

export const LedgersView: React.FC<LedgersViewProps> = ({
  ledger,
  ledgerSourceName,
  onUploadLedgerFile,
  onDownloadSampleExcel,
}) => {
  const [query, setQuery] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ledger;
    return ledger.filter(
      (r) =>
        r.poNumber.toLowerCase().includes(q) ||
        r.grnNumber.toLowerCase().includes(q) ||
        r.vendorName.toLowerCase().includes(q) ||
        r.itemCode.toLowerCase().includes(q) ||
        r.itemDescription.toLowerCase().includes(q)
    );
  }, [ledger, query]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#1B365D]" />
            <h2 className="text-base font-bold text-[#0F172A]">
              Master Purchase Order (PO) &amp; Goods-Received Note (GRN) Ledgers
            </h2>
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Active ledger source: <strong className="text-[#334155]">{ledgerSourceName}</strong> ({ledger.length} procurement line items). Compatible with Excel (<code className="bg-[#F1F5F9] px-1 rounded">Purchase_Orders</code> &amp; <code className="bg-[#F1F5F9] px-1 rounded">Goods_Received_Notes</code> tabs) or CSV exports from TallyPrime / Zoho Books.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) {
                onUploadLedgerFile(e.target.files[0]);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={onDownloadSampleExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download procurement_master.xlsx
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1B365D] hover:bg-[#142947] text-white text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload CSV / XLSX Ledger
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#334155]">
            Showing {filtered.length} of {ledger.length} PO/GRN Records
          </span>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by PO, GRN, Item Code, Vendor..."
              className="w-full sm:w-72 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-2.5 px-4">PO Number</th>
                <th className="py-2.5 px-4">GRN Number</th>
                <th className="py-2.5 px-4">Vendor &amp; GSTIN</th>
                <th className="py-2.5 px-4">Item Code &amp; Description</th>
                <th className="py-2.5 px-4 text-right">Ordered Qty</th>
                <th className="py-2.5 px-4 text-right">GRN Received</th>
                <th className="py-2.5 px-4 text-right">PO Unit Price</th>
                <th className="py-2.5 px-4 text-right">GST %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {filtered.map((row, idx) => {
                const isPartial = row.receivedQty < row.orderedQty;
                return (
                  <tr
                    key={`${row.poNumber}-${row.itemCode}-${idx}`}
                    className={
                      isPartial
                        ? 'bg-[#FEF3C7]/35 hover:bg-[#FEF3C7]/60'
                        : 'bg-white hover:bg-[#F8FAFC]'
                    }
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-[#1B365D] whitespace-nowrap">
                      {row.poNumber}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#475569] whitespace-nowrap">
                      {row.grnNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A]">
                        {row.vendorName}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B]">
                        {row.gstin}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A]">
                        {row.itemDescription}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B]">
                        {row.itemCode}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#475569] whitespace-nowrap">
                      {formatNumber(row.orderedQty)} {row.unit}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          isPartial ? 'text-[#B45309]' : 'text-[#047857]'
                        }`}
                      >
                        {formatNumber(row.receivedQty)} {row.unit}
                      </span>
                      {isPartial && (
                        <div className="text-[10px] font-medium text-[#D97706]">
                          Partial Delivery ({row.orderedQty - row.receivedQty}{' '}
                          short)
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium text-[#0F172A] whitespace-nowrap">
                      {formatInr(row.unitPrice)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#475569]">
                      {row.gstPercentage}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
