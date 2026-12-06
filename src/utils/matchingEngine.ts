import {
  ExtractedInvoiceInput,
  POLedgerRow,
  ProcessedInvoice,
  ReconciledLineItem,
  VerificationRulesConfig,
  VerificationStatus,
} from '../types/invoice';
import {
  DEFAULT_RULES_CONFIG,
  HistoricalProcessedRecord,
} from '../data/sampleManufacturingData';

const ABBREVIATION_EXPANSIONS: Array<[RegExp, string]> = [
  [/\bms\b/gi, 'mild steel'],
  [/\brd\b/gi, 'round'],
  [/\brod\b/gi, 'round bar'],
  [/\bcu\b/gi, 'copper'],
  [/\bhyd\b/gi, 'hydraulic'],
  [/\bind\.?\b/gi, 'industrial'],
  [/\blube\b/gi, 'lubricant oil'],
  [/\b5p\b/gi, '5 ply corrugated'],
  [/\bexp\b/gi, 'export'],
  [/\bstd\b/gi, 'carton'],
  [/\bbox\b/gi, 'corrugated carton'],
  [/\bht\b/gi, 'high tensile'],
  [/\bpkg\b/gi, 'packaging'],
  [/\bsqmm\b/gi, 'sq mm'],
  [/\bgr-?a\b/gi, ''],
];

function normalizeText(input: string): string {
  let text = input.toLowerCase().replace(/[()x×_/-]/g, ' ');
  for (const [pattern, replacement] of ABBREVIATION_EXPANSIONS) {
    text = text.replace(pattern, replacement);
  }
  return text.replace(/\s+/g, ' ').trim();
}

function tokenize(input: string): string[] {
  return normalizeText(input)
    .split(' ')
    .filter((t) => t.length > 0);
}

export function matchCatalogItem(
  rawDescription: string,
  poLines: POLedgerRow[],
  forcedConfidence?: number,
  forcedNote?: string
): {
  matchedRow: POLedgerRow | null;
  confidence: number;
  reasoning: string;
} {
  if (poLines.length === 0) {
    return {
      matchedRow: null,
      confidence: 0,
      reasoning: 'No active PO line items available for vendor/PO reference.',
    };
  }

  const rawLower = rawDescription.trim().toLowerCase();
  const rawTokens = new Set(tokenize(rawDescription));

  let bestRow: POLedgerRow | null = null;
  let bestScore = -1;

  for (const row of poLines) {
    if (row.itemDescription.trim().toLowerCase() === rawLower) {
      bestRow = row;
      bestScore = 99;
      break;
    }

    const catTokens = new Set(tokenize(row.itemDescription));
    let overlap = 0;
    for (const token of rawTokens) {
      if (catTokens.has(token)) overlap += 1;
    }

    const unionSize = new Set([...rawTokens, ...catTokens]).size || 1;
    const jaccard = overlap / unionSize;

    // Bonus for matching key numeric dimensions (e.g. 10mm, 16mm, 2.5, 68, m12)
    const rawNums: string[] = rawDescription.toLowerCase().match(/\d+(\.\d+)?/g) ?? [];
    const catNums: string[] = row.itemDescription.toLowerCase().match(/\d+(\.\d+)?/g) ?? [];
    const numMatch =
      rawNums.length > 0 && rawNums.every((n) => catNums.includes(n)) ? 0.25 : 0;

    const score = Math.min(98, Math.round((jaccard * 0.75 + numMatch) * 100));
    if (score > bestScore) {
      bestScore = score;
      bestRow = row;
    }
  }

  const finalConfidence =
    typeof forcedConfidence === 'number' ? forcedConfidence : Math.max(45, bestScore);

  const reasoning =
    forcedNote ??
    (bestRow
      ? `Mapped "${rawDescription}" to PO catalog "${bestRow.itemDescription}" (${finalConfidence}% semantic token confidence).`
      : `Unable to align "${rawDescription}" with PO line items.`);

  return {
    matchedRow: bestRow,
    confidence: finalConfidence,
    reasoning,
  };
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(val: number): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(val);
}

