import React from 'react';
import { ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import { SEMANTIC_SYNONYM_MAP } from '../data/sampleManufacturingData';
import { VerificationRulesConfig } from '../types/invoice';

interface RulesAndCatalogViewProps {
  rules: VerificationRulesConfig;
  onUpdateRules: (updated: VerificationRulesConfig) => void;
}

export const RulesAndCatalogView: React.FC<RulesAndCatalogViewProps> = ({
  rules,
  onUpdateRules,
}) => {
  return (
    <div className="space-y-5">
      {/* Deterministic Business Rules Matrix */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-[#1B365D]" />
              <h2 className="text-base font-bold text-[#0F172A]">
                Verification Threshold Matrix (Deterministic Business Rules)
              </h2>
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Arithmetic, duplicate detection, and quantity guardrails execute deterministically outside the LLM so zero numerical hallucinations occur.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-medium shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            Phase 1.3 Rules Active
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="text-xs font-semibold text-[#64748B] uppercase">
              Duplicate Invoice Tolerance
            </div>
            <div className="mt-1 text-2xl font-bold text-[#DC2626] tabular-nums">
              {rules.duplicateTolerancePct}%
            </div>
            <p className="text-xs text-[#475569] mt-1.5">
              Strict zero-tolerance check on (Vendor Name + Invoice Number) against settled and active queue logs.
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="text-xs font-semibold text-[#64748B] uppercase">
              Qty &gt; GRN Guardrail
            </div>
            <div className="mt-1 text-2xl font-bold text-[#DC2626] tabular-nums">
              {rules.qtyOverGrnTolerancePct}%
            </div>
            <p className="text-xs text-[#475569] mt-1.5">
              Zero tolerance if Invoice Billed Qty exceeds Warehouse GRN QC-Passed Received Qty.
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B] uppercase">
                Tax Rounding Tolerance
              </span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#1B365D] tabular-nums">
                ±₹{rules.taxRoundingToleranceInr.toFixed(2)}
              </span>
              <span className="text-xs text-[#64748B]">
                / ±{rules.taxRateTolerancePct}%
              </span>
            </div>
            <div className="mt-2">
              <input
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={rules.taxRoundingToleranceInr}
                onChange={(e) =>
                  onUpdateRules({
                    ...rules,
                    taxRoundingToleranceInr: Number(e.target.value),
                  })
                }
                className="w-full accent-[#1B365D]"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="text-xs font-semibold text-[#64748B] uppercase">
              Semantic Match Threshold
            </div>
            <div className="mt-1 text-2xl font-bold text-[#D97706] tabular-nums">
              {rules.semanticConfidenceThreshold}%
            </div>
            <div className="mt-2">
              <input
                type="range"
                min={70}
                max={95}
                step={1}
                value={rules.semanticConfidenceThreshold}
                onChange={(e) =>
                  onUpdateRules({
                    ...rules,
                    semanticConfidenceThreshold: Number(e.target.value),
                  })
                }
                className="w-full accent-[#D97706]"
              />
            </div>
            <p className="text-[11px] text-[#64748B] mt-1">
              Matches below {rules.semanticConfidenceThreshold}% automatically trigger <strong>Under Review</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Semantic Item Normalization Dictionary */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#1B365D]" />
              <h3 className="text-sm font-bold text-[#0F172A]">
                AI Semantic Catalog Alignment Benchmarks
              </h3>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Resolves vendor abbreviations and informal bill descriptions against the plant&apos;s internal PO item master.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-2.5 px-4">Supplier Shorthand (Invoice)</th>
                <th className="py-2.5 px-4">Canonical PO Catalog Description</th>
                <th className="py-2.5 px-4">Material Category</th>
                <th className="py-2.5 px-4 text-right">Confidence</th>
                <th className="py-2.5 px-4">Routing Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {SEMANTIC_SYNONYM_MAP.map((item) => {
                const isLow = item.confidence < rules.semanticConfidenceThreshold;
                return (
                  <tr key={item.canonical} className="bg-white hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-mono text-[#334155]">
                      {item.shorthand}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">
                      {item.canonical}
                    </td>
                    <td className="py-3 px-4 text-[#64748B]">{item.category}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold">
                      <span
                        className={`px-2 py-0.5 rounded-full border ${
                          isLow
                            ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
                            : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                        }`}
                      >
                        {item.confidence}%
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {isLow ? (
                        <span className="text-[#D97706] font-medium">
                          Flagged: Under Review (&lt;{rules.semanticConfidenceThreshold}%)
                        </span>
                      ) : (
                        <span className="text-[#059669] font-medium">
                          Auto-Aligned for 3-Way Check
                        </span>
                      )}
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
