import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileSpreadsheet,
  Home,
  Menu,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  DEFAULT_RULES_CONFIG,
  INITIAL_HISTORICAL_INVOICES,
  SAMPLE_EXTRACTED_INVOICES,
  SAMPLE_PO_GRN_LEDGER,
} from './data/sampleManufacturingData';
import {
  AuditLogEntry,
  DecisionAction,
  ExtractedInvoiceInput,
  POLedgerRow,
  ProcessedInvoice,
  VerificationRulesConfig,
} from './types/invoice';
import { reconcileAllInvoices, reconcileInvoice } from './utils/matchingEngine';
import {
  downloadSampleMasterWorkbook,
  exportAuditLogCsv,
  parseLedgerFile,
  processUploadedInvoiceFile,
  UploadScenarioPreset,
} from './utils/fileParsers';
import { KpiSummaryBar } from './components/KpiSummaryBar';
import { UploadZone } from './components/UploadZone';
import { MasterQueueTable } from './components/MasterQueueTable';
import { ThreeWayInspector } from './components/ThreeWayInspector';
import { LedgersView } from './components/LedgersView';
import { RulesAndCatalogView } from './components/RulesAndCatalogView';
import { AuditAndBenchmarksView } from './components/AuditAndBenchmarksView';
import { SettingsModal } from './components/SettingsModal';

type NavTab = 'workspace' | 'ledgers' | 'rules' | 'audit';

