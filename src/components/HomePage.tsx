import React, { useMemo } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  INITIAL_HISTORICAL_INVOICES,
  SAMPLE_EXTRACTED_INVOICES,
  SAMPLE_PO_GRN_LEDGER,
} from '../data/sampleManufacturingData';
import { formatInr, reconcileAllInvoices } from '../utils/matchingEngine';
import { StatusBadge } from './StatusBadge';

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Ingestion & Deskew',
    desc: 'Accepts digital PDFs and noisy scanned JPG/PNG bills with rotation & contrast normalization.',
    icon: FileText,
    tag: 'PDF • PNG • JPG',
  },
  {
    step: '02',
    title: 'Layout-Aware OCR',
    desc: 'Extracts raw text lines and tabular bounding coordinates across diverse supplier layouts.',
    icon: ScanLine,
    tag: 'Table Extraction',
  },
  {
    step: '03',
    title: 'AI JSON & Semantic Map',
    desc: 'Normalizes GSTIN, PO ref, HSN, and maps shorthand items like "MS Rod 10mm" to PO catalogs.',
    icon: Cpu,
    tag: 'Gemini Schema',
  },
  {
    step: '04',
    title: 'Deterministic 3-Way Audit',
    desc: 'Cross-checks Duplicate logs, Qty ≤ GRN, PO Unit Price, and CGST/SGST math in code.',
    icon: Layers,
    tag: '100% Math Recall',
  },
  {
    step: '05',
    title: 'Human-in-the-Loop Sign-Off',
    desc: 'Presents soft-red discrepancy alerts, reviewer remarks, and timestamped CSV audit exports.',
    icon: ShieldCheck,
    tag: 'Zero Auto-Payout',
  },
];

