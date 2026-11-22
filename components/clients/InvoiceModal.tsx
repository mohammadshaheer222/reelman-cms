'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Printer,
  Edit2,
  Check,
  Share2,
  Plus,
  Trash2,
  Building2,
  Sparkles,
} from 'lucide-react';
import { Client, PaymentInstallment } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { openWhatsApp } from '@/lib/whatsapp';
import { formatDate } from '@/lib/utils';
import { toast } from 'sonner';

interface InvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: Client;
  installment?: PaymentInstallment | null;
}

interface InvoiceItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
}

export function InvoiceModal({
  open,
  onOpenChange,
  client,
  installment,
}: InvoiceModalProps) {
  const [docType, setDocType] = useState<'INVOICE' | 'QUOTATION'>('INVOICE');
  const [isEditing, setIsEditing] = useState(false);

  // Editable Company / Studio Information
  const [companyName, setCompanyName] = useState('REELMAN WEDDINGS & CINEMA');
  const [companyAddress, setCompanyAddress] = useState(
    '67/3371, Panampilly Nagar, Kochi, Kerala - 682036'
  );
  const [companyGstin, setCompanyGstin] = useState(
    '32FQUPM4495N1ZS | State: Kerala, Code: 32'
  );

  // Document Metadata
  const [invoiceNo, setInvoiceNo] = useState(() => {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    return `${randomSuffix}`;
  });

  const [invoiceDate, setInvoiceDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  // Client & Event Details
  const [clientName, setClientName] = useState(() => client?.name || 'Client');
  const [clientPhone, setClientPhone] = useState(() => client?.phone || '');
  const [eventDate, setEventDate] = useState(() => client?.date || '');
  const [venue, setVenue] = useState(
    () => client?.location || client?.district || 'Grand Palace Convention Centre'
  );

  // Deliverables / Menu Scope Section
  const [scopeSectionTitle, setScopeSectionTitle] = useState('SERVICES & PACKAGE DELIVERABLES');
  const [col1Header, setCol1Header] = useState('Creative Shoot Coverage');
  const [col2Header, setCol2Header] = useState('Handcrafted Deliverables');
  const [col1Items, setCol1Items] = useState([
    { title: 'Candid & Traditional Photography', desc: 'Dual Sony FX3/A7IV Full-Frame Coverage with Prime Lenses' },
    { title: 'Cinematic Wedding Film & Teaser', desc: '4K 60fps Color Graded Highlight Film + 60s Instagram Reel' },
    { title: 'Drone & Audio Mastering', desc: 'DJI 4K Aerial Perspectives + Wireless Lav Audio Mastering' },
  ]);
  const [col2Items, setCol2Items] = useState([
    { title: 'Flush-Mount Leather Album', desc: 'Handcrafted 250 GSM Silk Sheet Photobook (50-60 Pages)' },
    { title: 'Curated Online Proofing Gallery', desc: 'High-Res Cloud Gallery link for couple to shortlist favorites' },
    { title: 'Full Archive & Raw Backup', desc: 'Dual-SD redundant RAID backup + USB High-Speed Drive Handover' },
  ]);

  // Commercial Line Items
  const [items, setItems] = useState<InvoiceItem[]>(() => [
    {
      id: '1',
      description: client?.packageDetails || 'Signature Wedding Photography & 4K Cinema Coverage',
      qty: 1,
      rate: client?.workPrice || 150000,
    },
  ]);

  // Installment Details
  const [installmentName, setInstallmentName] = useState(
    () => installment?.name || 'Advance Booking Payment'
  );
  const [paidAmount, setPaidAmount] = useState<number>(
    () => installment?.paidAmount || installment?.amount || client?.advancePaid || 50000
  );
  const [paymentMode, setPaymentMode] = useState<string>(
    () => (installment?.paymentMethod || 'Bank Transfer / UPI').toUpperCase()
  );

  // Bank Details
  const [accountHolder, setAccountHolder] = useState('REELMAN PRODUCTIONS LLP');
  const [bankName, setBankName] = useState('Indian Overseas Bank');
  const [accountNumber, setAccountNumber] = useState('49602000001596');
  const [branchAndIfsc, setBranchAndIfsc] = useState('Kuravankonam & IOBA0000496');

  const invoiceRef = useRef<HTMLDivElement>(null);

  // Synchronize with passed client or installment
  useEffect(() => {
    if (client) {
      setClientName(client.name || 'Client');
      setClientPhone(client.phone || '');
      setEventDate(client.date || '');
      setVenue(client.location || client.district || 'Grand Palace Convention Centre');
      setItems([
        {
          id: '1',
          description: client.packageDetails || 'Signature Wedding Photography & 4K Cinema Coverage',
          qty: 1,
          rate: client.workPrice || 150000,
        },
      ]);
    }
    if (installment) {
      setInstallmentName(installment.name);
      setPaidAmount(installment.paidAmount || installment.amount || 0);
      setPaymentMode((installment.paymentMethod || 'Bank Transfer / UPI').toUpperCase());
    } else if (client) {
      setInstallmentName('Advance Booking Payment');
      setPaidAmount(client.advancePaid || 0);
    }
  }, [client, installment]);

  // Calculations
  const grandTotal = items.reduce((sum, item) => sum + (item.qty * item.rate), 0);
  const balanceDue = Math.max(0, grandTotal - paidAmount);

  // Quick Reset to Studio Default
  const resetToStudioDefault = () => {
    setCompanyName('REELMAN WEDDINGS & CINEMA');
    setCompanyAddress('67/3371, Panampilly Nagar, Kochi, Kerala - 682036');
    setCompanyGstin('32FQUPM4495N1ZS | State: Kerala, Code: 32');
    setAccountHolder('REELMAN PRODUCTIONS LLP');
    setBankName('Indian Overseas Bank');
    setAccountNumber('49602000001596');
    setBranchAndIfsc('Kuravankonam & IOBA0000496');
    setScopeSectionTitle('SERVICES & PACKAGE DELIVERABLES');
    setCol1Header('Creative Shoot Coverage');
    setCol2Header('Handcrafted Deliverables');
    setCol1Items([
      { title: 'Candid & Traditional Photography', desc: 'Dual Sony FX3/A7IV Full-Frame Coverage with Prime Lenses' },
      { title: 'Cinematic Wedding Film & Teaser', desc: '4K 60fps Color Graded Highlight Film + 60s Instagram Reel' },
      { title: 'Drone & Audio Mastering', desc: 'DJI 4K Aerial Perspectives + Wireless Lav Audio Mastering' },
    ]);
    setCol2Items([
      { title: 'Flush-Mount Leather Album', desc: 'Handcrafted 250 GSM Silk Sheet Photobook (50-60 Pages)' },
      { title: 'Curated Online Proofing Gallery', desc: 'High-Res Cloud Gallery link for couple to shortlist favorites' },
      { title: 'Full Archive & Raw Backup', desc: 'Dual-SD redundant RAID backup + USB High-Speed Drive Handover' },
    ]);
    toast.success('Reset to Studio default details');
  };

  // Add & Remove Commercial items
  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        description: 'Additional Service / Product',
        qty: 1,
        rate: 5000,
      },
    ]);
  };

  const removeItem = (id: string) => {
    if (items.length <= 1) {
      toast.error('Invoice must contain at least one line item');
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const updateItem = (id: string, field: keyof InvoiceItem, value: any) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  // ROBUST PRINT / PDF ENGINE USING HIDDEN IFRAME
  // Bypasses Radix UI fixed/overflow-hidden containment, ensuring 0% blank pages!
  const handlePrint = () => {
    const invoiceEl = invoiceRef.current;
    if (!invoiceEl) {
      toast.error('Invoice element not ready');
      return;
    }

    const toastId = toast.loading('Preparing print-ready invoice...');

    // Create an isolated hidden iframe
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('title', 'Invoice Print Preview');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      toast.dismiss(toastId);
      toast.error('Unable to create print document');
      document.body.removeChild(iframe);
      return;
    }

    // Clone element and strip no-print interactive elements
    const clonedInvoice = invoiceEl.cloneNode(true) as HTMLElement;
    clonedInvoice.querySelectorAll('.no-print').forEach((node) => node.remove());
    clonedInvoice.style.padding = '0';
    clonedInvoice.style.margin = '0';
    clonedInvoice.style.border = 'none';
    clonedInvoice.style.boxShadow = 'none';
    clonedInvoice.style.maxWidth = '100%';
    clonedInvoice.style.width = '100%';

    const titleStr = `${docType}_${invoiceNo}_${clientName.replace(/\s+/g, '_')}`;

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <title>${titleStr}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 6mm 8mm;
            }
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              color: #0f172a !important;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              font-size: 10.5px;
              line-height: 1.3;
              height: auto !important;
              max-height: 297mm !important;
              overflow: hidden !important;
            }
            .invoice-wrapper {
              width: 100%;
              max-width: 100%;
              margin: 0 auto;
              padding: 0 !important;
              background: #ffffff;
              page-break-inside: avoid !important;
              break-inside: avoid !important;
              page-break-after: avoid !important;
              break-after: avoid !important;
              max-height: 280mm !important;
              overflow: hidden !important;
            }
            .flex { display: flex; }
            .items-center { align-items: center; }
            .items-start { align-items: flex-start; }
            .justify-between { justify-content: space-between; }
            .justify-center { justify-content: center; }
            .grid { display: grid; }
            .grid-cols-2 { grid-template-columns: 1fr 1fr; }
            .grid-cols-3 { grid-template-columns: repeat(3, 1fr); }
            .grid-cols-12 { grid-template-columns: repeat(12, 1fr); }
            .col-span-2 { grid-column: span 2 / span 2; }
            .col-span-4 { grid-column: span 4 / span 4; }
            .col-span-6 { grid-column: span 6 / span 6; }
            .col-span-8 { grid-column: span 8 / span 8; }
            .gap-1 { gap: 3px; }
            .gap-2 { gap: 6px; }
            .gap-3 { gap: 8px; }
            .gap-6 { gap: 16px; }
            .space-y-0\\.5 > * + * { margin-top: 1.5px; }
            .space-y-1 > * + * { margin-top: 2px; }
            .space-y-2 > * + * { margin-top: 4px; }
            .space-y-6 > * + * { margin-top: 10px !important; }
            .p-8, .p-10 { padding: 0 !important; }

            .border { border: 1px solid #cbd5e1; }
            .border-b { border-bottom: 1px solid #cbd5e1; }
            .border-t { border-top: 1px solid #cbd5e1; }
            .divide-x > * + * { border-left: 1px solid #cbd5e1; }
            .divide-y > * + * { border-top: 1px solid #cbd5e1; }
            .border-gray-200 { border-color: #e2e8f0; }
            .border-gray-300 { border-color: #cbd5e1; }
            .divide-gray-200 > * + * { border-color: #e2e8f0; }
            .divide-gray-300 > * + * { border-color: #cbd5e1; }

            .bg-\\[\\#111827\\] { background-color: #111827 !important; color: #ffffff !important; }
            .bg-gray-50 { background-color: #f8fafc !important; }
            .bg-gray-50\\/50 { background-color: #f8fafc !important; }
            .bg-gray-100 { background-color: #f1f5f9 !important; }
            .bg-emerald-100 { background-color: #d1fae5 !important; }

            .text-white { color: #ffffff !important; }
            .text-gray-900 { color: #0f172a !important; }
            .text-gray-700 { color: #334155 !important; }
            .text-gray-600 { color: #475569 !important; }
            .text-gray-500 { color: #64748b !important; }
            .text-gray-400 { color: #94a3b8 !important; }
            .text-gray-300 { color: #cbd5e1 !important; }
            .text-emerald-700 { color: #047857 !important; }
            .text-emerald-800 { color: #065f46 !important; }
            .text-amber-800 { color: #92400e !important; }
            .text-amber-900 { color: #78350f !important; }

            .font-medium { font-weight: 500; }
            .font-semibold { font-weight: 600; }
            .font-bold { font-weight: 700; }
            .font-extrabold { font-weight: 800; }
            .font-black { font-weight: 900; }
            .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }

            .text-\\[7px\\] { font-size: 7px; line-height: 9px; }
            .text-\\[9px\\] { font-size: 8.5px; line-height: 10px; }
            .text-\\[10px\\] { font-size: 9.5px; line-height: 12px; }
            .text-\\[11px\\] { font-size: 10.5px; line-height: 13px; }
            .text-xs { font-size: 10.5px; line-height: 14px; }
            .text-sm { font-size: 11.5px; line-height: 15px; }
            .text-xl { font-size: 17px; line-height: 20px; }
            .text-2xl { font-size: 19px; line-height: 22px; }

            .uppercase { text-transform: uppercase; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .tracking-tight { letter-spacing: -0.02em; }
            .tracking-wider { letter-spacing: 0.05em; }
            .tracking-widest { letter-spacing: 0.1em; }

            .p-2 { padding: 5px 8px; }
            .p-2\\.5 { padding: 6px 10px; }
            .p-3 { padding: 7px 10px; }
            .p-3\\.5 { padding: 8px 10px; }
            .py-1 { padding-top: 3px; padding-bottom: 3px; }
            .py-1\\.5 { padding-top: 4px; padding-bottom: 4px; }
            .py-2 { padding-top: 5px; padding-bottom: 5px; }
            .py-2\\.5 { padding-top: 6px; padding-bottom: 6px; }
            .px-2 { padding-left: 6px; padding-right: 6px; }
            .px-3 { padding-left: 10px; padding-right: 10px; }
            .pb-1\\.5 { padding-bottom: 4px; }
            .pb-2 { padding-bottom: 6px; }
            .pt-1 { padding-top: 2px; }
            .pt-6 { padding-top: 14px !important; }
            .rounded-xs { border-radius: 2px; }
            .shrink-0 { flex-shrink: 0; }
            .shadow-xs, .shadow-md, .shadow-xl { box-shadow: none !important; }
          </style>
        </head>
        <body>
          <div class="invoice-wrapper">
            ${clonedInvoice.innerHTML}
          </div>
        </body>
      </html>
    `);
    doc.close();

    toast.dismiss(toastId);

    // Short timeout to guarantee styles apply before print execution
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (err) {
        console.error('Print failed:', err);
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1200);
      }
    }, 400);
  };

  // WhatsApp Share Handler
  const handleShareWhatsApp = () => {
    if (!clientPhone) {
      toast.error('Client phone number is missing');
      return;
    }
    const msg = `*${companyName}*\n${docType} No: ${invoiceNo}\nDate: ${invoiceDate}\n\n*Bill To:* ${clientName}\nEvent Date: ${eventDate}\nVenue: ${venue}\n\n*Total Amount:* ₹${grandTotal.toLocaleString('en-IN')}\n*Amount Paid (${installmentName}):* ₹${paidAmount.toLocaleString('en-IN')}\n*Remaining Balance:* ₹${balanceDue.toLocaleString('en-IN')}\n\n*Bank Details for Transfer:*\nBank: ${bankName}\nA/C No: ${accountNumber}\nIFSC: ${branchAndIfsc}\nA/C Name: ${accountHolder}\n\nThank you for choosing ${companyName}! 📸`;
    openWhatsApp(clientPhone, clientName, msg);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!w-[calc(100%-1rem)] sm:!w-full !max-w-4xl !max-h-[94dvh] !p-0 !flex !flex-col !overflow-hidden rounded-2xl shadow-2xl border border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#111317]">
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-gray-100 dark:border-neutral-800 bg-gray-50/70 dark:bg-[#14171d] shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#111827] dark:text-white">
              Invoice & Quotation
            </span>
            <div className="flex items-center bg-gray-200/80 dark:bg-neutral-800 p-0.5 rounded-lg text-xs font-bold">
              <button
                type="button"
                onClick={() => setDocType('INVOICE')}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  docType === 'INVOICE'
                    ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827] shadow-xs'
                    : 'text-gray-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                }`}
              >
                Tax Invoice
              </button>
              <button
                type="button"
                onClick={() => setDocType('QUOTATION')}
                className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                  docType === 'QUOTATION'
                    ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827] shadow-xs'
                    : 'text-gray-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                }`}
              >
                Quotation
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(!isEditing)}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-xl border-gray-300 dark:border-neutral-700 cursor-pointer"
            >
              {isEditing ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Done Editing</span>
                </>
              ) : (
                <>
                  <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                  <span>Edit Name & Details</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleShareWhatsApp}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-xl border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>WhatsApp</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handlePrint}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-xl bg-[#111827] hover:bg-[#1f2937] text-white shadow-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Download PDF</span>
            </Button>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Edit Form Drawer if isEditing = true */}
        {isEditing && (
          <div className="p-4 sm:p-5 bg-gray-50 dark:bg-neutral-900/90 border-b border-gray-200 dark:border-neutral-800 space-y-4 max-h-72 overflow-y-auto modal-scroll">
            {/* Quick Reset Option */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-200 dark:border-neutral-800">
              <span className="text-xs font-bold text-gray-700 dark:text-neutral-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#111827] dark:text-white" />
                Studio Document Configuration
              </span>
              <button
                type="button"
                onClick={resetToStudioDefault}
                className="px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-lg hover:border-gray-400 text-gray-700 dark:text-neutral-300 cursor-pointer"
              >
                Reset to Reelman Defaults
              </button>
            </div>

            {/* Section 1: Company / Studio Information */}
            <div className="space-y-2">
              <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 dark:text-neutral-300 flex items-center gap-1.5">
                <Building2 className="w-3 h-3 text-[#111827] dark:text-white" />
                1. Company / Studio Details (Update Name Here)
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Company / Studio Name</label>
                  <Input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. REELMAN WEDDINGS or ZAMMIL RAHUMANIA"
                    className="h-8 text-xs mt-0.5 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Address / Location</label>
                  <Input
                    value={companyAddress}
                    onChange={(e) => setCompanyAddress(e.target.value)}
                    placeholder="Address, City, State"
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">GSTIN / Registration</label>
                  <Input
                    value={companyGstin}
                    onChange={(e) => setCompanyGstin(e.target.value)}
                    placeholder="GSTIN/UIN number"
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Client & Event Information */}
            <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-neutral-800">
              <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 dark:text-neutral-300">
                2. Client & Event Details
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Client / Bill To Name</label>
                  <Input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="h-8 text-xs mt-0.5 font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Phone</label>
                  <Input
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Document No</label>
                  <Input
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Document Date</label>
                  <Input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Event Date</label>
                  <Input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10px] font-semibold text-gray-500">Venue / Location</label>
                  <Input
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Commercial Line Items */}
            <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 dark:text-neutral-300">
                  3. Commercial Line Items
                </h5>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItem}
                  className="h-6 text-[10px] px-2 gap-1 rounded-md"
                >
                  <Plus className="w-3 h-3" />
                  Add Item
                </Button>
              </div>
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                    <div className="col-span-6">
                      <Input
                        value={item.description}
                        onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                        placeholder="Description / Service Name"
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        type="number"
                        value={item.qty}
                        onChange={(e) => updateItem(item.id, 'qty', parseFloat(e.target.value) || 0)}
                        placeholder="Qty"
                        className="h-7 text-xs text-center"
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        value={item.rate}
                        onChange={(e) => updateItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                        placeholder="Rate (₹)"
                        className="h-7 text-xs text-right font-mono"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 4: Installment & Bank Details */}
            <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-neutral-800">
              <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 dark:text-neutral-300">
                4. Payment Breakdown & Bank Details
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Installment Name</label>
                  <Input
                    value={installmentName}
                    onChange={(e) => setInstallmentName(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Amount Paid (₹)</label>
                  <Input
                    type="number"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                    className="h-8 text-xs mt-0.5 font-bold text-emerald-600"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Payment Mode</label>
                  <Input
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Account Holder</label>
                  <Input
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    className="h-8 text-xs mt-0.5 font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Bank Name</label>
                  <Input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Account Number</label>
                  <Input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="h-8 text-xs mt-0.5 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-semibold text-gray-500">Branch & IFSC</label>
                  <Input
                    value={branchAndIfsc}
                    onChange={(e) => setBranchAndIfsc(e.target.value)}
                    className="h-8 text-xs mt-0.5 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Printable Canvas Container matching attached quotation layout */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100/60 dark:bg-neutral-950 flex justify-center modal-scroll">
          <div
            ref={invoiceRef}
            className="w-full max-w-[760px] bg-white text-gray-900 shadow-xl border border-gray-200/80 p-8 sm:p-10 space-y-6 font-sans text-xs"
            style={{ color: '#0f172a' }}
          >
            {/* Header: Company Details (Clean, no logo) */}
            <div className="flex items-start justify-between gap-6 pb-1">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight uppercase">
                    {companyName}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="no-print opacity-40 hover:opacity-100 transition-opacity p-1 text-gray-500"
                    title="Click to edit company name"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-gray-600 font-medium leading-relaxed max-w-md">
                  {companyAddress}
                </p>
                <p className="text-[11px] font-semibold text-gray-500 pt-0.5">
                  GSTIN/UIN: {companyGstin}
                </p>
              </div>
            </div>

            {/* Document Title Banner */}
            <div className="bg-[#111827] text-white py-1.5 px-3 text-center rounded-xs shadow-xs">
              <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-widest">
                {docType === 'INVOICE' ? 'TAX INVOICE / PAYMENT RECEIPT' : 'QUOTATION'}
              </h2>
            </div>

            {/* 4-Box Metadata Table */}
            <div className="border border-gray-300 text-xs">
              <div className="grid grid-cols-2 divide-x divide-gray-300 border-b border-gray-300">
                <div className="p-2">
                  <span className="font-bold text-gray-600">
                    {docType === 'INVOICE' ? 'Invoice No:' : 'Quotation No:'}
                  </span>{' '}
                  <span className="font-semibold text-gray-900">{invoiceNo}</span>
                </div>
                <div className="p-2">
                  <span className="font-bold text-gray-600">
                    {docType === 'INVOICE' ? 'Invoice Date:' : 'Quotation Date:'}
                  </span>{' '}
                  <span className="font-semibold text-gray-900">{invoiceDate}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 divide-x divide-gray-300">
                <div className="p-2">
                  <span className="font-bold text-gray-600">Event Date:</span>{' '}
                  <span className="font-semibold text-gray-900">
                    {eventDate ? formatDate(eventDate) : 'TBD'}
                  </span>
                </div>
                <div className="p-2">
                  <span className="font-bold text-gray-600">Venue:</span>{' '}
                  <span className="font-semibold text-gray-900">{venue}</span>
                </div>
              </div>
            </div>

            {/* BILL TO Banner */}
            <div className="space-y-1">
              <div className="bg-[#111827] text-white py-1 px-3 rounded-xs font-bold text-[11px] uppercase tracking-wider flex items-center justify-between">
                <span>BILL TO</span>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="no-print opacity-60 hover:opacity-100 text-[10px] font-normal"
                >
                  Edit Name
                </button>
              </div>
              <div className="p-2.5 border border-gray-300 rounded-xs space-y-0.5">
                <p className="font-extrabold text-sm text-gray-900">{clientName}</p>
                {clientPhone && (
                  <p className="text-gray-600 text-xs font-medium">Contact: {clientPhone}</p>
                )}
                <p className="text-gray-500 text-[11px]">Location / Destination: {venue}</p>
              </div>
            </div>

            {/* SERVICES / MENU SCOPE TABLE */}
            <div className="space-y-1">
              <div className="bg-[#111827] text-white py-1 px-3 rounded-xs font-bold text-[11px] uppercase tracking-wider text-center">
                {scopeSectionTitle}
              </div>
              <div className="border border-gray-300 text-xs">
                <div className="grid grid-cols-2 divide-x divide-gray-300 font-bold bg-gray-50 border-b border-gray-300 text-center py-1.5 uppercase text-[10px] tracking-wider text-gray-700">
                  <div>{col1Header}</div>
                  <div>{col2Header}</div>
                </div>

                <div className="grid grid-cols-2 divide-x divide-gray-300 divide-y-0">
                  <div className="p-3 space-y-2">
                    {col1Items.map((item, idx) => (
                      <div key={idx}>
                        <p className="font-bold text-gray-900 text-[11px]">{item.title}</p>
                        <p className="text-gray-500 text-[10px]">{item.desc}</p>
                      </div>
                    ))}
                  </div>

                  <div className="p-3 space-y-2">
                    {col2Items.map((item, idx) => (
                      <div key={idx}>
                        <p className="font-bold text-gray-900 text-[11px]">{item.title}</p>
                        <p className="text-gray-500 text-[10px]">{item.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Commercial Pricing Table */}
            <div className="border border-gray-300 text-xs">
              <div className="grid grid-cols-12 bg-gray-100 font-bold border-b border-gray-300 py-2 px-3 text-gray-700 uppercase text-[10px] tracking-wider">
                <div className="col-span-6">Description</div>
                <div className="col-span-2 text-center">Pax / Qty</div>
                <div className="col-span-2 text-right">Rate (Rs.)</div>
                <div className="col-span-2 text-right">Amount (Rs.)</div>
              </div>

              <div className="divide-y divide-gray-200">
                {items.map((item) => (
                  <div key={item.id} className="grid grid-cols-12 py-2.5 px-3">
                    <div className="col-span-6 font-semibold text-gray-900">
                      {item.description}
                    </div>
                    <div className="col-span-2 text-center font-mono">{item.qty}</div>
                    <div className="col-span-2 text-right font-mono">
                      {item.rate.toLocaleString('en-IN')}.00
                    </div>
                    <div className="col-span-2 text-right font-mono font-bold">
                      {(item.qty * item.rate).toLocaleString('en-IN')}.00
                    </div>
                  </div>
                ))}

                <div className="grid grid-cols-12 py-2 px-3 bg-gray-50/50">
                  <div className="col-span-8 text-right font-bold text-gray-700">SUBTOTAL</div>
                  <div className="col-span-4 text-right font-mono font-bold">
                    ₹{grandTotal.toLocaleString('en-IN')}.00
                  </div>
                </div>

                <div className="grid grid-cols-12 py-1.5 px-3">
                  <div className="col-span-8 text-right font-medium text-gray-500">CGST (0%)</div>
                  <div className="col-span-4 text-right font-mono text-gray-500">0.00</div>
                </div>

                <div className="grid grid-cols-12 py-1.5 px-3">
                  <div className="col-span-8 text-right font-medium text-gray-500">SGST (0%)</div>
                  <div className="col-span-4 text-right font-mono text-gray-500">0.00</div>
                </div>

                <div className="grid grid-cols-12 py-2 px-3 bg-gray-100 font-bold border-t border-gray-300 text-sm">
                  <div className="col-span-8 text-right font-black uppercase text-gray-900">
                    GRAND TOTAL
                  </div>
                  <div className="col-span-4 text-right font-mono font-black text-gray-900">
                    ₹{grandTotal.toLocaleString('en-IN')}.00
                  </div>
                </div>
              </div>
            </div>

            {/* Installment Payment Summary Box */}
            <div className="p-3.5 rounded-xs border border-gray-300 bg-gray-50 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold border-b border-gray-200 pb-1.5">
                <span className="uppercase text-gray-700">
                  Payment Breakdown: {installmentName}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                  Mode: {paymentMode}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-gray-500 uppercase font-semibold">Total Package</span>
                  <p className="font-mono font-bold text-gray-900">
                    ₹{grandTotal.toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-700 uppercase font-bold">Amount Paid Received</span>
                  <p className="font-mono font-extrabold text-emerald-800">
                    ₹{paidAmount.toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-amber-800 uppercase font-bold">Balance Remaining</span>
                  <p className="font-mono font-extrabold text-amber-900">
                    ₹{balanceDue.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>

            {/* COMPANY'S BANK DETAILS TABLE */}
            <div className="space-y-1">
              <div className="bg-[#111827] text-white py-1 px-3 rounded-xs font-bold text-[11px] uppercase tracking-wider flex items-center justify-between">
                <span>COMPANY&apos;S BANK DETAILS</span>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="no-print opacity-60 hover:opacity-100 text-[10px] font-normal"
                >
                  Edit Bank Info
                </button>
              </div>
              <div className="border border-gray-300 text-xs divide-y divide-gray-200">
                <div className="grid grid-cols-12 py-1.5 px-3">
                  <div className="col-span-4 font-bold text-gray-600">Account Holder:</div>
                  <div className="col-span-8 font-semibold text-gray-900 uppercase">
                    {accountHolder}
                  </div>
                </div>
                <div className="grid grid-cols-12 py-1.5 px-3">
                  <div className="col-span-4 font-bold text-gray-600">Bank Name:</div>
                  <div className="col-span-8 font-semibold text-gray-900">{bankName}</div>
                </div>
                <div className="grid grid-cols-12 py-1.5 px-3">
                  <div className="col-span-4 font-bold text-gray-600">Account Number:</div>
                  <div className="col-span-8 font-mono font-bold text-gray-900">
                    {accountNumber}
                  </div>
                </div>
                <div className="grid grid-cols-12 py-1.5 px-3">
                  <div className="col-span-4 font-bold text-gray-600">Branch & IFSC Code:</div>
                  <div className="col-span-8 font-mono font-semibold text-gray-900">
                    {branchAndIfsc}
                  </div>
                </div>
              </div>
            </div>

            {/* Authorized Signatory Footer */}
            <div className="pt-6 flex items-center justify-between text-gray-500 text-[11px]">
              <div>
                <p>Computer generated document, requires no physical signature.</p>
                <p className="text-[10px] text-gray-400">For inquiries, contact your production manager.</p>
              </div>
              <div className="text-right">
                <div className="h-9" />
                <p className="font-bold text-gray-900 uppercase text-xs">For {companyName}</p>
                <p className="text-[10px]">Authorized Signatory</p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
