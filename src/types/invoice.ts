export type VerificationStatus =
  | 'Ready for Approval'
  | 'Flagged: Qty > GRN'
  | 'Flagged: Price Mismatch'
  | 'Under Review'
  | 'CRITICAL: Duplicate Invoice'
  | 'Flagged: Missing PO'
  | 'Approved'
  | 'Held for Vendor Query';

export type DecisionAction = 'PENDING' | 'APPROVED' | 'HELD';

export interface POLedgerRow {
  poNumber: string;
  grnNumber: string;
  vendorName: string;
  gstin: string;
  itemCode: string;
  itemDescription: string;
  unit: string;
  orderedQty: number;
  receivedQty: number;
  unitPrice: number;
  gstPercentage: number;
  deliveryDate: string;
}

export interface InvoiceLineItemInput {
  lineNo: number;
  rawDescription: string;
  hsnCode?: string;
  billedQty: number;
  billedUnitPrice: number;
  statedCgstRate: number;
  statedSgstRate: number;
  statedTaxAmount: number;
  statedLineTotal: number;
  /** Optional override for pre-seeded semantic test scenarios */
  forcedMatchConfidence?: number;
  forcedSemanticNote?: string;
}

export interface ReconciledLineItem {
  lineNo: number;
  rawDescription: string;
  hsnCode: string;
  matchedItemCode: string | null;
  matchedCatalogDescription: string | null;
  unit: string;
  matchConfidence: number; // 0-100
  semanticReasoning: string;
  isLowConfidenceMatch: boolean;

  orderedQty: number | null;
  receivedQty: number | null;
  billedQty: number;
  qtyMismatch: boolean;
  qtyVariance: number;

  poUnitPrice: number | null;
  billedUnitPrice: number;
  priceMismatch: boolean;
  priceVariance: number;

  expectedGstRate: number;
  statedGstRate: number;
  expectedCgst: number;
  expectedSgst: number;
  statedTaxAmount: number;
  expectedLineTotal: number;
  statedLineTotal: number;
  taxOrMathMismatch: boolean;
  lineOverbillingAmount: number;
}

export interface ExtractedInvoiceInput {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  vendorName: string;
  vendorGstin: string;
  poNumber: string;
  grnReference: string;
  fileName: string;
  fileType: 'PDF' | 'PNG' | 'JPG';
  filePreviewUrl?: string;
  rawOcrSnippet: string;
  scenarioTag: string;
  processedAt: string;
  processingTimeMs: number;
  lineItems: InvoiceLineItemInput[];
}

export interface ProcessedInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  vendorName: string;
  vendorGstin: string;
  poNumber: string;
  grnReference: string;
  fileName: string;
  fileType: 'PDF' | 'PNG' | 'JPG';
  filePreviewUrl?: string;
  rawOcrSnippet: string;
  scenarioTag: string;
  processedAt: string;
  processingTimeMs: number;

  reconciledLines: ReconciledLineItem[];
  totalBilledAmount: number;
  totalExpectedAmount: number;
  overbillingPrevented: number;
  isDuplicate: boolean;
  duplicateOfInvoiceId?: string;
  missingPo: boolean;

  automatedStatus: Exclude<VerificationStatus, 'Approved' | 'Held for Vendor Query'>;
  currentStatus: VerificationStatus;
  humanDecision: DecisionAction;
  reviewerRemarks: string;
  reviewedBy?: string;
  reviewedAt?: string;

  discrepancySummary: string;
  aiAuditExplanation: string;
  checksSummary: {
    duplicateCheck: 'PASS' | 'FAIL';
    poExistenceCheck: 'PASS' | 'FAIL';
    quantityCheck: 'PASS' | 'FAIL';
    priceCheck: 'PASS' | 'FAIL';
    gstMathCheck: 'PASS' | 'FAIL';
    semanticConfidenceCheck: 'PASS' | 'WARN';
  };
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  invoiceNumber: string;
  vendorName: string;
  poNumber: string;
  grnReference: string;
  billedAmount: number;
  overbillingPrevented: number;
  automatedStatus: string;
  humanDecision: string;
  actor: string;
  remarks: string;
  auditExplanation: string;
}

export interface VerificationRulesConfig {
  duplicateTolerancePct: number; // 0
  qtyOverGrnTolerancePct: number; // 0
  taxRoundingToleranceInr: number; // 1.00
  taxRateTolerancePct: number; // 0.5
  semanticConfidenceThreshold: number; // 85
}
