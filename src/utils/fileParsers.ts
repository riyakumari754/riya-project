import * as XLSX from 'xlsx';
import {
  AuditLogEntry,
  ExtractedInvoiceInput,
  POLedgerRow,
  ProcessedInvoice,
} from '../types/invoice';

/**
 * Normalizes column headers from CSV/XLSX files so minor naming differences
 * (e.g. "PO_Number", "poNumber", "PO No") still parse reliably.
 */
function pickField(
  row: Record<string, unknown>,
  candidates: string[],
  fallback = ''
): string {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const target = candidate.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matchKey = keys.find(
      (k) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === target
    );
    if (matchKey !== undefined && row[matchKey] !== undefined && row[matchKey] !== null) {
      return String(row[matchKey]).trim();
    }
  }
  return fallback;
}

function pickNumber(
  row: Record<string, unknown>,
  candidates: string[],
  fallback = 0
): number {
  const raw = pickField(row, candidates, '');
  if (!raw) return fallback;
  const cleaned = raw.replace(/[₹,\s]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function parseLedgerFile(file: File): Promise<{
  rows: POLedgerRow[];
  sheetNames: string[];
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;

  // Check if workbook follows execution plan's two-tab structure:
  // Purchase_Orders and Goods_Received_Notes
  const poSheetName = sheetNames.find((s) =>
    s.toLowerCase().includes('purchase_order') || s.toLowerCase() === 'po'
  );
  const grnSheetName = sheetNames.find((s) =>
    s.toLowerCase().includes('goods_received') || s.toLowerCase() === 'grn'
  );

  if (poSheetName && grnSheetName) {
    const poRaw = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[poSheetName]
    );
    const grnRaw = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[grnSheetName]
    );

    const grnLookup = new Map<string, { grnNumber: string; receivedQty: number; deliveryDate: string }>();
    for (const g of grnRaw) {
      const poNo = pickField(g, ['PO_Number', 'poNumber', 'PO No']);
      const itemCode = pickField(g, ['Item_Code', 'itemCode', 'SKU']);
      const key = `${poNo.toLowerCase()}::${itemCode.toLowerCase()}`;
      grnLookup.set(key, {
        grnNumber: pickField(g, ['GRN_Number', 'grnNumber', 'GRN No'], 'GRN-AUTO'),
        receivedQty: pickNumber(g, ['Received_Qty', 'receivedQty', 'GRN_Qty'], 0),
        deliveryDate: pickField(g, ['Delivery_Date', 'deliveryDate', 'GRN_Date'], '2026-12-04'),
      });
    }

    const merged: POLedgerRow[] = poRaw.map((r, idx) => {
      const poNumber = pickField(r, ['PO_Number', 'poNumber', 'PO No'], `PO-2026-${100 + idx}`);
      const itemCode = pickField(r, ['Item_Code', 'itemCode', 'SKU'], `ITEM-${idx + 1}`);
      const grnInfo = grnLookup.get(`${poNumber.toLowerCase()}::${itemCode.toLowerCase()}`);

      return {
        poNumber,
        grnNumber:
          grnInfo?.grnNumber ||
          pickField(r, ['GRN_Number', 'grnNumber', 'GRN No'], `GRN-${100 + idx}`),
        vendorName: pickField(r, ['Vendor_Name', 'vendorName', 'Supplier'], 'Unknown Vendor'),
        gstin: pickField(r, ['GSTIN', 'Vendor_GSTIN', 'gstin'], '20AAACX0000A1Z5'),
        itemCode,
        itemDescription: pickField(
          r,
          ['Item_Description', 'itemDescription', 'Description', 'Item'],
          'Industrial Material'
        ),
        unit: pickField(r, ['Unit', 'UOM', 'unit'], 'units'),
        orderedQty: pickNumber(r, ['Ordered_Qty', 'orderedQty', 'PO_Qty', 'Qty'], 0),
        receivedQty:
          grnInfo?.receivedQty ??
          pickNumber(r, ['Received_Qty', 'receivedQty', 'GRN_Qty'], 0),
        unitPrice: pickNumber(r, ['Unit_Price', 'unitPrice', 'Rate'], 0),
        gstPercentage: pickNumber(r, ['GST_Percentage', 'gstPercentage', 'GST_Rate', 'GST'], 18),
        deliveryDate:
          grnInfo?.deliveryDate ||
          pickField(r, ['Delivery_Date', 'deliveryDate'], '2026-12-04'),
      };
    });

    return { rows: merged.filter((r) => r.poNumber && r.itemDescription), sheetNames };
  }

  // Fallback: single-sheet combined PO & GRN ledger (CSV or single-tab XLSX)
  const firstSheet = workbook.Sheets[sheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

  const rows: POLedgerRow[] = rawRows.map((r, idx) => ({
    poNumber: pickField(r, ['PO_Number', 'poNumber', 'PO No'], `PO-2026-${100 + idx}`),
    grnNumber: pickField(r, ['GRN_Number', 'grnNumber', 'GRN No'], `GRN-${100 + idx}`),
    vendorName: pickField(r, ['Vendor_Name', 'vendorName', 'Supplier'], 'Unknown Vendor'),
    gstin: pickField(r, ['GSTIN', 'Vendor_GSTIN', 'gstin'], '20AAACX0000A1Z5'),
    itemCode: pickField(r, ['Item_Code', 'itemCode', 'SKU'], `ITEM-${idx + 1}`),
    itemDescription: pickField(
      r,
      ['Item_Description', 'itemDescription', 'Description', 'Item'],
      'Manufacturing Item'
    ),
    unit: pickField(r, ['Unit', 'UOM', 'unit'], 'units'),
    orderedQty: pickNumber(r, ['Ordered_Qty', 'orderedQty', 'PO_Qty', 'Qty'], 0),
    receivedQty: pickNumber(r, ['Received_Qty', 'receivedQty', 'GRN_Qty'], 0),
    unitPrice: pickNumber(r, ['Unit_Price', 'unitPrice', 'Rate'], 0),
    gstPercentage: pickNumber(r, ['GST_Percentage', 'gstPercentage', 'GST_Rate', 'GST'], 18),
    deliveryDate: pickField(r, ['Delivery_Date', 'deliveryDate'], '2026-12-04'),
  }));

  return { rows: rows.filter((r) => r.poNumber && r.itemDescription), sheetNames };
}

export function downloadSampleMasterWorkbook(ledger: POLedgerRow[]): void {
  const poTab = ledger.map((r) => ({
    PO_Number: r.poNumber,
    Vendor_Name: r.vendorName,
    GSTIN: r.gstin,
    Item_Code: r.itemCode,
    Item_Description: r.itemDescription,
    Unit: r.unit,
    Ordered_Qty: r.orderedQty,
    Unit_Price: r.unitPrice,
    GST_Percentage: r.gstPercentage,
  }));

  const grnTab = ledger.map((r) => ({
    GRN_Number: r.grnNumber,
    PO_Number: r.poNumber,
    Vendor_Name: r.vendorName,
    Item_Code: r.itemCode,
    Item_Description: r.itemDescription,
    Received_Qty: r.receivedQty,
    Delivery_Date: r.deliveryDate,
    QC_Status: r.receivedQty < r.orderedQty ? 'Partial Pass' : 'Accepted',
  }));

  const wb = XLSX.utils.book_new();
  const wsPo = XLSX.utils.json_to_sheet(poTab);
  const wsGrn = XLSX.utils.json_to_sheet(grnTab);

  XLSX.utils.book_append_sheet(wb, wsPo, 'Purchase_Orders');
  XLSX.utils.book_append_sheet(wb, wsGrn, 'Goods_Received_Notes');

  XLSX.writeFile(wb, 'procurement_master.xlsx');
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAuditLogCsv(
  invoices: ProcessedInvoice[],
  auditEntries: AuditLogEntry[]
): void {
  const headers = [
    'Report_Generated_At',
    'Invoice_Number',
    'Vendor_Name',
    'PO_Reference',
    'GRN_Reference',
    'Billed_Amount_INR',
    'Expected_Amount_INR',
    'Overbilling_Prevented_INR',
    'Automated_Status',
    'Current_Status',
    'Human_Decision',
    'Reviewed_By',
    'Reviewed_At',
    'Reviewer_Remarks',
    'AI_Audit_Explanation',
  ];

  const nowIso = new Date().toISOString();
  const rows = invoices.map((inv) => [
    nowIso,
    inv.invoiceNumber,
    inv.vendorName,
    inv.poNumber || 'MISSING',
    inv.grnReference,
    inv.totalBilledAmount.toFixed(2),
    inv.totalExpectedAmount.toFixed(2),
    inv.overbillingPrevented.toFixed(2),
    inv.automatedStatus,
    inv.currentStatus,
    inv.humanDecision,
    inv.reviewedBy || 'Pending Review',
    inv.reviewedAt || '—',
    inv.reviewerRemarks || '—',
    inv.aiAuditExplanation,
  ]);

  // Append chronological audit event history section if present
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  if (auditEntries.length > 0) {
    csvLines.push('');
    csvLines.push('CHRONOLOGICAL DECISION AUDIT LOG');
    csvLines.push(
      ['Event_Timestamp', 'Invoice_Number', 'Vendor_Name', 'Actor', 'Action', 'Remarks']
        .map(escapeCsvCell)
        .join(',')
    );
    for (const entry of auditEntries) {
      csvLines.push(
        [
          entry.timestamp,
          entry.invoiceNumber,
          entry.vendorName,
          entry.actor,
          entry.humanDecision,
          entry.remarks,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  const blob = new Blob([csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  link.href = url;
  link.setAttribute('download', `Verification_Audit_Report_${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function extractWithGeminiApi(
  file: File,
  ledger: POLedgerRow[],
  apiKey: string
): Promise<ExtractedInvoiceInput | null> {
  const base64Data = await fileToBase64(file);
  const mimeType =
    file.type ||
    (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/png');

  const catalogContext = ledger
    .slice(0, 15)
    .map(
      (r) =>
        `PO:${r.poNumber} | Vendor:${r.vendorName} | Code:${r.itemCode} | Item:${r.itemDescription} | Price:${r.unitPrice} | GST:${r.gstPercentage}%`
    )
    .join('\n');

  const prompt = `You are an AI invoice parser for an Indian SME manufacturing company.
Extract structured invoice data from the attached document and return ONLY valid JSON matching this schema:
{
  "invoiceNumber": "string",
  "invoiceDate": "YYYY-MM-DD",
  "vendorName": "string",
  "vendorGstin": "string",
  "poNumber": "string",
  "rawOcrSnippet": "short plain text transcript of key header and line rows",
  "lineItems": [
    {
      "lineNo": 1,
      "rawDescription": "exact item description from invoice",
      "hsnCode": "string",
      "billedQty": number,
      "billedUnitPrice": number,
      "statedCgstRate": number,
      "statedSgstRate": number,
      "statedTaxAmount": number,
      "statedLineTotal": number
    }
  ]
}
Reference PO catalog for context (do NOT alter the billed quantities or prices from the invoice):
${catalogContext}`;

  const startedAt = performance.now();
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini API responded with status ${response.status}`);
  }

  const data = await response.json();
  const textPart = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textPart) return null;

  const parsed = JSON.parse(textPart);
  const ext = file.name.split('.').pop()?.toUpperCase();
  const fileType: 'PDF' | 'PNG' | 'JPG' =
    ext === 'PDF' ? 'PDF' : ext === 'PNG' ? 'PNG' : 'JPG';

  return {
    id: `inv-upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    invoiceNumber: parsed.invoiceNumber || `INV-2026-${Math.floor(500 + Math.random() * 400)}`,
    invoiceDate: parsed.invoiceDate || new Date().toISOString().slice(0, 10),
    vendorName: parsed.vendorName || 'Uploaded Supplier',
    vendorGstin: parsed.vendorGstin || '20AAACX0000A1Z5',
    poNumber: parsed.poNumber || '',
    grnReference: '',
    fileName: file.name,
    fileType,
    filePreviewUrl: URL.createObjectURL(file),
    rawOcrSnippet: parsed.rawOcrSnippet || 'Extracted via Gemini Vision Structured JSON API.',
    scenarioTag: 'Live Gemini API Extraction',
    processedAt: new Date().toISOString(),
    processingTimeMs: Math.round(performance.now() - startedAt),
    lineItems: Array.isArray(parsed.lineItems) ? parsed.lineItems : [],
  };
}

export type UploadScenarioPreset =
  | 'auto'
  | 'exact_match'
  | 'qty_overbill'
  | 'price_gst_error'
  | 'semantic_shorthand'
  | 'duplicate_alert';

export async function processUploadedInvoiceFile(
  file: File,
  ledger: POLedgerRow[],
  existingInvoices: ProcessedInvoice[],
  options?: {
    geminiApiKey?: string;
    preset?: UploadScenarioPreset;
  }
): Promise<{ extracted: ExtractedInvoiceInput; mode: 'gemini' | 'simulation' }> {
  const apiKey = options?.geminiApiKey?.trim();
  if (apiKey) {
    try {
      const liveResult = await extractWithGeminiApi(file, ledger, apiKey);
      if (liveResult && liveResult.lineItems.length > 0) {
        return { extracted: liveResult, mode: 'gemini' };
      }
    } catch {
      // Gracefully fall back to simulation engine if API call fails or key is invalid
    }
  }

  // Zero-Config Built-in OCR + AI JSON Simulation Engine
  const nameLower = file.name.toLowerCase();
  let preset: UploadScenarioPreset = options?.preset || 'auto';

  if (preset === 'auto') {
    if (nameLower.includes('dup') || nameLower.includes('0398') || nameLower.includes('0412')) {
      preset = 'duplicate_alert';
    } else if (nameLower.includes('qty') || nameLower.includes('partial') || nameLower.includes('steel') || nameLower.includes('rod')) {
      preset = 'qty_overbill';
    } else if (nameLower.includes('price') || nameLower.includes('rate') || nameLower.includes('copper') || nameLower.includes('gst')) {
      preset = 'price_gst_error';
    } else if (nameLower.includes('short') || nameLower.includes('box') || nameLower.includes('lube') || nameLower.includes('pkg')) {
      preset = 'semantic_shorthand';
    } else {
      // Rotate realistic manufacturing scenarios on generic uploaded files
      const rotation: UploadScenarioPreset[] = [
        'exact_match',
        'qty_overbill',
        'price_gst_error',
        'semantic_shorthand',
      ];
      preset = rotation[existingInvoices.length % rotation.length];
    }
  }

  const ext = file.name.split('.').pop()?.toUpperCase();
  const fileType: 'PDF' | 'PNG' | 'JPG' =
    ext === 'PDF' ? 'PDF' : ext === 'PNG' ? 'PNG' : 'JPG';
  const previewUrl = URL.createObjectURL(file);
  const randNo = 450 + Math.floor(Math.random() * 500);
  const nowIso = new Date().toISOString();

  // Pick rows dynamically from the active PO/GRN ledger so uploaded Excel edits reflect here!
  const steelRow =
    ledger.find((r) => r.poNumber === 'PO-2026-119') ||
    ledger.find((r) => r.receivedQty < r.orderedQty) ||
    ledger[0];
  const copperRow =
    ledger.find((r) => r.poNumber === 'PO-2026-109') ||
    ledger.find((r) => r.itemDescription.toLowerCase().includes('copper')) ||
    ledger[1] ||
    ledger[0];
  const lubeRow =
    ledger.find((r) => r.poNumber === 'PO-2026-113') ||
    ledger.find((r) => r.itemDescription.toLowerCase().includes('coolant')) ||
    ledger[0];
  const tapeRow =
    ledger.find((r) => r.poNumber === 'PO-2026-116') ||
    ledger.find((r) => r.itemDescription.toLowerCase().includes('tape')) ||
    ledger[0];

  if (preset === 'duplicate_alert') {
    const targetInv = existingInvoices[0];
    return {
      mode: 'simulation',
      extracted: {
        id: `inv-sim-${Date.now()}`,
        invoiceNumber: targetInv?.invoiceNumber || 'INV-2026-0412',
        invoiceDate: nowIso.slice(0, 10),
        vendorName: targetInv?.vendorName || 'Adityapur Fasteners & Alloys',
        vendorGstin: targetInv?.vendorGstin || '20AABCA4812F1Z9',
        poNumber: targetInv?.poNumber || 'PO-2026-101',
        grnReference: targetInv?.grnReference || 'GRN-101',
        fileName: file.name,
        fileType,
        filePreviewUrl: previewUrl,
        scenarioTag: 'Simulated Upload: Duplicate Invoice Check',
        processedAt: nowIso,
        processingTimeMs: 3180,
        rawOcrSnippet: `OCR TRANSCRIPT (${file.name})\nVendor: ${targetInv?.vendorName || 'Adityapur Fasteners & Alloys'}\nInvoice No: ${targetInv?.invoiceNumber || 'INV-2026-0412'} | PO: ${targetInv?.poNumber || 'PO-2026-101'}\nTotal Billed: INR ${targetInv?.totalBilledAmount.toFixed(2) || '61360.00'}`,
        lineItems: (targetInv?.reconciledLines || []).map((l) => ({
          lineNo: l.lineNo,
          rawDescription: l.rawDescription,
          hsnCode: l.hsnCode,
          billedQty: l.billedQty,
          billedUnitPrice: l.billedUnitPrice,
          statedCgstRate: l.expectedGstRate / 2,
          statedSgstRate: l.expectedGstRate / 2,
          statedTaxAmount: l.statedTaxAmount,
          statedLineTotal: l.statedLineTotal,
          forcedMatchConfidence: l.matchConfidence,
        })),
      },
    };
  }

  if (preset === 'qty_overbill' && steelRow) {
    const billedQty = steelRow.orderedQty;
    const subtotal = billedQty * steelRow.unitPrice;
    const tax = Number(((subtotal * steelRow.gstPercentage) / 100).toFixed(2));
    const total = Number((subtotal + tax).toFixed(2));
    return {
      mode: 'simulation',
      extracted: {
        id: `inv-sim-${Date.now()}`,
        invoiceNumber: `INV-2026-0${randNo}`,
        invoiceDate: nowIso.slice(0, 10),
        vendorName: steelRow.vendorName,
        vendorGstin: steelRow.gstin,
        poNumber: steelRow.poNumber,
        grnReference: steelRow.grnNumber,
        fileName: file.name,
        fileType,
        filePreviewUrl: previewUrl,
        scenarioTag: 'Simulated Upload: Partial Delivery Overbilling',
        processedAt: nowIso,
        processingTimeMs: 5420,
        rawOcrSnippet: `OCR TRANSCRIPT (${file.name})\nSupplier: ${steelRow.vendorName} | GSTIN: ${steelRow.gstin}\nInvoice #INV-2026-0${randNo} | Ref PO: ${steelRow.poNumber}\nLine 1: ${steelRow.itemDescription} | Billed Qty: ${billedQty} ${steelRow.unit} @ INR ${steelRow.unitPrice.toFixed(2)} | GST ${steelRow.gstPercentage}%: INR ${tax.toFixed(2)} | Total: INR ${total.toFixed(2)}`,
        lineItems: [
          {
            lineNo: 1,
            rawDescription: steelRow.itemDescription,
            hsnCode: '7214',
            billedQty,
            billedUnitPrice: steelRow.unitPrice,
            statedCgstRate: steelRow.gstPercentage / 2,
            statedSgstRate: steelRow.gstPercentage / 2,
            statedTaxAmount: tax,
            statedLineTotal: total,
            forcedMatchConfidence: 97,
          },
        ],
      },
    };
  }

  if (preset === 'price_gst_error' && copperRow) {
    const hikedRate = Number((copperRow.unitPrice + 18).toFixed(2));
    const subtotal = copperRow.receivedQty * hikedRate;
    const inflatedTax = Number(((subtotal * copperRow.gstPercentage) / 100 + 350).toFixed(2));
    const total = Number((subtotal + inflatedTax).toFixed(2));
    return {
      mode: 'simulation',
      extracted: {
        id: `inv-sim-${Date.now()}`,
        invoiceNumber: `INV-2026-0${randNo}`,
        invoiceDate: nowIso.slice(0, 10),
        vendorName: copperRow.vendorName,
        vendorGstin: copperRow.gstin,
        poNumber: copperRow.poNumber,
        grnReference: copperRow.grnNumber,
        fileName: file.name,
        fileType,
        filePreviewUrl: previewUrl,
        scenarioTag: 'Simulated Upload: Price Hike & GST Arithmetic Error',
        processedAt: nowIso,
        processingTimeMs: 4980,
        rawOcrSnippet: `OCR TRANSCRIPT (${file.name})\nSupplier: ${copperRow.vendorName} | GSTIN: ${copperRow.gstin}\nInvoice #INV-2026-0${randNo} | Ref PO: ${copperRow.poNumber}\nLine 1: ${copperRow.itemDescription} | Qty: ${copperRow.receivedQty} ${copperRow.unit} @ INR ${hikedRate.toFixed(2)} | Charged GST: INR ${inflatedTax.toFixed(2)} | Total: INR ${total.toFixed(2)}`,
        lineItems: [
          {
            lineNo: 1,
            rawDescription: copperRow.itemDescription,
            hsnCode: '8544',
            billedQty: copperRow.receivedQty,
            billedUnitPrice: hikedRate,
            statedCgstRate: copperRow.gstPercentage / 2,
            statedSgstRate: copperRow.gstPercentage / 2,
            statedTaxAmount: inflatedTax,
            statedLineTotal: total,
            forcedMatchConfidence: 96,
          },
        ],
      },
    };
  }

  if (preset === 'semantic_shorthand' && tapeRow) {
    const subtotal = tapeRow.receivedQty * tapeRow.unitPrice;
    const tax = Number(((subtotal * tapeRow.gstPercentage) / 100).toFixed(2));
    const total = Number((subtotal + tax).toFixed(2));
    return {
      mode: 'simulation',
      extracted: {
        id: `inv-sim-${Date.now()}`,
        invoiceNumber: `INV-2026-0${randNo}`,
        invoiceDate: nowIso.slice(0, 10),
        vendorName: tapeRow.vendorName,
        vendorGstin: tapeRow.gstin,
        poNumber: tapeRow.poNumber,
        grnReference: tapeRow.grnNumber,
        fileName: file.name,
        fileType,
        filePreviewUrl: previewUrl,
        scenarioTag: 'Simulated Upload: Low-Confidence Shorthand (<85%)',
        processedAt: nowIso,
        processingTimeMs: 6150,
        rawOcrSnippet: `OCR TRANSCRIPT (${file.name})\nSupplier: ${tapeRow.vendorName} | GSTIN: ${tapeRow.gstin}\nInvoice #INV-2026-0${randNo} | Ref PO: ${tapeRow.poNumber}\nLine 1: Pkg Adh Roll 48 | Qty: ${tapeRow.receivedQty} ${tapeRow.unit} @ INR ${tapeRow.unitPrice.toFixed(2)} | GST: INR ${tax.toFixed(2)} | Total: INR ${total.toFixed(2)}`,
        lineItems: [
          {
            lineNo: 1,
            rawDescription: 'Pkg Adh Roll 48',
            hsnCode: '3919',
            billedQty: tapeRow.receivedQty,
            billedUnitPrice: tapeRow.unitPrice,
            statedCgstRate: tapeRow.gstPercentage / 2,
            statedSgstRate: tapeRow.gstPercentage / 2,
            statedTaxAmount: tax,
            statedLineTotal: total,
            forcedMatchConfidence: 76,
            forcedSemanticNote: `Abbreviated vendor text "Pkg Adh Roll 48" matched to "${tapeRow.itemDescription}" at 76% confidence (<85% threshold).`,
          },
        ],
      },
    };
  }

  // Default: Exact Match against Coolant / Lubricant or first valid row
  const cleanRow = lubeRow || ledger[0];
  const subtotal = cleanRow.receivedQty * cleanRow.unitPrice;
  const tax = Number(((subtotal * cleanRow.gstPercentage) / 100).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));
  return {
    mode: 'simulation',
    extracted: {
      id: `inv-sim-${Date.now()}`,
      invoiceNumber: `INV-2026-0${randNo}`,
      invoiceDate: nowIso.slice(0, 10),
      vendorName: cleanRow.vendorName,
      vendorGstin: cleanRow.gstin,
      poNumber: cleanRow.poNumber,
      grnReference: cleanRow.grnNumber,
      fileName: file.name,
      fileType,
      filePreviewUrl: previewUrl,
      scenarioTag: 'Simulated Upload: Clean 3-Way Match',
      processedAt: nowIso,
      processingTimeMs: 4250,
      rawOcrSnippet: `OCR TRANSCRIPT (${file.name})\nSupplier: ${cleanRow.vendorName} | GSTIN: ${cleanRow.gstin}\nInvoice #INV-2026-0${randNo} | Ref PO: ${cleanRow.poNumber}\nLine 1: ${cleanRow.itemDescription} | Qty: ${cleanRow.receivedQty} ${cleanRow.unit} @ INR ${cleanRow.unitPrice.toFixed(2)} | GST ${cleanRow.gstPercentage}%: INR ${tax.toFixed(2)} | Total: INR ${total.toFixed(2)}`,
      lineItems: [
        {
          lineNo: 1,
          rawDescription: cleanRow.itemDescription,
          hsnCode: '2710',
          billedQty: cleanRow.receivedQty,
          billedUnitPrice: cleanRow.unitPrice,
          statedCgstRate: cleanRow.gstPercentage / 2,
          statedSgstRate: cleanRow.gstPercentage / 2,
          statedTaxAmount: tax,
          statedLineTotal: total,
          forcedMatchConfidence: 99,
          forcedSemanticNote: `Exact catalog match against ${cleanRow.poNumber}.`,
        },
      ],
    },
  };
}