export function App() {
  const initialParams = new URLSearchParams(window.location.search);
  const tabParam = initialParams.get('tab');
  const initialTab: NavTab =
    tabParam === 'ledgers' || tabParam === 'rules' || tabParam === 'audit'
      ? tabParam
      : 'workspace';
  const initialInvoice = initialParams.get('invoice') || 'inv-sample-2';

  const [activeTab, setActiveTab] = useState<NavTab>(initialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [reviewerName, setReviewerName] = useState('Riya Kumari (AP Lead)');

  const [rules, setRules] = useState<VerificationRulesConfig>(
    DEFAULT_RULES_CONFIG
  );
  const [ledger, setLedger] = useState<POLedgerRow[]>(SAMPLE_PO_GRN_LEDGER);
  const [ledgerSourceName, setLedgerSourceName] = useState(
    'procurement_master.xlsx (Sample)'
  );

  const [rawInvoices, setRawInvoices] = useState<ExtractedInvoiceInput[]>(
    SAMPLE_EXTRACTED_INVOICES
  );

  const [decisionsMap, setDecisionsMap] = useState<
    Record<
      string,
      {
        decision: DecisionAction;
        remarks: string;
        reviewedBy?: string;
        reviewedAt?: string;
      }
    >
  >({});

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    initialInvoice
  );

  const [isProcessingInvoice, setIsProcessingInvoice] = useState(false);
  const [processingStage, setProcessingStage] = useState('');
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    tone: 'success' | 'warning' | 'info';
  } | null>(null);

  const inspectorRef = useRef<HTMLDivElement>(null);

  const showToast = (
    text: string,
    tone: 'success' | 'warning' | 'info' = 'info'
  ) => {
    setToastMessage({ text, tone });
    window.setTimeout(() => {
      setToastMessage((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  // Reconcile invoices deterministically whenever rawInvoices, ledger, or rules change
  const processedInvoices: ProcessedInvoice[] = useMemo(() => {
    const baseReconciled = reconcileAllInvoices(
      rawInvoices,
      ledger,
      INITIAL_HISTORICAL_INVOICES,
      rules
    );

    return baseReconciled.map((inv) => {
      const override = decisionsMap[inv.id];
      if (!override || override.decision === 'PENDING') {
        return {
          ...inv,
          reviewerRemarks: override?.remarks ?? inv.reviewerRemarks,
        };
      }
      return {
        ...inv,
        humanDecision: override.decision,
        currentStatus:
          override.decision === 'APPROVED'
            ? 'Approved'
            : 'Held for Vendor Query',
        reviewerRemarks: override.remarks,
        reviewedBy: override.reviewedBy,
        reviewedAt: override.reviewedAt,
      };
    });
  }, [rawInvoices, ledger, rules, decisionsMap]);

  const selectedInvoice = useMemo(
    () =>
      processedInvoices.find((inv) => inv.id === selectedInvoiceId) ||
      processedInvoices[0] ||
      null,
    [processedInvoices, selectedInvoiceId]
  );

  const handleSelectInvoice = (id: string) => {
    setSelectedInvoiceId(id);
    window.setTimeout(() => {
      inspectorRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }, 60);
  };

  const handleDecision = (
    invoiceId: string,
    decision: DecisionAction,
    remarks: string
  ) => {
    const target = processedInvoices.find((i) => i.id === invoiceId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    setDecisionsMap((prev) => ({
      ...prev,
      [invoiceId]: {
        decision,
        remarks,
        reviewedBy: reviewerName,
        reviewedAt: decision === 'PENDING' ? undefined : nowIso,
      },
    }));

    if (decision !== 'PENDING') {
      const logEntry: AuditLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowIso,
        invoiceNumber: target.invoiceNumber,
        vendorName: target.vendorName,
        poNumber: target.poNumber || 'MISSING',
        grnReference: target.grnReference,
        billedAmount: target.totalBilledAmount,
        overbillingPrevented: target.overbillingPrevented,
        automatedStatus: target.automatedStatus,
        humanDecision: decision,
        actor: reviewerName,
        remarks:
          remarks.trim() ||
          (decision === 'APPROVED'
            ? 'Approved for AP payout'
            : 'Held for vendor clarification'),
        auditExplanation: target.aiAuditExplanation,
      };
      setAuditLogs((prev) => [logEntry, ...prev]);

      showToast(
        decision === 'APPROVED'
          ? `Approved ${target.invoiceNumber} for payment & logged to audit trail.`
          : `Placed ${target.invoiceNumber} on Hold for vendor query.`,
        decision === 'APPROVED' ? 'success' : 'warning'
      );
    } else {
      showToast(`Reset ${target.invoiceNumber} to automated verification state.`, 'info');
    }
  };

  const handleLoadSampleDataset = () => {
    setLedger(SAMPLE_PO_GRN_LEDGER);
    setLedgerSourceName('procurement_master.xlsx (Sample)');
    setRawInvoices(SAMPLE_EXTRACTED_INVOICES);
    setDecisionsMap({});
    setSelectedInvoiceId('inv-sample-2');
    showToast(
      'Loaded Indian SME Manufacturing Dataset (12 PO/GRN rows + 7 test invoices covering all 5 scenarios).',
      'success'
    );
  };

  const handleUploadLedgerFile = async (file: File) => {
    try {
      const { rows, sheetNames } = await parseLedgerFile(file);
      if (rows.length === 0) {
        showToast(
          'No valid PO/GRN rows detected in uploaded spreadsheet. Please check column headers.',
          'warning'
        );
        return;
      }
      setLedger(rows);
      setLedgerSourceName(`${file.name} (${sheetNames.join(', ')})`);
      showToast(
        `Loaded ${rows.length} PO/GRN rows from ${file.name} and re-verified all invoices.`,
        'success'
      );
    } catch (err) {
      showToast(
        `Failed to parse ${file.name}: ${err instanceof Error ? err.message : 'Invalid file format'
        }`,
        'warning'
      );
    }
  };

  const runPipelineAnimation = async () => {
    const stages = [
      '1. Ingestion & Deskew',
      '2. OCR Layout Scan',
      '3. AI JSON & Semantic Map',
      '4. 3-Way PO/GRN Audit',
    ];
    for (const stage of stages) {
      setProcessingStage(stage);
      await new Promise((r) => setTimeout(r, 320));
    }
  };

  const handleUploadInvoiceFiles = async (
    fileList: FileList,
    preset: UploadScenarioPreset
  ) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsProcessingInvoice(true);
    try {
      await runPipelineAnimation();

      const newRawList: ExtractedInvoiceInput[] = [];
      let lastMode: 'gemini' | 'simulation' = 'simulation';

      for (const file of files) {
        const { extracted, mode } = await processUploadedInvoiceFile(
          file,
          ledger,
          processedInvoices,
          { geminiApiKey, preset }
        );
        lastMode = mode;
        newRawList.push(extracted);
      }

      setRawInvoices((prev) => [...newRawList, ...prev]);
      if (newRawList[0]) {
        setSelectedInvoiceId(newRawList[0].id);
        const checkPreview = reconcileInvoice(
          newRawList[0],
          ledger,
          INITIAL_HISTORICAL_INVOICES,
          new Set(
            processedInvoices.map(
              (p) =>
                `${p.vendorName.trim().toLowerCase()}::${p.invoiceNumber
                  .trim()
                  .toLowerCase()}`
            )
          ),
          rules
        );
        showToast(
          `Processed ${files.length} invoice(s) via ${lastMode === 'gemini' ? 'Gemini API' : 'OCR + AI Simulation'
          } → Status: ${checkPreview.automatedStatus}`,
          checkPreview.automatedStatus === 'Ready for Approval'
            ? 'success'
            : 'warning'
        );
      }
    } finally {
      setIsProcessingInvoice(false);
      setProcessingStage('');
    }
  };

  const handleSimulateQuickInvoice = async (preset: UploadScenarioPreset) => {
    const syntheticNames: Record<UploadScenarioPreset, string> = {
      auto: 'Vendor_Invoice_Sample.pdf',
      exact_match: 'Kaveri_Coolant_Clean.pdf',
      qty_overbill: 'Jamshedpur_Steel_Partial_Qty.jpg',
      price_gst_error: 'Bharat_Copper_Price_GST.pdf',
      semantic_shorthand: 'Swastik_Box_Shorthand.png',
      duplicate_alert: 'Adityapur_Duplicate_INV0412.pdf',
    };
    const mockFile = new File(['%PDF-1.4 simulated'], syntheticNames[preset], {
      type: 'application/pdf',
    });

    setIsProcessingInvoice(true);
    try {
      await runPipelineAnimation();
      const { extracted } = await processUploadedInvoiceFile(
        mockFile,
        ledger,
        processedInvoices,
        { preset }
      );
      // Remove object URL since mockFile is placeholder bytes
      extracted.filePreviewUrl = undefined;
      setRawInvoices((prev) => [extracted, ...prev]);
      setSelectedInvoiceId(extracted.id);
      showToast(
        `Simulated upload "${extracted.fileName}" → Extracted ${extracted.invoiceNumber} and completed 3-way check.`,
        'info'
      );
    } finally {
      setIsProcessingInvoice(false);
      setProcessingStage('');
    }
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
      {
        id: 'workspace',
        label: 'Verification Workspace',
        icon: <ClipboardCheck className="w-4 h-4" />,
        badge: String(processedInvoices.length),
      },
      {
        id: 'ledgers',
        label: 'PO & GRN Ledgers',
        icon: <FileSpreadsheet className="w-4 h-4" />,
        badge: String(ledger.length),
      },
      {
        id: 'rules',
        label: 'Rules & Semantic Map',
        icon: <SlidersHorizontal className="w-4 h-4" />,
      },
      {
        id: 'audit',
        label: 'Audit Log & Benchmarks',
        icon: <Activity className="w-4 h-4" />,
        badge: auditLogs.length > 0 ? String(auditLogs.length) : undefined,
      },
    ];

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Deep Navy Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#1B365D] text-white border-r border-[#142947] z-30">
        <a
          href="/"
          className="h-16 px-5 flex items-center gap-3 border-b border-white/10 hover:bg-white/5 transition-colors"
        >
          <div className="w-9 h-9 rounded-lg bg-[#10B981] flex items-center justify-center text-white shadow-xs shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm tracking-tight truncate">
              VeriBill SME
            </div>
            <div className="text-[11px] text-slate-300 truncate">
              3-Way Invoice Co-Pilot
            </div>
          </div>
        </a>

        <nav className="flex-1 px-3 py-4 space-y-1">
          <a
            href="/"
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/8 hover:text-white transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Homepage</span>
          </a>
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${active
                    ? 'bg-white/15 text-white shadow-2xs'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${active
                        ? 'bg-[#10B981] text-white'
                        : 'bg-white/10 text-slate-200'
                      }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="rounded-xl bg-white/8 p-3 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between text-slate-200 font-semibold">
              <span>Governance Mode</span>
              <span className="text-[#34D399]">Human-in-Loop</span>
            </div>
            <p className="text-slate-300 leading-relaxed">
              No autonomous payouts. Flagged discrepancies require AP sign-off.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            OCR / API &amp; Reviewer
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#1B365D] text-white flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#10B981] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <span className="font-display font-bold text-sm">
                  VeriBill SME
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              <a
                href="/"
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/8"
              >
                <Home className="w-4 h-4" />
                <span>Homepage</span>
              </a>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium ${activeTab === item.id
                      ? 'bg-white/15 text-white'
                      : 'text-slate-300 hover:bg-white/8'
                    }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Deep Navy Top Header Bar */}
        <header className="sticky top-0 z-20 h-16 bg-[#1B365D] text-white border-b border-[#142947] px-4 sm:px-6 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-white/10 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold tracking-tight truncate">
                AI-Assisted Supplier Invoice Verification
              </h1>
              <p className="text-[11px] text-slate-300 truncate hidden sm:block">
                Manufacturing SME Three-Way Matching Desk (Invoice vs. PO vs. GRN) • Reviewer: {reviewerName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLoadSampleDataset}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium border border-white/15 transition-colors cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#34D399]" />
              Reset Sample Data
            </button>

            <button
              type="button"
              onClick={() => {
                exportAuditLogCsv(processedInvoices, auditLogs);
                showToast(
                  'Downloaded timestamped Verification_Audit_Report.csv',
                  'success'
                );
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Audit Log (CSV)</span>
            </button>
          </div>
        </header>

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 max-w-md animate-fade-in">
            <div
              className={`rounded-xl border px-4 py-3 shadow-lg flex items-center gap-2.5 text-xs font-medium ${toastMessage.tone === 'success'
                  ? 'bg-[#ECFDF5] border-[#10B981] text-[#065F46]'
                  : toastMessage.tone === 'warning'
                    ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                    : 'bg-white border-[#1B365D] text-[#0F172A]'
                }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastMessage.text}</span>
            </div>
          </div>
        )}

        {/* Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {activeTab === 'workspace' && (
            <>
              <KpiSummaryBar invoices={processedInvoices} />

              <UploadZone
                ledgerCount={ledger.length}
                ledgerSourceName={ledgerSourceName}
                isProcessingInvoice={isProcessingInvoice}
                processingStage={processingStage}
                geminiConnected={Boolean(geminiApiKey)}
                onUploadInvoiceFiles={handleUploadInvoiceFiles}
                onSimulateQuickInvoice={handleSimulateQuickInvoice}
                onUploadLedgerFile={handleUploadLedgerFile}
                onLoadSampleDataset={handleLoadSampleDataset}
                onDownloadSampleExcel={() =>
                  downloadSampleMasterWorkbook(ledger)
                }
              />

              <MasterQueueTable
                invoices={processedInvoices}
                selectedInvoiceId={selectedInvoice?.id ?? null}
                onSelectInvoice={handleSelectInvoice}
              />

              <div ref={inspectorRef}>
                <ThreeWayInspector
                  invoice={selectedInvoice}
                  onDecision={handleDecision}
                />
              </div>
            </>
          )}

          {activeTab === 'ledgers' && (
            <LedgersView
              ledger={ledger}
              ledgerSourceName={ledgerSourceName}
              onUploadLedgerFile={handleUploadLedgerFile}
              onDownloadSampleExcel={() => downloadSampleMasterWorkbook(ledger)}
            />
          )}

          {activeTab === 'rules' && (
            <RulesAndCatalogView rules={rules} onUpdateRules={setRules} />
          )}

          {activeTab === 'audit' && (
            <AuditAndBenchmarksView
              invoices={processedInvoices}
              auditLogs={auditLogs}
              onExportCsv={() => {
                exportAuditLogCsv(processedInvoices, auditLogs);
                showToast(
                  'Downloaded timestamped Verification_Audit_Report.csv',
                  'success'
                );
              }}
            />
          )}
        </main>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        geminiApiKey={geminiApiKey}
        reviewerName={reviewerName}
        onClose={() => setSettingsOpen(false)}
        onSave={(key, name) => {
          setGeminiApiKey(key);
          setReviewerName(name);
          showToast('Saved pipeline & reviewer configuration.', 'success');
        }}
      />
    </div>
  );
}

export default App;
