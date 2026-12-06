import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  FileUp,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { UploadScenarioPreset } from '../utils/fileParsers';

interface UploadZoneProps {
  ledgerCount: number;
  ledgerSourceName: string;
  isProcessingInvoice: boolean;
  processingStage: string;
  geminiConnected: boolean;
  onUploadInvoiceFiles: (files: FileList, preset: UploadScenarioPreset) => void;
  onSimulateQuickInvoice: (preset: UploadScenarioPreset) => void;
  onUploadLedgerFile: (file: File) => void;
  onLoadSampleDataset: () => void;
  onDownloadSampleExcel: () => void;
}

const PIPELINE_STAGES = [
  '1. Ingestion & Deskew',
  '2. OCR Layout Scan',
  '3. AI JSON & Semantic Map',
  '4. 3-Way PO/GRN Audit',
];

export const UploadZone: React.FC<UploadZoneProps> = ({
  ledgerCount,
  ledgerSourceName,
  isProcessingInvoice,
  processingStage,
  geminiConnected,
  onUploadInvoiceFiles,
  onSimulateQuickInvoice,
  onUploadLedgerFile,
  onLoadSampleDataset,
  onDownloadSampleExcel,
}) => {
  const [invoiceDragOver, setInvoiceDragOver] = useState(false);
  const [ledgerDragOver, setLedgerDragOver] = useState(false);
  const [selectedPreset, setSelectedPreset] =
    useState<UploadScenarioPreset>('auto');

  const invoiceInputRef = useRef<HTMLInputElement>(null);
  const ledgerInputRef = useRef<HTMLInputElement>(null);

  const handleInvoiceDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setInvoiceDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadInvoiceFiles(e.dataTransfer.files, selectedPreset);
    }
  };

  const handleLedgerDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setLedgerDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadLedgerFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Document Ingestion &amp; Master Ledger Sync
            </h2>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                geminiConnected
                  ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                  : 'bg-[#EFF6FF] text-[#1B365D] border-[#BFDBFE]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {geminiConnected
                ? 'Live Gemini JSON Extraction'
                : 'Zero-Config OCR + AI Simulation'}
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            Drop scanned/digital Supplier Invoices (PDF, PNG, JPG) or Master PO/GRN spreadsheets (CSV, XLSX) to trigger 3-way verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDownloadSampleExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#64748B]" />
            Sample procurement_master.xlsx
          </button>
          <button
            type="button"
            onClick={onLoadSampleDataset}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1B365D] hover:bg-[#142947] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            Load Sample Manufacturing Dataset
          </button>
        </div>
      </div>

      {/* Processing Progress Banner */}
      {isProcessingInvoice && (
        <div className="mb-4 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1B365D]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1B365D]" />
              <span>AI Verification Pipeline Running: {processingStage}</span>
            </div>
            <span className="text-[11px] font-medium text-[#1D4ED8]">
              Deterministic Math &amp; GST Audit
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PIPELINE_STAGES.map((stage) => {
              const active = processingStage === stage;
              const currentIdx = PIPELINE_STAGES.indexOf(processingStage);
              const stageIdx = PIPELINE_STAGES.indexOf(stage);
              const done = currentIdx > stageIdx;
              return (
                <div
                  key={stage}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium border ${
                    active
                      ? 'bg-[#1B365D] text-white border-[#1B365D]'
                      : done
                        ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                        : 'bg-white text-[#64748B] border-[#E2E8F0]'
                  }`}
                >
                  {done && <CheckCircle2 className="w-3 h-3 text-[#10B981] shrink-0" />}
                  <span className="truncate">{stage}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Supplier Invoice Drag-and-Drop */}
        <div className="lg:col-span-7 flex flex-col gap-2.5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setInvoiceDragOver(true);
            }}
            onDragLeave={() => setInvoiceDragOver(false)}
            onDrop={handleInvoiceDrop}
            onClick={() => invoiceInputRef.current?.click()}
            className={`group relative rounded-xl border-2 border-dashed p-4 transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-between gap-4 ${
              invoiceDragOver
                ? 'border-[#1B365D] bg-[#EFF6FF]'
                : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#1B365D]/60 hover:bg-[#F1F5F9]/70'
            }`}
          >
            <input
              ref={invoiceInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadInvoiceFiles(e.target.files, selectedPreset);
                  e.target.value = '';
                }
              }}
            />
            <div className="flex items-center gap-3.5 text-center sm:text-left">
              <div className="w-11 h-11 rounded-xl bg-[#1B365D] text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                <UploadCloud className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Drop Supplier Invoice(s) here or{' '}
                  <span className="text-[#1B365D] underline decoration-[#1B365D]/40">
                    browse files
                  </span>
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Supports scanned or digital <strong>PDF, PNG, JPG</strong> • Auto-extracts Vendor, PO Ref, HSN, Qty, Rate &amp; CGST/SGST
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#1B365D] shrink-0 shadow-2xs">
              <FileUp className="w-3.5 h-3.5" />
              Select Invoice
            </span>
          </div>

          {/* Simulation Mode Selector + Quick Demo Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-xs text-[#475569]">
              <label htmlFor="sim-preset" className="font-medium">
                Upload Simulation Rule:
              </label>
              <select
                id="sim-preset"
                value={selectedPreset}
                onChange={(e) =>
                  setSelectedPreset(e.target.value as UploadScenarioPreset)
                }
                className="rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
              >
                <option value="auto">Auto-Detect from Filename / Rotate</option>
                <option value="exact_match">Scenario A: Exact 3-Way Match</option>
                <option value="qty_overbill">Scenario B: Partial Delivery Qty &gt; GRN</option>
                <option value="price_gst_error">Scenario C: Price Hike &amp; GST Error</option>
                <option value="semantic_shorthand">Scenario D: Shorthand Item (&lt;85% Conf.)</option>
                <option value="duplicate_alert">Scenario E: Duplicate Invoice Alert</option>
              </select>
            </div>

            <button
              type="button"
              disabled={isProcessingInvoice}
              onClick={() => onSimulateQuickInvoice(selectedPreset)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B365D] hover:text-[#0F2442] underline underline-offset-2 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Test Upload Flow Without File
            </button>
          </div>
        </div>

        {/* Right: Master PO & GRN Ledger Drag-and-Drop */}
        <div className="lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setLedgerDragOver(true);
            }}
            onDragLeave={() => setLedgerDragOver(false)}
            onDrop={handleLedgerDrop}
            onClick={() => ledgerInputRef.current?.click()}
            className={`h-full rounded-xl border-2 border-dashed p-4 transition-all cursor-pointer flex items-center justify-between gap-3 ${
              ledgerDragOver
                ? 'border-[#10B981] bg-[#ECFDF5]'
                : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#10B981]/70 hover:bg-[#ECFDF5]/30'
            }`}
          >
            <input
              ref={ledgerInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadLedgerFile(e.target.files[0]);
                  e.target.value = '';
                }
              }}
            />
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Master PO &amp; GRN Ledger
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Drop <strong>CSV / XLSX</strong> (<span className="text-[#047857] font-medium">{ledgerCount} rows active</span>)
                </p>
                <p className="text-[11px] text-[#64748B] truncate max-w-[230px]">
                  Source: {ledgerSourceName}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#334155] shrink-0">
              Update CSV/XLSX
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
