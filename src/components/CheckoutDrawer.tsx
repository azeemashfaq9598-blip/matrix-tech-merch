import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Banknote,
  Building2,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatPKR,
  generateOrderId,
  OTHER_CITY_DELIVERY_FEE,
  PAYMENT_DETAILS,
  type CartItem,
  type CityType,
  type PaymentMethod,
  type StoreBrand,
} from '../types';
import { compressImageToDataUrl } from '../lib/imageUtils';
import { submitOrder } from '../lib/storeService';

interface CheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  brand: StoreBrand;
  cart: CartItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOrderConfirmed: (orderId: string) => void;
  onOpenTrackOrder: (orderId: string) => void;
}

const PAYMENT_OPTIONS: { id: PaymentMethod; label: string; hint: string; icon: typeof Banknote }[] = [
  { id: 'COD', label: 'Cash on Delivery (COD)', hint: 'Pay upon arrival', icon: Banknote },
  { id: 'Easypaisa', label: 'Easypaisa', hint: 'Instant mobile transfer', icon: Smartphone },
  { id: 'JazzCash', label: 'JazzCash', hint: 'Instant mobile transfer', icon: Smartphone },
  { id: 'Bank Transfer', label: 'Bank Transfer', hint: 'UBL · Faysal · JS Bank', icon: Building2 },
];

