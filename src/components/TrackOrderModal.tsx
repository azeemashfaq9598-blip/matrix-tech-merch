import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, PackageSearch, Search, X } from 'lucide-react';
import { lookupOrderTracking } from '../lib/storeService';
import {
  formatPKR,
  formatTimestamp,
  type OrderStatus,
  type OrderTracking,
} from '../types';

interface TrackOrderModalProps {
  isOpen: boolean;
  initialOrderId?: string;
  recentOrderIds: string[];
  onClose: () => void;
}

const TRACK_STEPS: OrderStatus[] = [
  'Pending Verification',
  'Confirmed',
  'Preparing',
  'Shipped',
  'Delivered',
];

export function TrackOrderModal({
  isOpen,
  initialOrderId = '',
  recentOrderIds,
  onClose,
}: TrackOrderModalProps) {
  const [queryId, setQueryId] = useState(initialOrderId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<OrderTracking | null>(null);
  const [searched, setSearched] = useState(false);

  const runLookup = async (id: string) => {
    const cleaned = id.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const found = await lookupOrderTracking(cleaned);
      setResult(found);
      if (!found) {
        setError(`No order found with ID "${cleaned}". Double-check the ID from your receipt.`);
      }
    } catch {
      setError('Unable to look up this order right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && initialOrderId) {
      setQueryId(initialOrderId);
      void runLookup(initialOrderId);
    } else if (!isOpen) {
      setError('');
      setSearched(false);
    }
  }, [isOpen, initialOrderId]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(queryId);
  };

  const activeStepIndex = result ? TRACK_STEPS.indexOf(result.status) : -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="track-order-heading"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FAF9F7] border border-[#D4AF37]/40 rounded-lg overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#0D0D0D] text-[#FAF9F7] px-6 py-4 flex items-center justify-between border-b border-[#D4AF37]/30">
          <div className="flex items-center gap-2.5">
            <PackageSearch className="w-5 h-5 text-[#D4AF37]" />
            <h2 id="track-order-heading" className="font-display text-xl font-bold text-[#D4AF37]">
              Track Order
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close track order modal"
            className="h-8 w-8 rounded-md flex items-center justify-center text-neutral-300 hover:text-[#E91E63] hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value.toUpperCase())}
                placeholder="Enter Order ID (e.g. MTM-A7K92M4X)"
                aria-label="Order ID"
                className="w-full h-11 pl-9 pr-3 rounded-md bg-white border border-neutral-300 text-sm font-mono uppercase focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !queryId.trim()}
              className="h-11 px-5 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] disabled:bg-neutral-300 text-[#0D0D0D] hover:text-white font-semibold text-sm transition-colors shrink-0 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Track'}
            </button>
          </form>

          {recentOrderIds.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-neutral-500">Recent orders on this device</p>
              <div className="flex flex-wrap gap-2">
                {recentOrderIds.slice(0, 4).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setQueryId(id);
                      void runLookup(id);
                    }}
                    className="font-mono text-xs px-2.5 py-1.5 rounded border border-neutral-300 bg-white hover:border-[#D4AF37] hover:text-[#9E7C14] transition-colors cursor-pointer"
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-[#E91E63] bg-[#FCE7F3] border border-[#E91E63]/30 rounded-md px-3 py-2.5">
              {error}
            </p>
          )}

          {result && (
            <div className="bg-white border border-[#D4AF37]/50 rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-200">
                <div>
                  <p className="text-xs text-neutral-500">Order ID</p>
                  <p className="font-mono text-base font-medium text-[#0D0D0D]">{result.orderId}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-neutral-500">Current Status</p>
                  <p className={`text-sm font-semibold ${result.status === 'Cancelled' ? 'text-[#E91E63]' : 'text-[#9E7C14]'}`}>
                    {result.status}
                  </p>
                </div>
              </div>

              {result.status !== 'Cancelled' ? (
                <ol className="space-y-2.5">
                  {TRACK_STEPS.map((step, idx) => {
                    const completed = activeStepIndex >= idx;
                    return (
                      <li key={step} className="flex items-center gap-3 text-sm">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${completed ? 'text-[#D4AF37]' : 'text-neutral-300'}`}
                        />
                        <span className={completed ? 'font-medium text-[#0D0D0D]' : 'text-neutral-400'}>
                          {step}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-xs text-[#E91E63]">
                  This order has been cancelled. Contact us on WhatsApp if you have any questions.
                </p>
              )}

              <div className="pt-3 border-t border-neutral-200 text-xs text-neutral-600 space-y-1.5">
                <p><span className="font-medium text-[#0D0D0D]">Items:</span> {result.itemsSummary}</p>
                <p><span className="font-medium text-[#0D0D0D]">Delivery:</span> {result.cityType}</p>
                <p><span className="font-medium text-[#0D0D0D]">Payment:</span> {result.paymentMethod}</p>
                <p className="tabular-nums">
                  <span className="font-medium text-[#0D0D0D]">Total:</span> {formatPKR(result.total)}
                </p>
                <p><span className="font-medium text-[#0D0D0D]">Placed:</span> {formatTimestamp(result.createdAt)}</p>
              </div>
            </div>
          )}

          {!searched && !result && recentOrderIds.length === 0 && (
            <p className="text-xs text-neutral-500 text-center py-4">
              Enter your order ID from checkout confirmation to view real-time status.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
