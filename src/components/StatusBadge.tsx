import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { VerificationStatus } from '../types/invoice';

interface StatusBadgeProps {
  status: VerificationStatus;
  compact?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, compact }) => {
  const base = `inline-flex items-center gap-1.5 rounded-full font-medium border whitespace-nowrap ${
    compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
  }`;

  if (status === 'Ready for Approval') {
    return (
      <span
        className={`${base} bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]`}
      >
        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
        Ready for Approval
      </span>
    );
  }

  if (status === 'Approved') {
    return (
      <span
        className={`${base} bg-[#D1FAE5] text-[#065F46] border-[#6EE7B7]`}
      >
        <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
        Approved
      </span>
    );
  }

  if (status === 'Under Review') {
    return (
      <span
        className={`${base} bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]`}
      >
        <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
        Under Review
      </span>
    );
  }

  if (status === 'CRITICAL: Duplicate Invoice') {
    return (
      <span
        className={`${base} bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5] font-semibold`}
      >
        <AlertOctagon className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
        CRITICAL: Duplicate Invoice
      </span>
    );
  }

  if (status === 'Held for Vendor Query') {
    return (
      <span
        className={`${base} bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]`}
      >
        <XCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
        Held for Vendor Query
      </span>
    );
  }

  return (
    <span
      className={`${base} bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]`}
    >
      <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
      {status}
    </span>
  );
};

export function getRowTintClass(
  status: VerificationStatus,
  isSelected: boolean
): string {
  const selectedRing = isSelected ? 'ring-2 ring-inset ring-[#1B365D]' : '';

  if (
    status === 'CRITICAL: Duplicate Invoice' ||
    status === 'Flagged: Qty > GRN' ||
    status === 'Flagged: Price Mismatch' ||
    status === 'Flagged: Missing PO' ||
    status === 'Held for Vendor Query'
  ) {
    return `bg-[#FEE2E2]/45 hover:bg-[#FEE2E2]/75 ${selectedRing}`;
  }

  if (status === 'Under Review') {
    return `bg-[#FEF3C7]/45 hover:bg-[#FEF3C7]/75 ${selectedRing}`;
  }

  if (isSelected) {
    return `bg-[#EFF6FF] hover:bg-[#EFF6FF] ${selectedRing}`;
  }

  return 'bg-white hover:bg-[#F8FAFC]';
}
