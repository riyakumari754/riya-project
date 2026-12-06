import React, { useState } from 'react';
import { KeyRound, Shield, UserCheck, X } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  geminiApiKey: string;
  reviewerName: string;
  onClose: () => void;
  onSave: (apiKey: string, reviewerName: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  geminiApiKey,
  reviewerName,
  onClose,
  onSave,
}) => {
  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [nameInput, setNameInput] = useState(reviewerName);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl max-w-lg w-full overflow-hidden">
        <div className="bg-[#1B365D] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#10B981]" />
            <h3 className="text-sm font-bold">
              Pipeline &amp; Reviewer Configuration
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div>
            <label className="flex items-center gap-1.5 font-semibold text-[#0F172A] mb-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#1B365D]" />
              Authorized AP Reviewer Name
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Riya Kumari (AP Lead)"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
            />
            <p className="text-[11px] text-[#64748B] mt-1">
              Stamped on every approval, vendor hold decision, and exported CSV audit report.
            </p>
          </div>

          <div>
            <label className="flex items-center gap-1.5 font-semibold text-[#0F172A] mb-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#1B365D]" />
              Optional Gemini API Key (Live Invoice Vision + JSON Extraction)
            </label>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIza... (leave blank for Zero-Config Simulation Engine)"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
            />
            <p className="text-[11px] text-[#64748B] mt-1 leading-relaxed">
              When left blank, uploaded PDF/PNG/JPG invoices run through the built-in zero-config OCR &amp; AI extraction simulator. If a key is supplied, uploaded invoices are sent directly to <code className="bg-[#F1F5F9] px-1 rounded">gemini-2.5-flash</code> for live structured JSON extraction, while all arithmetic and 3-way rules remain 100% deterministic.
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(keyInput.trim(), nameInput.trim() || 'AP Reviewer');
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-[#1B365D] hover:bg-[#142947] text-white text-xs font-semibold cursor-pointer"
          >
            Save Configuration
          </button>
        </div>
      </div>
    </div>
  );
};