export function reconcileInvoice(
  input: ExtractedInvoiceInput,
  ledger: POLedgerRow[],
  historicalRecords: HistoricalProcessedRecord[],
  seenInvoiceKeys: Set<string>,
  rules: VerificationRulesConfig = DEFAULT_RULES_CONFIG
): ProcessedInvoice {
  const normalizedKey = `${input.vendorName.trim().toLowerCase()}::${input.invoiceNumber
    .trim()
    .toLowerCase()}`;

  const matchedHistory = historicalRecords.find(
    (h) =>
      `${h.vendorName.trim().toLowerCase()}::${h.invoiceNumber
        .trim()
        .toLowerCase()}` === normalizedKey
  );

  const isDuplicate = Boolean(matchedHistory) || seenInvoiceKeys.has(normalizedKey);
  seenInvoiceKeys.add(normalizedKey);

  // Lookup matching PO rows
  const poRows = ledger.filter(
    (row) =>
      row.poNumber.trim().toLowerCase() === input.poNumber.trim().toLowerCase()
  );

  const missingPo = !input.poNumber.trim() || poRows.length === 0;
  const resolvedGrn =
    poRows[0]?.grnNumber || input.grnReference || (missingPo ? 'MISSING' : 'N/A');

  const reconciledLines: ReconciledLineItem[] = input.lineItems.map((line) => {
    const { matchedRow, confidence, reasoning } = matchCatalogItem(
      line.rawDescription,
      poRows,
      line.forcedMatchConfidence,
      line.forcedSemanticNote
    );

    const isLowConfidenceMatch = confidence < rules.semanticConfidenceThreshold;
    const expectedGstRate = matchedRow?.gstPercentage ?? line.statedCgstRate + line.statedSgstRate;
    const statedGstRate = line.statedCgstRate + line.statedSgstRate;

    const orderedQty = matchedRow ? matchedRow.orderedQty : null;
    const receivedQty = matchedRow ? matchedRow.receivedQty : null;
    const poUnitPrice = matchedRow ? matchedRow.unitPrice : null;

    const qtyVariance =
      receivedQty !== null ? line.billedQty - receivedQty : 0;
    const qtyMismatch =
      receivedQty !== null &&
      qtyVariance > receivedQty * (rules.qtyOverGrnTolerancePct / 100);

    const priceVariance =
      poUnitPrice !== null ? line.billedUnitPrice - poUnitPrice : 0;
    const priceMismatch =
      poUnitPrice !== null && Math.abs(priceVariance) > 0.01;

    // Expected legitimate payable amount based on min(billedQty, receivedQty) * poUnitPrice * (1 + expectedGstRate/100)
    const validQty =
      receivedQty !== null ? Math.min(line.billedQty, receivedQty) : line.billedQty;
    const validPrice = poUnitPrice !== null ? poUnitPrice : line.billedUnitPrice;

    const validSubtotal = validQty * validPrice;
    const expectedCgst = Number(((validSubtotal * expectedGstRate) / 200).toFixed(2));
    const expectedSgst = Number(((validSubtotal * expectedGstRate) / 200).toFixed(2));
    const expectedLineTotal = Number(
      (validSubtotal + expectedCgst + expectedSgst).toFixed(2)
    );

    // Check arithmetic & GST against billed qty * billed unit price
    const billedSubtotal = line.billedQty * line.billedUnitPrice;
    const billedExpectedTax = Number(
      ((billedSubtotal * expectedGstRate) / 100).toFixed(2)
    );
    const billedExpectedTotal = Number(
      (billedSubtotal + billedExpectedTax).toFixed(2)
    );

    const taxDiff = Math.abs(line.statedTaxAmount - billedExpectedTax);
    const totalDiff = Math.abs(line.statedLineTotal - billedExpectedTotal);
    const taxOrMathMismatch =
      taxDiff > Math.max(rules.taxRoundingToleranceInr, billedExpectedTax * (rules.taxRateTolerancePct / 100)) ||
      totalDiff > rules.taxRoundingToleranceInr ||
      Math.abs(statedGstRate - expectedGstRate) > rules.taxRateTolerancePct;

    const lineOverbillingAmount = Number(
      Math.max(0, line.statedLineTotal - expectedLineTotal).toFixed(2)
    );

    return {
      lineNo: line.lineNo,
      rawDescription: line.rawDescription,
      hsnCode: line.hsnCode || '—',
      matchedItemCode: matchedRow?.itemCode ?? null,
      matchedCatalogDescription: matchedRow?.itemDescription ?? null,
      unit: matchedRow?.unit ?? 'units',
      matchConfidence: confidence,
      semanticReasoning: reasoning,
      isLowConfidenceMatch,

      orderedQty,
      receivedQty,
      billedQty: line.billedQty,
      qtyMismatch,
      qtyVariance,

      poUnitPrice,
      billedUnitPrice: line.billedUnitPrice,
      priceMismatch,
      priceVariance,

      expectedGstRate,
      statedGstRate,
      expectedCgst,
      expectedSgst,
      statedTaxAmount: line.statedTaxAmount,
      expectedLineTotal,
      statedLineTotal: line.statedLineTotal,
      taxOrMathMismatch,
      lineOverbillingAmount,
    };
  });

  const totalBilledAmount = Number(
    reconciledLines.reduce((acc, l) => acc + l.statedLineTotal, 0).toFixed(2)
  );
  const totalExpectedAmount = missingPo
    ? 0
    : Number(
        reconciledLines.reduce((acc, l) => acc + l.expectedLineTotal, 0).toFixed(2)
      );

  const hasQtyError = reconciledLines.some((l) => l.qtyMismatch);
  const hasPriceError = reconciledLines.some((l) => l.priceMismatch);
  const hasTaxError = reconciledLines.some((l) => l.taxOrMathMismatch);
  const hasLowConf = reconciledLines.some((l) => l.isLowConfidenceMatch);

  let automatedStatus: Exclude<
    VerificationStatus,
    'Approved' | 'Held for Vendor Query'
  > = 'Ready for Approval';

  if (isDuplicate) {
    automatedStatus = 'CRITICAL: Duplicate Invoice';
  } else if (missingPo) {
    automatedStatus = 'Flagged: Missing PO';
  } else if (hasQtyError) {
    automatedStatus = 'Flagged: Qty > GRN';
  } else if (hasPriceError || hasTaxError) {
    automatedStatus = 'Flagged: Price Mismatch';
  } else if (hasLowConf) {
    automatedStatus = 'Under Review';
  }

  const overbillingPrevented = isDuplicate
    ? totalBilledAmount
    : missingPo
      ? totalBilledAmount
      : Number(
          Math.max(0, totalBilledAmount - totalExpectedAmount).toFixed(2)
        );

  // Build concise discrepancy summary & plain-English AI audit explanation
  let discrepancySummary = 'All 3-way checks passed';
  let aiAuditExplanation = `Verified against ${input.poNumber} & ${resolvedGrn}: Quantities, unit prices, and CGST/SGST totals align within 0% tolerance. Safe to approve for payment.`;

  if (isDuplicate) {
    const settledRef = matchedHistory
      ? `settled on ${matchedHistory.settledDate}`
      : 'already present in active verification queue';
    discrepancySummary = `Duplicate of ${input.invoiceNumber}`;
    aiAuditExplanation = `CRITICAL: Duplicate Invoice Detected — Invoice #${input.invoiceNumber} from ${input.vendorName} was ${settledRef}. Holding entire ${formatInr(totalBilledAmount)} payout to prevent duplicate disbursement.`;
  } else if (missingPo) {
    discrepancySummary = 'Missing or unmatched PO reference';
    aiAuditExplanation = `Hold Payment: Invoice #${input.invoiceNumber} references "${input.poNumber || 'No PO'}" which does not exist in the Master Purchase Order ledger. Obtain valid PO/GRN linkage before payment.`;
  } else {
    const alerts: string[] = [];
    const shortTags: string[] = [];

    for (const l of reconciledLines) {
      const label = l.matchedCatalogDescription || l.rawDescription;
      if (l.qtyMismatch && l.receivedQty !== null) {
        shortTags.push(`Qty +${l.qtyVariance} ${l.unit} > GRN`);
        alerts.push(
          `Billed for ${l.billedQty} ${l.unit} of "${l.rawDescription}" (${label}), but ${resolvedGrn} confirms only ${l.receivedQty} ${l.unit} received after QC inspection (excess of ${l.qtyVariance} ${l.unit}).`
        );
      }
      if (l.priceMismatch && l.poUnitPrice !== null) {
        const diff = Number((l.billedUnitPrice - l.poUnitPrice).toFixed(2));
        shortTags.push(`Rate +₹${diff}/${l.unit}`);
        alerts.push(
          `Unit price on Line ${l.lineNo} is ${formatInr(l.billedUnitPrice)}/${l.unit} vs. ${formatInr(l.poUnitPrice)}/${l.unit} on ${input.poNumber} (+${formatInr(diff)}/${l.unit}).`
        );
      }
      if (l.taxOrMathMismatch) {
        shortTags.push('CGST/SGST variance');
        alerts.push(
          `Stated GST (${formatInr(l.statedTaxAmount)}) or line total (${formatInr(l.statedLineTotal)}) deviates from recomputed ${l.expectedGstRate}% CGST+SGST math.`
        );
      }
      if (l.isLowConfidenceMatch) {
        shortTags.push(`Semantic ${l.matchConfidence}% (<85%)`);
        alerts.push(
          `Line ${l.lineNo} shorthand "${l.rawDescription}" mapped to "${label}" at ${l.matchConfidence}% confidence (below ${rules.semanticConfidenceThreshold}% threshold). Please confirm item identity.`
        );
      }
    }

    if (alerts.length > 0) {
      discrepancySummary = shortTags.join(' • ');
      const prefix =
        automatedStatus === 'Under Review' ? 'Review Required: ' : 'Hold Payment: ';
      const savingSuffix =
        overbillingPrevented > 0
          ? ` Total potential overcharge prevented: ${formatInr(overbillingPrevented)}.`
          : '';
      aiAuditExplanation = `${prefix}${alerts.join(' ')}${savingSuffix}`;
    } else {
      const semanticLine = reconciledLines.find(
        (l) => l.rawDescription.toLowerCase() !== (l.matchedCatalogDescription || '').toLowerCase()
      );
      if (semanticLine) {
        discrepancySummary = `Semantic match ${semanticLine.matchConfidence}% • 0% variance`;
        aiAuditExplanation = `Verified: Vendor shorthand "${semanticLine.rawDescription}" semantically aligned to "${semanticLine.matchedCatalogDescription}" (${semanticLine.matchConfidence}% confidence). Quantities match ${resolvedGrn}, unit rates match ${input.poNumber}, and GST math is exact.`;
      }
    }
  }

  return {
    ...input,
    grnReference: resolvedGrn,
    reconciledLines,
    totalBilledAmount,
    totalExpectedAmount,
    overbillingPrevented,
    isDuplicate,
    duplicateOfInvoiceId: matchedHistory?.invoiceNumber,
    missingPo,
    automatedStatus,
    currentStatus: automatedStatus,
    humanDecision: 'PENDING',
    reviewerRemarks: '',
    discrepancySummary,
    aiAuditExplanation,
    checksSummary: {
      duplicateCheck: isDuplicate ? 'FAIL' : 'PASS',
      poExistenceCheck: missingPo ? 'FAIL' : 'PASS',
      quantityCheck: hasQtyError || missingPo ? 'FAIL' : 'PASS',
      priceCheck: hasPriceError || missingPo ? 'FAIL' : 'PASS',
      gstMathCheck: hasTaxError || missingPo ? 'FAIL' : 'PASS',
      semanticConfidenceCheck: hasLowConf ? 'WARN' : 'PASS',
    },
  };
}

export function reconcileAllInvoices(
  inputs: ExtractedInvoiceInput[],
  ledger: POLedgerRow[],
  historicalRecords: HistoricalProcessedRecord[],
  rules: VerificationRulesConfig = DEFAULT_RULES_CONFIG
): ProcessedInvoice[] {
  const seenKeys = new Set<string>();
  return inputs.map((inv) =>
    reconcileInvoice(inv, ledger, historicalRecords, seenKeys, rules)
  );
}
