import { Check, CheckCircle2, Copy, Download, QrCode, X } from 'lucide-react';
import { useState } from 'react';
import StatusBadge from './StatusBadge';

export const QRCodeModal = ({ token, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!token) return null;

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(token.verificationCode || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadQR = () => {
    if (!token.qrCodeDataUrl) return;
    const link = document.createElement('a');
    link.href = token.qrCodeDataUrl;
    link.download = `${token.tokenNumber || 'token'}-qr.png`;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full overflow-hidden relative animate-fade-up border border-slate-200">
        {/* Top Ticket Header */}
        <div className="bg-slate-900 text-white p-6 pb-5 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 text-brand-300 mb-2">
            <QrCode className="h-4 w-4" />
            <span className="text-[11px] font-bold uppercase tracking-widest">
              Digital Queue Pass
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <h3 className="text-3xl font-extrabold font-mono tracking-tight">
              {token.tokenNumber}
            </h3>
            <StatusBadge status={token.status} />
          </div>
          <p className="text-xs text-slate-300 mt-1.5">
            {token.service?.name} &bull; {token.serviceCenter?.name}
          </p>
        </div>

        {/* QR Body */}
        <div className="p-6">
          <div className="flex flex-col items-center justify-center bg-slate-50 border border-slate-200/80 rounded-2xl p-5">
            <img
              src={token.qrCodeDataUrl}
              alt={`QR Code for ${token.tokenNumber}`}
              className="w-48 h-48 object-contain rounded-xl bg-white p-2.5 border border-slate-200 shadow-xs"
            />

            <button
              type="button"
              onClick={handleCopyCode}
              className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-700 bg-white hover:bg-slate-100 px-3.5 py-1.5 rounded-full border border-slate-200 transition-colors"
              title="Copy verification code"
            >
              <span>{token.verificationCode}</span>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 pt-4 border-t border-dashed border-slate-200">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>Present at counter</span>
            </div>
            <button
              type="button"
              onClick={handleDownloadQR}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Save QR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QRCodeModal;