export function CheckoutDrawer({
  isOpen,
  onClose,
  brand,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderConfirmed,
  onOpenTrackOrder,
}: CheckoutDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [contact, setContact] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [cityType, setCityType] = useState<CityType>('Karachi');
  const [otherCityName, setOtherCityName] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [transactionId, setTransactionId] = useState('');
  const [proofDataUrl, setProofDataUrl] = useState('');
  const [proofName, setProofName] = useState('');
  const [proofLoading, setProofLoading] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [confirmedSnapshot, setConfirmedSnapshot] = useState<{
    itemsSummary: string;
    total: number;
    deliveryFee: number;
    subtotal: number;
    paymentMethod: PaymentMethod;
    cityLabel: string;
    customerName: string;
    contact: string;
    streetAddress: string;
    deliveryNotes: string;
    transactionId: string;
  } | null>(null);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );
  const itemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );
  const deliveryFee = cart.length === 0 ? 0 : cityType === 'Karachi' ? 0 : OTHER_CITY_DELIVERY_FEE;
  const total = subtotal + deliveryFee;

  const itemsSummary = useMemo(
    () =>
      cart
        .map((item) => `${item.product.title} x${item.quantity} (${formatPKR(item.product.price * item.quantity)})`)
        .join(', '),
    [cart]
  );

  const whatsappUrl = useMemo(() => {
    const waDigits = (brand.whatsappNumber || '923131101635').replace(/\D/g, '') || '923131101635';
    const data = confirmedSnapshot ?? {
      itemsSummary: itemsSummary || 'No items selected yet',
      subtotal,
      deliveryFee,
      total,
      paymentMethod,
      cityLabel: cityType === 'Karachi' ? 'Karachi (Free Delivery)' : otherCityName.trim() || 'Other City',
      customerName: customerName.trim(),
      contact: contact.trim(),
      streetAddress: streetAddress.trim(),
      deliveryNotes: deliveryNotes.trim(),
      transactionId: transactionId.trim(),
    };

    const lines = [
      `Assalam-o-Alaikum *${brand.storeName}*,`,
      confirmedOrderId ? `Order ID: *${confirmedOrderId}*` : 'I would like to place the following order:',
      '',
      '*Items:*',
      data.itemsSummary,
      '',
      `Subtotal: ${formatPKR(data.subtotal)}`,
      `Delivery: ${data.deliveryFee === 0 ? 'Free (Karachi)' : formatPKR(data.deliveryFee)}`,
      `*Total: ${formatPKR(data.total)}*`,
      '',
      '*Shipping Details:*',
      `Name: ${data.customerName || '—'}`,
      `Phone/Email: ${data.contact || '—'}`,
      `Address: ${data.streetAddress || '—'}`,
      `City: ${data.cityLabel}`,
      ...(data.deliveryNotes ? [`Notes: ${data.deliveryNotes}`] : []),
      '',
      `*Payment Option:* ${data.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : data.paymentMethod}`,
      ...(data.paymentMethod !== 'COD' && data.transactionId ? [`Transaction ID (TID): ${data.transactionId}`] : []),
      ...(data.paymentMethod !== 'COD' && proofDataUrl ? ['Payment screenshot uploaded on store checkout.'] : []),
    ];

    return `https://wa.me/${waDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
  }, [
    brand.storeName,
    brand.whatsappNumber,
    cityType,
    confirmedOrderId,
    confirmedSnapshot,
    contact,
    customerName,
    deliveryFee,
    deliveryNotes,
    itemsSummary,
    otherCityName,
    paymentMethod,
    proofDataUrl,
    streetAddress,
    subtotal,
    total,
    transactionId,
  ]);

  if (!isOpen) return null;

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      setFormError(`Please copy manually: ${value}`);
    }
  };

  const handleProofUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setProofLoading(true);
    try {
      const compressed = await compressImageToDataUrl(file, { maxDimension: 720, quality: 0.72 });
      setProofDataUrl(compressed);
      setProofName(file.name);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not process screenshot.');
    } finally {
      setProofLoading(false);
    }
  };

  const handleConfirmOrder = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (cart.length === 0) {
      setFormError('Your cart is empty. Add a product before placing an order.');
      return;
    }
    if (customerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (contact.trim().length < 5) {
      setFormError('Please enter a valid phone number or email address.');
      return;
    }
    if (streetAddress.trim().length < 5) {
      setFormError('Please enter your complete street address.');
      return;
    }
    if (cityType === 'Other City' && otherCityName.trim().length < 2) {
      setFormError('Please specify your delivery city.');
      return;
    }
    if (paymentMethod !== 'COD' && transactionId.trim().length < 3 && !proofDataUrl) {
      setFormError(`Please enter the Transaction ID (TID) or upload a payment screenshot for ${paymentMethod}.`);
      return;
    }

    const orderId = generateOrderId();
    const cityLabel = cityType === 'Karachi' ? 'Karachi (Free Delivery)' : otherCityName.trim();

    setSubmitting(true);
    try {
      await submitOrder({
        orderId,
        customerName: customerName.trim(),
        contact: contact.trim(),
        streetAddress: streetAddress.trim(),
        cityType,
        cityName: cityType === 'Karachi' ? 'Karachi' : otherCityName.trim(),
        deliveryNotes: deliveryNotes.trim(),
        paymentMethod,
        transactionId: paymentMethod === 'COD' ? '' : transactionId.trim(),
        paymentProofDataUrl: paymentMethod === 'COD' ? '' : proofDataUrl,
        itemsSummary,
        itemCount,
        subtotal,
        deliveryFee,
      });

      setConfirmedSnapshot({
        itemsSummary,
        subtotal,
        deliveryFee,
        total,
        paymentMethod,
        cityLabel,
        customerName: customerName.trim(),
        contact: contact.trim(),
        streetAddress: streetAddress.trim(),
        deliveryNotes: deliveryNotes.trim(),
        transactionId: paymentMethod === 'COD' ? '' : transactionId.trim(),
      });
      setConfirmedOrderId(orderId);
      onOrderConfirmed(orderId);
      onClearCart();
    } catch {
      setFormError('Could not submit your order right now. Please try again or use Order on WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setConfirmedOrderId(null);
    setConfirmedSnapshot(null);
    setFormError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shipping and Payment Checkout"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-xl bg-[#FAF9F7] h-full flex flex-col shadow-2xl border-l border-[#D4AF37]/40"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="bg-[#0D0D0D] text-[#FAF9F7] px-5 sm:px-6 py-4 flex items-center justify-between border-b border-[#D4AF37]/30 shrink-0">
          <div>
            <h2 className="font-display text-xl font-bold text-[#D4AF37]">
              Shipping &amp; Payment
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5 tabular-nums">
              {confirmedOrderId ? `Order ${confirmedOrderId}` : `${itemCount} item${itemCount === 1 ? '' : 's'} · ${formatPKR(total)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close checkout drawer"
            className="h-9 w-9 rounded-md flex items-center justify-center text-neutral-300 hover:text-[#E91E63] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {confirmedOrderId && confirmedSnapshot ? (
            <div className="bg-white border border-[#D4AF37] rounded-lg p-6 text-center space-y-4">
              <div className="h-12 w-12 rounded-full bg-[#D4AF37]/15 text-[#9E7C14] flex items-center justify-center mx-auto">
                <PackageCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-[#0D0D0D]">
                  Order Confirmed
                </h3>
                <p className="text-sm text-neutral-600 mt-1">
                  Save your Order ID below to track delivery status anytime.
                </p>
              </div>

              <div className="bg-[#0D0D0D] text-[#FAF9F7] rounded-md px-4 py-3 flex items-center justify-between gap-3">
                <span className="font-mono text-base font-medium text-[#D4AF37] tracking-wider">
                  {confirmedOrderId}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(confirmedOrderId, 'order-id')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded bg-white/10 hover:bg-[#D4AF37] hover:text-[#0D0D0D] transition-colors cursor-pointer"
                >
                  {copiedKey === 'order-id' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'order-id' ? 'Copied' : 'Copy ID'}
                </button>
              </div>

              <div className="text-left text-xs text-neutral-600 space-y-1.5 pt-2 border-t border-neutral-200">
                <p><span className="font-medium text-[#0D0D0D]">Payment:</span> {confirmedSnapshot.paymentMethod}</p>
                <p><span className="font-medium text-[#0D0D0D]">City:</span> {confirmedSnapshot.cityLabel}</p>
                <p className="tabular-nums"><span className="font-medium text-[#0D0D0D]">Total:</span> {formatPKR(confirmedSnapshot.total)}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = confirmedOrderId;
                    resetAndClose();
                    onOpenTrackOrder(id);
                  }}
                  className="h-11 px-4 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] text-[#0D0D0D] hover:text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  Track This Order
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-md bg-[#15803D] hover:bg-[#166534] text-white font-semibold text-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send on WhatsApp
                </a>
              </div>
            </div>
          ) : (
            <>
              {/* Cart Items Summary */}
              <section>
                <h3 className="text-sm font-semibold text-[#0D0D0D] mb-3">Your Bag</h3>
                {cart.length === 0 ? (
                  <div className="bg-white border border-neutral-200 rounded-lg p-6 text-center">
                    <ShoppingBag className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                    <p className="text-sm text-neutral-600">Your cart is empty.</p>
                    <button
                      type="button"
                      onClick={resetAndClose}
                      className="mt-3 text-sm font-medium text-[#E91E63] hover:underline cursor-pointer"
                    >
                      Continue shopping
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
                    {cart.map(({ product, quantity }) => (
                      <div key={product.id} className="p-3.5 flex items-center gap-3">
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          referrerPolicy="no-referrer"
                          className="h-14 w-16 rounded object-cover bg-neutral-100 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#0D0D0D] truncate">{product.title}</p>
                          <p className="font-mono text-xs text-neutral-600 tabular-nums mt-0.5">
                            {formatPKR(product.price * quantity)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, -1)}
                            aria-label={`Decrease quantity of ${product.title}`}
                            className="h-7 w-7 rounded border border-neutral-300 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs tabular-nums">{quantity}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, 1)}
                            aria-label={`Increase quantity of ${product.title}`}
                            className="h-7 w-7 rounded border border-neutral-300 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(product.id)}
                            aria-label={`Remove ${product.title}`}
                            className="h-7 w-7 rounded flex items-center justify-center text-neutral-400 hover:text-[#E91E63] cursor-pointer ml-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Shipping Form */}
              <form id="checkout-form" onSubmit={handleConfirmOrder} className="space-y-5">
                <section className="space-y-3.5">
                  <h3 className="text-sm font-semibold text-[#0D0D0D]">Shipping Details</h3>

                  <div>
                    <label htmlFor="cust-name" className="block text-xs font-medium text-neutral-700 mb-1">
                      Customer Name *
                    </label>
                    <input
                      id="cust-name"
                      type="text"
                      required
                      maxLength={120}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Ali Raza"
                      className="w-full h-10 px-3 rounded-md bg-white border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="cust-contact" className="block text-xs font-medium text-neutral-700 mb-1">
                      Phone / Email *
                    </label>
                    <input
                      id="cust-contact"
                      type="text"
                      required
                      maxLength={160}
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="03XX-XXXXXXX or email@example.com"
                      className="w-full h-10 px-3 rounded-md bg-white border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="cust-address" className="block text-xs font-medium text-neutral-700 mb-1">
                      Street Address *
                    </label>
                    <textarea
                      id="cust-address"
                      rows={2}
                      required
                      maxLength={400}
                      value={streetAddress}
                      onChange={(e) => setStreetAddress(e.target.value)}
                      placeholder="House / Flat #, Street, Block, Area"
                      className="w-full px-3 py-2 rounded-md bg-white border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none resize-none"
                    />
                  </div>

                  {/* Delivery City Toggle */}
                  <div>
                    <span className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Delivery City *
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setCityType('Karachi')}
                        className={`px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          cityType === 'Karachi'
                            ? 'bg-[#0D0D0D] border-[#D4AF37] text-[#FAF9F7]'
                            : 'bg-white border-neutral-300 text-neutral-700 hover:border-[#D4AF37]'
                        }`}
                      >
                        <span className="block text-sm font-semibold">Karachi</span>
                        <span className={`block text-[11px] ${cityType === 'Karachi' ? 'text-[#D4AF37]' : 'text-neutral-500'}`}>
                          Free Delivery
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCityType('Other City')}
                        className={`px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          cityType === 'Other City'
                            ? 'bg-[#0D0D0D] border-[#D4AF37] text-[#FAF9F7]'
                            : 'bg-white border-neutral-300 text-neutral-700 hover:border-[#D4AF37]'
                        }`}
                      >
                        <span className="block text-sm font-semibold">Other City</span>
                        <span className={`block text-[11px] tabular-nums ${cityType === 'Other City' ? 'text-[#D4AF37]' : 'text-neutral-500'}`}>
                          {formatPKR(OTHER_CITY_DELIVERY_FEE)} Delivery
                        </span>
                      </button>
                    </div>

                    {cityType === 'Other City' && (
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={otherCityName}
                        onChange={(e) => setOtherCityName(e.target.value)}
                        placeholder="Enter city name (e.g. Lahore, Islamabad, Rawalpindi)"
                        aria-label="City name"
                        className="mt-2.5 w-full h-10 px-3 rounded-md bg-white border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                      />
                    )}
                  </div>

                  <div>
                    <label htmlFor="cust-notes" className="block text-xs font-medium text-neutral-700 mb-1">
                      Delivery Notes (Optional)
                    </label>
                    <input
                      id="cust-notes"
                      type="text"
                      maxLength={500}
                      value={deliveryNotes}
                      onChange={(e) => setDeliveryNotes(e.target.value)}
                      placeholder="Custom printing note, gift message, or landmark"
                      className="w-full h-10 px-3 rounded-md bg-white border border-neutral-300 text-sm focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </section>

                {/* Select Payment Option */}
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#0D0D0D]">Select Payment Option</h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PAYMENT_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = paymentMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPaymentMethod(opt.id)}
                          className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                            active
                              ? 'bg-[#0D0D0D] border-[#D4AF37] text-[#FAF9F7]'
                              : 'bg-white border-neutral-300 text-[#0D0D0D] hover:border-[#D4AF37]'
                          }`}
                        >
                          <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-[#D4AF37]' : 'text-neutral-500'}`} />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-semibold leading-snug">{opt.label}</p>
                            <p className={`text-[11px] mt-0.5 ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                              {opt.hint}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Easypaisa Account Details */}
                  {paymentMethod === 'Easypaisa' && (
                    <div className="bg-white border border-[#D4AF37] rounded-lg p-4 space-y-2">
                      <p className="text-xs uppercase tracking-wider text-[#9E7C14] font-semibold">
                        Easypaisa Account Details
                      </p>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs text-neutral-500">Account Title</p>
                          <p className="text-sm font-semibold text-[#0D0D0D]">{PAYMENT_DETAILS.easypaisa.title}</p>
                          <p className="text-xs text-neutral-500 mt-1.5">Account Number</p>
                          <p className="font-mono text-sm font-medium text-[#0D0D0D] tabular-nums">
                            {PAYMENT_DETAILS.easypaisa.number}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(PAYMENT_DETAILS.easypaisa.number, 'easypaisa')}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-[#0D0D0D] hover:bg-[#E91E63] text-[#FAF9F7] text-xs font-medium transition-colors cursor-pointer shrink-0"
                        >
                          {copiedKey === 'easypaisa' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedKey === 'easypaisa' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* JazzCash Account Details */}
                  {paymentMethod === 'JazzCash' && (
                    <div className="bg-white border border-[#D4AF37] rounded-lg p-4 space-y-2">
                      <p className="text-xs uppercase tracking-wider text-[#9E7C14] font-semibold">
                        JazzCash Account Details
                      </p>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs text-neutral-500">Account Title</p>
                          <p className="text-sm font-semibold text-[#0D0D0D]">{PAYMENT_DETAILS.jazzcash.title}</p>
                          <p className="text-xs text-neutral-500 mt-1.5">Account Number</p>
                          <p className="font-mono text-sm font-medium text-[#0D0D0D] tabular-nums">
                            {PAYMENT_DETAILS.jazzcash.number}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(PAYMENT_DETAILS.jazzcash.number, 'jazzcash')}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-[#0D0D0D] hover:bg-[#E91E63] text-[#FAF9F7] text-xs font-medium transition-colors cursor-pointer shrink-0"
                        >
                          {copiedKey === 'jazzcash' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedKey === 'jazzcash' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Bank Transfer Accounts */}
                  {paymentMethod === 'Bank Transfer' && (
                    <div className="bg-white border border-[#D4AF37] rounded-lg p-4 space-y-3">
                      <p className="text-xs uppercase tracking-wider text-[#9E7C14] font-semibold">
                        Bank Transfer Accounts
                      </p>
                      <div className="divide-y divide-neutral-200">
                        {PAYMENT_DETAILS.banks.map((bank) => (
                          <div key={bank.iban} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0D0D0D]">{bank.bankName}</p>
                              <p className="text-xs text-neutral-600">{bank.title}</p>
                              <p className="font-mono text-[11px] sm:text-xs text-[#0D0D0D] break-all mt-0.5 tabular-nums">
                                {bank.iban}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopy(bank.iban, bank.iban)}
                              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-[#0D0D0D] hover:bg-[#E91E63] text-[#FAF9F7] text-xs font-medium transition-colors cursor-pointer shrink-0"
                            >
                              {copiedKey === bank.iban ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              {copiedKey === bank.iban ? 'Copied' : 'Copy IBAN'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TID & Screenshot Upload for Digital Payments */}
                  {paymentMethod !== 'COD' && (
                    <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 space-y-3">
                      <div>
                        <label htmlFor="payment-tid" className="block text-xs font-medium text-neutral-700 mb-1">
                          Transaction ID (TID)
                        </label>
                        <input
                          id="payment-tid"
                          type="text"
                          maxLength={120}
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value)}
                          placeholder="Enter transfer reference / TID"
                          className="w-full h-10 px-3 rounded-md bg-white border border-neutral-300 text-sm font-mono focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>

                      <div>
                        <span className="block text-xs font-medium text-neutral-700 mb-1.5">
                          Payment Screenshot Upload
                        </span>
                        <label className="flex items-center justify-center gap-2 border border-dashed border-[#D4AF37] bg-white hover:bg-[#FAF6E8] rounded-md px-3 py-3 text-xs font-medium text-[#0D0D0D] cursor-pointer transition-colors">
                          {proofLoading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Processing image...
                            </>
                          ) : (
                            <>
                              <ImagePlus className="w-4 h-4 text-[#9E7C14]" />
                              {proofName ? `Replace screenshot (${proofName})` : 'Upload payment receipt screenshot'}
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProofUpload}
                            className="hidden"
                          />
                        </label>

                        {proofDataUrl && (
                          <div className="mt-2.5 relative inline-block">
                            <img
                              src={proofDataUrl}
                              alt="Uploaded payment proof preview"
                              className="h-24 w-auto rounded border border-neutral-300 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setProofDataUrl('');
                                setProofName('');
                              }}
                              aria-label="Remove screenshot"
                              className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-[#E91E63] text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>

                {/* Price Breakdown */}
                <section className="bg-white border border-neutral-200 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex justify-between text-neutral-600">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatPKR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-neutral-600">
                    <span>Delivery ({cityType})</span>
                    <span className="font-mono tabular-nums">
                      {deliveryFee === 0 ? 'Free' : formatPKR(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#0D0D0D] pt-2 border-t border-neutral-200">
                    <span>Total Payable</span>
                    <span className="font-mono text-base tabular-nums text-[#9E7C14]">{formatPKR(total)}</span>
                  </div>
                </section>

                {formError && (
                  <p className="text-xs font-medium text-[#E91E63] bg-[#FCE7F3] border border-[#E91E63]/30 rounded-md px-3 py-2.5">
                    {formError}
                  </p>
                )}
              </form>
            </>
          )}
        </div>

        {/* Sticky Checkout Actions Footer */}
        {!confirmedOrderId && (
          <div className="bg-[#0D0D0D] border-t border-[#D4AF37]/30 px-5 sm:px-6 py-4 space-y-2.5 shrink-0">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting || cart.length === 0}
              className="w-full h-11 rounded-md bg-[#D4AF37] hover:bg-[#E91E63] disabled:bg-neutral-700 disabled:text-neutral-400 text-[#0D0D0D] hover:text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Placing Order...
                </>
              ) : (
                <>Confirm Order · {formatPKR(total)}</>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 rounded-md bg-[#15803D] hover:bg-[#166534] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Order on WhatsApp
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
