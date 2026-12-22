import { useInvoice } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge } from '../../components/ui';
import { FileText, CheckCircle, Clock, AlertTriangle, X, Download, Printer, ArrowLeft, Loader2, Shield, Building2, CreditCard } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

const statusConfig = {
  paid: { variant: 'success' as const, icon: CheckCircle, label: 'Paid' },
  pending: { variant: 'warning' as const, icon: Clock, label: 'Pending' },
  cancelled: { variant: 'danger' as const, icon: X, label: 'Cancelled' },
  refunded: { variant: 'gray' as const, icon: AlertTriangle, label: 'Refunded' },
  partially_refunded: { variant: 'warning' as const, icon: AlertTriangle, label: 'Partially Refunded' },
};

export function InvoicePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { orderId } = useParams<{ orderId: string }>();

  const { data: invoice, isLoading } = useInvoice(orderId!);

  const downloadPDF = () => {
    if (!invoice) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFontSize(24);
    doc.setTextColor(22, 101, 52); // Primary green
    doc.text('INVOICE', 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Invoice #: ${invoice.invoice_number}`, 14, 30);
    doc.text(`Date: ${formatDateTime(invoice.issued_at)}`, 14, 36);

    // Store info
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 101, 52);
    doc.text('QuickCart - Smart Scan & Go', 14, 46);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text(invoice.store_name, 14, 52);
    if (invoice.store_address) doc.text(invoice.store_address, 14, 58);
    if (invoice.store_gstin) doc.text(`GSTIN: ${invoice.store_gstin}`, 14, 64);

    // Customer info
    let yPos = 74;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 101, 52);
    doc.text('Bill To:', 14, yPos);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    yPos += 6;
    doc.text(invoice.customer_name, 14, yPos);
    if (invoice.customer_email) {
      yPos += 5;
      doc.text(invoice.customer_email, 14, yPos);
    }
    if (invoice.customer_phone) {
      yPos += 5;
      doc.text(invoice.customer_phone, 14, yPos);
    }

    // Items table
    yPos += 10;
    const tableData = invoice.items.map((item: any) => [
      item.product_name,
      item.product_sku,
      item.quantity.toString(),
      formatCurrency(item.unit_price),
      item.discount_percent > 0 ? `${item.discount_percent}%` : '-',
      formatCurrency(item.line_total),
    ]);

    (doc as any).autoTable({
      startY: yPos,
      head: [['Product', 'SKU', 'Qty', 'Unit Price', 'Disc.', 'Total']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [22, 101, 52], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 50 },
        1: { cellWidth: 25 },
        2: { cellWidth: 15, halign: 'center' },
        3: { cellWidth: 25, halign: 'right' },
        4: { cellWidth: 15, halign: 'center' },
        5: { cellWidth: 25, halign: 'right' },
      },
    });

    // Totals
    yPos = (doc as any).lastAutoTable.finalY + 10;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);

    const totals = [
      ['Subtotal', formatCurrency(invoice.subtotal)],
      ['Discount', `-${formatCurrency(invoice.discount_total)}`],
      ['Tax', formatCurrency(invoice.tax_total)],
      ['Total', formatCurrency(invoice.total)],
    ];

    totals.forEach(([label, value], i) => {
      const isTotal = i === totals.length - 1;
      if (isTotal) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(22, 101, 52);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(100);
      }
      doc.text(label, pageWidth - 80, yPos);
      doc.text(value, pageWidth - 14, yPos, { align: 'right' });
      yPos += 7;
    });

    // Payment info
    yPos += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100);
    if (invoice.payment_method) doc.text(`Payment: ${invoice.payment_method}`, 14, yPos);
    if (invoice.payment_reference) {
      yPos += 5;
      doc.text(`Ref: ${invoice.payment_reference}`, 14, yPos);
    }

    // Footer
    yPos += 15;
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text('Thank you for shopping with QuickCart!', pageWidth / 2, yPos, { align: 'center' });
    yPos += 4;
    doc.text('This is a computer-generated invoice. No signature required.', pageWidth / 2, yPos, { align: 'center' });

    doc.save(`invoice-${invoice.invoice_number}.pdf`);
    showToast({ type: 'success', title: 'Downloaded', message: 'Invoice PDF downloaded successfully' });
  };

  const printInvoice = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-4 max-w-2xl mx-auto">
        <Card className="h-40" />
        <Card className="h-64" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <FileText className="w-12 h-12 text-surface-300 mx-auto mb-4" aria-hidden="true" />
          <h2 className="text-xl font-semibold text-surface-900 mb-2">Invoice Not Found</h2>
          <Button variant="outline" onClick={() => navigate('/customer/orders')}>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Orders
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate(`/customer/orders/${orderId}`)}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back
        </Button>
        <div className="flex-1 text-center">
          <h1 className="page-title">Invoice</h1>
          <p className="text-surface-500">{invoice.invoice_number}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={printInvoice}>
            <Printer className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button variant="outline" size="sm" onClick={downloadPDF}>
            <Download className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Invoice Card */}
      <Card padding="lg" className="bg-white" style={{ boxShadow: '0 0 0 1px #e5e5e5' }}>
        {/* Company Header */}
        <div className="flex items-start justify-between mb-8 pb-6 border-b border-surface-200">
          <div>
            <div className="flex items-center gap-2 text-primary-600 font-bold text-xl mb-2">
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <span>QuickCart</span>
            </div>
            <p className="text-surface-500">Smart Scan & Go Checkout System</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-primary-600">INVOICE</p>
            <p className="text-sm text-surface-500 mt-1">#{invoice.invoice_number}</p>
          </div>
        </div>

        {/* Store & Customer Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div>
            <h3 className="font-semibold text-surface-900 mb-2 flex items-center gap-1">
              <Building2 className="w-4 h-4 text-primary-600" aria-hidden="true" />
              From
            </h3>
            <p className="font-medium text-surface-900">{invoice.store_name}</p>
            {invoice.store_address && <p className="text-sm text-surface-500 mt-1">{invoice.store_address}</p>}
            {invoice.store_gstin && <p className="text-sm text-surface-500 mt-1">GSTIN: {invoice.store_gstin}</p>}
          </div>
          <div>
            <h3 className="font-semibold text-surface-900 mb-2 flex items-center gap-1">
              <FileText className="w-4 h-4 text-primary-600" aria-hidden="true" />
              Bill To
            </h3>
            <p className="font-medium text-surface-900">{invoice.customer_name}</p>
            {invoice.customer_email && <p className="text-sm text-surface-500 mt-1">{invoice.customer_email}</p>}
            {invoice.customer_phone && <p className="text-sm text-surface-500 mt-1">{invoice.customer_phone}</p>}
          </div>
        </div>

        {/* Invoice Details */}
        <div className="grid grid-cols-2 gap-4 mb-8 text-sm">
          <div>
            <p className="text-surface-500">Invoice Date</p>
            <p className="font-medium text-surface-900">{formatDateTime(invoice.issued_at)}</p>
          </div>
          <div>
            <p className="text-surface-500">Payment Method</p>
            <p className="font-medium text-surface-900 flex items-center gap-1">
              {invoice.payment_method && <CreditCard className="w-4 h-4" aria-hidden="true" />}
              {invoice.payment_method || 'Not specified'}
            </p>
          </div>
          {invoice.payment_reference && (
            <div className="col-span-2">
              <p className="text-surface-500">Payment Reference</p>
              <p className="font-medium text-surface-900 font-mono text-xs">{invoice.payment_reference}</p>
            </div>
          )}
        </div>

        {/* Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm" role="table">
            <thead>
              <tr className="bg-surface-50 border-b border-surface-200">
                <th className="text-left p-3 font-medium text-surface-700">Product</th>
                <th className="text-left p-3 font-medium text-surface-700">SKU</th>
                <th className="text-center p-3 font-medium text-surface-700">Qty</th>
                <th className="text-right p-3 font-medium text-surface-700">Unit Price</th>
                <th className="text-center p-3 font-medium text-surface-700">Disc.</th>
                <th className="text-right p-3 font-medium text-surface-700">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-200">
              {invoice.items.map((item: any, index: number) => (
                <tr key={index} className="hover:bg-surface-50">
                  <td className="p-3 text-surface-900">{item.product_name}</td>
                  <td className="p-3 text-surface-500 font-mono text-xs">{item.product_sku}</td>
                  <td className="p-3 text-center text-surface-900">{item.quantity}</td>
                  <td className="p-3 text-right text-surface-900">{formatCurrency(item.unit_price)}</td>
                  <td className="p-3 text-center">
                    {item.discount_percent > 0 && (
                      <Badge variant="danger" className="text-xs">{item.discount_percent}%</Badge>
                    )}
                  </td>
                  <td className="p-3 text-right font-medium text-surface-900">{formatCurrency(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-6 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-surface-600">Subtotal</span>
            <span className="font-medium text-surface-900">{formatCurrency(invoice.subtotal)}</span>
          </div>
          {invoice.discount_total > 0 && (
            <div className="flex justify-between text-sm text-green-600">
              <span>Discount</span>
              <span className="font-medium">-{formatCurrency(invoice.discount_total)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-surface-600">Tax</span>
            <span className="font-medium text-surface-900">{formatCurrency(invoice.tax_total)}</span>
          </div>
          <div className="border-t border-surface-200 pt-3 flex justify-between text-lg font-bold text-primary-600">
            <span>Total</span>
            <span>{formatCurrency(invoice.total)} {invoice.currency}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 pt-6 border-t border-surface-200 text-center text-sm text-surface-500">
          <p className="font-medium text-surface-900 mb-1">Thank you for shopping with QuickCart!</p>
          <p>This is a computer-generated invoice. No signature required.</p>
          <p className="mt-2">Demo Mode - Not a real transaction</p>
        </div>
      </Card>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Button onClick={printInvoice} className="flex-1">
          <Printer className="w-4 h-4" aria-hidden="true" />
          Print Invoice
        </Button>
        <Button variant="outline" onClick={downloadPDF} className="flex-1">
          <Download className="w-4 h-4" aria-hidden="true" />
          Download PDF
        </Button>
      </div>
    </div>
  );
}