export const HomePage: React.FC = () => {
  const invoices = useMemo(
    () =>
      reconcileAllInvoices(
        SAMPLE_EXTRACTED_INVOICES,
        SAMPLE_PO_GRN_LEDGER,
        INITIAL_HISTORICAL_INVOICES
      ),
    []
  );

  const ledgerCount = SAMPLE_PO_GRN_LEDGER.length;
  const totalPrevented = invoices.reduce(
    (sum, inv) => sum + inv.overbillingPrevented,
    0
  );
  const flaggedCount = invoices.filter(
    (inv) =>
      inv.currentStatus !== 'Ready for Approval' &&
      inv.currentStatus !== 'Approved'
  ).length;
  const readyCount = invoices.length - flaggedCount;
  const avgSec =
    invoices.length > 0
      ? (
          invoices.reduce((sum, inv) => sum + inv.processingTimeMs, 0) /
          invoices.length /
          1000
        ).toFixed(1)
      : '4.9';

  const redirectToDashboard = (params?: { invoice?: string; tab?: string }) => {
    const query = new URLSearchParams();
    if (params?.invoice) query.set('invoice', params.invoice);
    if (params?.tab) query.set('tab', params.tab);
    const qs = query.toString();
    window.location.href = qs ? `/dashboard.html?${qs}` : '/dashboard.html';
  };

  const scenarioCards = [
    {
      title: 'Scenario A — Exact 3-Way Match',
      invoiceId: 'inv-sample-1',
      invoiceNo: 'INV-2026-0412',
      vendor: 'Adityapur Fasteners & Alloys',
      detail:
        '100% alignment on quantities (2,000 pcs), unit rates, and 18% CGST/SGST math.',
      badge: 'Ready for Approval' as const,
      highlight: 'border-[#A7F3D0] bg-[#ECFDF5]/40',
    },
    {
      title: 'Scenario B — Partial Delivery Overbilling',
      invoiceId: 'inv-sample-2',
      invoiceNo: 'INV-2026-0418',
      vendor: 'Jamshedpur Steel & Alloys Pvt. Ltd.',
      detail:
        'Billed 500 kg of MS Rod 10mm while GRN-104 QC confirms only 440 kg received (+₹4,531.20 blocked).',
      badge: 'Flagged: Qty > GRN' as const,
      highlight: 'border-[#FCA5A5] bg-[#FEE2E2]/40',
    },
    {
      title: 'Scenario C — Unit Price & GST Discrepancy',
      invoiceId: 'inv-sample-3',
      invoiceNo: 'INV-2026-0425',
      vendor: 'Bharat Copper & Conductors',
      detail:
        'Unauthorized rate hike (₹245/kg vs. ₹230/kg PO) plus ₹540 excess GST arithmetic error.',
      badge: 'Flagged: Price Mismatch' as const,
      highlight: 'border-[#FCA5A5] bg-[#FEE2E2]/40',
    },
    {
      title: 'Scenario D — Semantic Shorthand (<85%)',
      invoiceId: 'inv-sample-5',
      invoiceNo: 'INV-2026-0437',
      vendor: 'Swastik Packaging Solutions',
      detail:
        '"Box 5P Exp Std (40x30x25)" mapped at 78% confidence — routed to AP reviewer before payout.',
      badge: 'Under Review' as const,
      highlight: 'border-[#FDE68A] bg-[#FEF3C7]/45',
    },
    {
      title: 'Scenario E — Duplicate Invoice Gatekeeper',
      invoiceId: 'inv-sample-6',
      invoiceNo: 'INV-2026-0398',
      vendor: 'Adityapur Fasteners & Alloys',
      detail:
        'Previously settled invoice #INV-2026-0398 resubmitted; full ₹61,360.00 payout immediately blocked.',
      badge: 'CRITICAL: Duplicate Invoice' as const,
      highlight: 'border-[#FCA5A5] bg-[#FEE2E2]/55',
    },
  ];

  const previewInvoices = invoices.slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Sticky Deep Navy Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#1B365D] text-white border-b border-[#142947] shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#10B981] flex items-center justify-center text-white shadow-xs shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-bold text-sm sm:text-base tracking-tight">
                VeriBill SME
              </div>
              <div className="text-[11px] text-slate-300 hidden sm:block">
                AI-Assisted Supplier Invoice Verification
              </div>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-200">
            <a href="#workflow" className="hover:text-white transition-colors">
              5-Stage Pipeline
            </a>
            <a href="#scenarios" className="hover:text-white transition-colors">
              Test Scenarios
            </a>
            <a href="#benchmarks" className="hover:text-white transition-colors">
              SME Benchmarks
            </a>
            <a
              href="/dashboard.html?tab=ledgers"
              className="hover:text-white transition-colors"
            >
              PO &amp; GRN Ledgers
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="/dashboard.html"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              Get Started
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-white">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#1B365D] via-[#10B981] to-[#1B365D]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1B365D] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
              Human-in-the-Loop AP Co-Pilot for Manufacturing SMEs
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#0F172A] tracking-tight leading-[1.15]">
              Stop Supplier Overbilling Before Payout with{' '}
              <span className="text-[#1B365D]">AI 3-Way Verification</span>
            </h1>

            <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-xl">
              Reconcile scanned PDF/image supplier bills against your existing Excel, TallyPrime, or Zoho{' '}
              <strong className="text-[#0F172A]">Purchase Orders (PO)</strong> and warehouse{' '}
              <strong className="text-[#0F172A]">Goods-Received Notes (GRN)</strong> in seconds—catching quantity shortages, price hikes, GST arithmetic errors, and duplicate invoices without costly ERP migrations.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => redirectToDashboard()}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="/dashboard.html?tab=ledgers"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#1B365D] text-sm font-semibold transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#1B365D]" />
                Inspect PO &amp; GRN Ledgers
              </a>
            </div>

            <div className="pt-2 grid grid-cols-3 gap-4 border-t border-[#F1F5F9]">
              <div>
                <div className="text-xl font-bold text-[#1B365D] tabular-nums">
                  {avgSec}s
                </div>
                <div className="text-xs text-[#64748B]">
                  Avg verification vs. 8–12m manual
                </div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#10B981] tabular-nums">
                  100%
                </div>
                <div className="text-xs text-[#64748B]">
                  Deterministic Qty &amp; GST recall
                </div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#DC2626] tabular-nums">
                  {formatInr(totalPrevented)}
                </div>
                <div className="text-xs text-[#64748B]">
                  Overbilling flagged in sample batch
                </div>
              </div>
            </div>
          </div>

          {/* Right Interactive Live Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:p-4 shadow-lg">
              <div className="bg-[#1B365D] text-white rounded-xl px-4 py-3 flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                  <span className="text-xs font-semibold">
                    Live AP Verification Preview ({invoices.length} Invoices • {ledgerCount} PO/GRN Lines)
                  </span>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/15 text-slate-100 font-medium">
                  Zero-Config Demo
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mb-3">
                <div className="bg-white rounded-lg border border-[#E2E8F0] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-[#64748B]">
                    Ready / Clean
                  </div>
                  <div className="text-lg font-bold text-[#059669] tabular-nums">
                    {readyCount}
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-[#E2E8F0] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-[#64748B]">
                    Flagged / Review
                  </div>
                  <div className="text-lg font-bold text-[#DC2626] tabular-nums">
                    {flaggedCount}
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-[#E2E8F0] p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-[#64748B]">
                    Saved (₹)
                  </div>
                  <div className="text-base sm:text-lg font-bold text-[#1B365D] tabular-nums truncate">
                    {formatInr(totalPrevented)}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
                <div className="px-3.5 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-[11px] font-semibold text-[#475569]">
                  <span>Sample 3-Way Queue (Click to open in Dashboard)</span>
                  <span className="text-[#1B365D]">Invoice vs. PO vs. GRN</span>
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {previewInvoices.map((inv) => {
                    const isFlagged =
                      inv.currentStatus.startsWith('Flagged') ||
                      inv.currentStatus.startsWith('CRITICAL');
                    const isReview = inv.currentStatus === 'Under Review';
                    return (
                      <a
                        key={inv.id}
                        href={`/dashboard.html?invoice=${encodeURIComponent(inv.id)}`}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors block ${
                          isFlagged
                            ? 'bg-[#FEE2E2]/45 hover:bg-[#FEE2E2]/75'
                            : isReview
                              ? 'bg-[#FEF3C7]/45 hover:bg-[#FEF3C7]/75'
                              : 'bg-white hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#0F172A] tabular-nums">
                              {inv.invoiceNumber}
                            </span>
                            <span className="text-[11px] font-mono text-[#64748B]">
                              {inv.poNumber}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#475569] truncate">
                            {inv.vendorName} • {inv.discrepancySummary}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-semibold text-[#0F172A] tabular-nums hidden sm:inline">
                            {formatInr(inv.totalBilledAmount)}
                          </span>
                          <StatusBadge status={inv.currentStatus} compact />
                        </div>
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between px-1 text-[11px] text-[#64748B]">
                <span>
                  Each row redirects to its line-by-line 3-way reconciliation
                </span>
                <a
                  href="/dashboard.html"
                  className="font-semibold text-[#1B365D] hover:underline"
                >
                  Open full dashboard →
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Stage Technical Architecture Workflow */}
      <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-14 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
              Modular Verification Architecture
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
              From Unstructured Supplier Bill to Verified Payout in 5 Stages
            </h2>
          </div>
          <a
            href="/dashboard.html?tab=rules"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B365D] hover:underline self-start md:self-auto"
          >
            Inspect Verification Rules &amp; Semantic Map
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex-row lg:grid-cols-5 gap-4">
          {PIPELINE_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between hover:border-[#1B365D]/40 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="w-9 h-9 rounded-lg bg-[#1B365D]/8 text-[#1B365D] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold text-[#94A3B8] tabular-nums">
                      STAGE {item.step}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <div className="mt-4 pt-2.5 border-t border-[#F1F5F9]">
                  <span className="inline-block text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]">
                    {item.tag}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive 5-Scenario Showcase */}
      <section
        id="scenarios"
        className="bg-white border-y border-[#E2E8F0] py-12 lg:py-14"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-[#DC2626]">
              Phase 1 Synthetic Manufacturing Testbed
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
              Engineered to Catch Real-World SME Billing Failure Modes
            </h2>
            <p className="text-sm text-[#64748B] mt-2">
              Explore pre-loaded Indian manufacturing test cases covering Mild Steel Round Bars, Copper Winding Wire, Industrial Lubricants, and Corrugated Cartons. Click any scenario to open its 3-way breakdown in the dashboard.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {scenarioCards.map((card) => (
              <div
                key={card.invoiceId}
                className={`rounded-xl border p-5 flex flex-col justify-between transition-shadow hover:shadow-md ${card.highlight}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <StatusBadge status={card.badge} compact />
                    <span className="text-[11px] font-mono font-semibold text-[#475569]">
                      {card.invoiceNo}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    {card.title}
                  </h3>
                  <p className="text-xs font-medium text-[#1B365D] mt-0.5">
                    {card.vendor}
                  </p>
                  <p className="text-xs text-[#475569] mt-2 leading-relaxed">
                    {card.detail}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-black/8 flex items-center justify-between">
                  <a
                    href={`/dashboard.html?invoice=${encodeURIComponent(card.invoiceId)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B365D] hover:underline"
                  >
                    Inspect in Dashboard
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}

            {/* 6th Card: Direct Get Started CTA */}
            <div className="rounded-xl border border-dashed border-[#1B365D]/40 bg-[#F8FAFC] p-5 flex flex-col justify-between">
              <div>
                <div className="w-9 h-9 rounded-lg bg-[#1B365D] text-white flex items-center justify-center mb-3">
                  <Zap className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Ready to Verify Your Own Invoices?
                </h3>
                <p className="text-xs text-[#64748B] mt-2 leading-relaxed">
                  Drop any PDF/PNG/JPG invoice or upload a custom{' '}
                  <code className="bg-white px-1 py-0.5 rounded border border-[#E2E8F0]">
                    procurement_master.xlsx
                  </code>{' '}
                  inside the interactive verification dashboard.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#E2E8F0]">
                <a
                  href="/dashboard.html"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold"
                >
                  Get Started
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Operational Guardrails & Benchmarks Section */}
      <section
        id="benchmarks"
        className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-14 w-full"
      >
        <div className="rounded-2xl bg-[#1B365D] text-white p-6 sm:p-8 lg:p-10 shadow-md">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[#34D399] text-xs font-semibold">
                <Lock className="w-3.5 h-3.5" />
                Deterministic Financial Guardrails
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                AI Reads the Layout. Deterministic Code Audits Every Rupee.
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">
                To eliminate LLM numerical hallucinations, Gemini / OCR is restricted strictly to text extraction and semantic catalog alignment. Duplicate gatekeeping, GRN quantity caps, unit price comparisons, and CGST/SGST math execute deterministically.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    <AlertOctagon className="w-3.5 h-3.5 text-[#FCA5A5]" />
                    Duplicate
                  </div>
                  <div className="text-lg font-bold mt-1 tabular-nums">0%</div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#FCA5A5]" />
                    Qty &gt; GRN
                  </div>
                  <div className="text-lg font-bold mt-1 tabular-nums">0%</div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />
                    Tax Rounding
                  </div>
                  <div className="text-lg font-bold mt-1 tabular-nums">±₹1.00</div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    <Clock className="w-3.5 h-3.5 text-[#FDE68A]" />
                    Semantic Gate
                  </div>
                  <div className="text-lg font-bold mt-1 tabular-nums">≥ 85%</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white text-[#0F172A] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-[#1B365D]" />
                  <span className="text-sm font-bold">
                    Launch the Verification Dashboard
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#10B981]">
                  Ready
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <a
                  href="/dashboard.html"
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#1B365D] hover:bg-[#F8FAFC] transition-colors"
                >
                  <span className="font-semibold">
                    1. Verification Queue &amp; 3-Way Inspector
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#1B365D]" />
                </a>
                <a
                  href="/dashboard.html?tab=ledgers"
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#1B365D] hover:bg-[#F8FAFC] transition-colors"
                >
                  <span className="font-semibold flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-[#047857]" />
                    2. Master PO &amp; GRN Excel Ledgers
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#1B365D]" />
                </a>
                <a
                  href="/dashboard.html?tab=audit"
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#1B365D] hover:bg-[#F8FAFC] transition-colors"
                >
                  <span className="font-semibold">
                    3. Audit Trail CSV &amp; Accuracy Benchmarks
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#1B365D]" />
                </a>
              </div>

              <a
                href="/dashboard.html"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold shadow-xs transition-colors"
              >
                Get Started Now
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-[#E2E8F0] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <div>
            <strong className="text-[#1B365D]">VeriBill SME</strong> — AI-Assisted Supplier Invoice Verification Prototype • SDG 9 (Industry &amp; Innovation) &amp; SDG 8 (Decent Work &amp; Growth)
          </div>
          <div className="flex items-center gap-4">
            <a
              href="/dashboard.html"
              className="hover:text-[#1B365D] font-medium"
            >
              Dashboard
            </a>
            <a
              href="/dashboard.html?tab=ledgers"
              className="hover:text-[#1B365D] font-medium"
            >
              Ledgers
            </a>
            <a
              href="/dashboard.html?tab=rules"
              className="hover:text-[#1B365D] font-medium"
            >
              Rules
            </a>
            <a
              href="/dashboard.html?tab=audit"
              className="hover:text-[#1B365D] font-medium"
            >
              Audit Log
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
