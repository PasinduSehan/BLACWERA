import { useState, useEffect, useRef } from 'react';
import api from '../api/axios';
import BlacweraLogo from '../components/BlacweraLogo';
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Receipt,
  CheckCircle2,
  AlertCircle,
  User,
  UserPlus,
  Search,
  Printer,
  Barcode,
  X
} from 'lucide-react';

// Subtle POS scanner beep using Web Audio API
function playScannerBeep(success = true) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(success ? 1050 : 320, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.09 : 0.22));
  } catch {
    // Ignore audio restrictions if blocked
  }
}

export default function POS() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState([]);

  // Instant Barcode Scanner Input & Feedback
  const barcodeInputRef = useRef(null);
  const [barcodeText, setBarcodeText] = useState('');
  const [scanFeedback, setScanFeedback] = useState(null); // { type: 'ok' | 'err', msg: string }

  // Customer selection & Quick-Add
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('Walk-in Customer');
  const [showQuickCust, setShowQuickCust] = useState(false);
  const [quickCust, setQuickCust] = useState({ name: '', phone: '' });

  // Filters & Card bulk quantities
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [cardQuantities, setCardQuantities] = useState({});

  // Discount, VAT/Tax & Payment Controls
  const [discountType, setDiscountType] = useState('LKR'); // LKR | PERCENT
  const [discountInput, setDiscountInput] = useState('');
  const [taxRate, setTaxRate] = useState(0); // 0, 2.5, 18
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [cashTendered, setCashTendered] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState(null);

  const triggerScanFeedback = (type, msg) => {
    setScanFeedback({ type, msg });
    playScannerBeep(type === 'ok');
    setTimeout(() => setScanFeedback(null), 2600);
  };

  const loadData = async () => {
    try {
      const [prodRes, catRes, custRes] = await Promise.all([
        api.get('/inventory/products'),
        api.get('/inventory/categories'),
        api.get('/customers').catch(() => ({ data: { customers: [] } }))
      ]);
      setProducts(prodRes.data.products || []);
      setCategories(catRes.data.categories || []);
      setCustomers(custRes.data.customers || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    Promise.resolve().then(loadData);
    setTimeout(() => barcodeInputRef.current?.focus(), 200);

    // Press F2 anytime to jump directly to Barcode Scanner input
    const handleGlobalKey = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        barcodeInputRef.current?.focus();
        barcodeInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  const handleQuickCreateCustomer = async (e) => {
    e.preventDefault();
    const res = await api.post('/customers', quickCust);
    const created = res.data.customer;
    await loadData();
    setSelectedCustomerId(created.id);
    setQuickCust({ name: '', phone: '' });
    setShowQuickCust(false);
  };

  const addToCart = (product, qtyToAdd = 1, fromScanner = false) => {
    if (product.currentStock <= 0) {
      if (fromScanner) triggerScanFeedback('err', `Out of stock: ${product.name} (${product.sku})`);
      return;
    }
    const validQty = Math.max(1, Number(qtyToAdd) || 1);

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.quantity + validQty > product.currentStock) {
          if (fromScanner) {
            triggerScanFeedback('err', `Max stock (${product.currentStock}) reached for ${product.sku}`);
          }
          return prev.map((item) =>
            item.productId === product.id ? { ...item, quantity: product.currentStock } : item
          );
        }
        if (fromScanner) {
          triggerScanFeedback(
            'ok',
            `Scanned: ${product.name} (${product.sku}) — Qty: ${existing.quantity + validQty}`
          );
        }
        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: existing.quantity + validQty } : item
        );
      }

      if (fromScanner) {
        triggerScanFeedback('ok', `Scanned: ${product.name} (${product.sku}) — Added to bill`);
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          variant: [product.size, product.color].filter(Boolean).join(' / '),
          price: Number(product.sellingPrice),
          maxStock: product.currentStock,
          quantity: Math.min(validQty, product.currentStock)
        }
      ];
    });

    setCardQuantities((prev) => ({ ...prev, [product.id]: '' }));
  };

  // Dedicated Hardware Barcode Scanner Submit Handler
  const handleBarcodeScanSubmit = (e) => {
    e.preventDefault();
    const rawCode = barcodeText.trim();
    if (!rawCode) return;

    const exactMatch = products.find((p) => p.sku.trim().toLowerCase() === rawCode.toLowerCase());
    if (!exactMatch) {
      triggerScanFeedback('err', `Unknown SKU Barcode: "${rawCode}"`);
      setBarcodeText('');
      return;
    }

    addToCart(exactMatch, 1, true);
    setBarcodeText('');
    barcodeInputRef.current?.focus();
  };

  const updateCartQuantity = (productId, rawValue) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        if (rawValue === '') return { ...item, quantity: '' };
        const parsed = Math.max(1, Math.min(Number(rawValue) || 1, item.maxStock));
        return { ...item, quantity: parsed };
      })
    );
  };

  const normalizeCartQuantity = (productId) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && (!item.quantity || item.quantity < 1)
          ? { ...item, quantity: 1 }
          : item
      )
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      e.preventDefault();
      const exactMatch = products.find(
        (p) => p.sku.toLowerCase() === searchQuery.trim().toLowerCase()
      );
      if (exactMatch && exactMatch.currentStock > 0) {
        addToCart(exactMatch, 1, true);
        setSearchQuery('');
      }
    }
  };

  // Financial Calculations (Subtotal, Discount, VAT/Tax, Grand Total, Cash Change / Credit Due)
  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * (Number(item.quantity) || 0),
    0
  );
  const totalUnitsInCart = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  const rawDiscountVal = Number(discountInput) || 0;
  const discountAmount =
    discountType === 'PERCENT'
      ? Math.min((subtotal * rawDiscountVal) / 100, subtotal)
      : Math.min(Math.max(rawDiscountVal, 0), subtotal);

  const taxableBase = Math.max(subtotal - discountAmount, 0);
  const taxAmount = Math.round((taxableBase * Number(taxRate)) / 100);
  const grandTotal = taxableBase + taxAmount;

  const tenderedNum = cashTendered === '' ? grandTotal : Number(cashTendered);
  const changeReturn =
    paymentMethod === 'Cash' && tenderedNum > grandTotal ? tenderedNum - grandTotal : 0;
  const creditDue =
    paymentMethod === 'Credit'
      ? grandTotal
      : tenderedNum < grandTotal
      ? grandTotal - tenderedNum
      : 0;

  const selectedCustomerObj = customers.find((c) => c.id === selectedCustomerId);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    if (creditDue > 0 && !selectedCustomerId) {
      alert('Please select or register a Customer to issue a Credit / Partial payment bill.');
      return;
    }

    setSubmitting(true);

    const cartSnapshot = cart.map((c) => ({
      id: c.productId,
      productName: c.variant ? `${c.name} (${c.variant})` : c.name,
      quantity: Math.max(1, Number(c.quantity) || 1),
      unitPrice: c.price,
      subtotal: c.price * Math.max(1, Number(c.quantity) || 1)
    }));

    const effectivePaid = paymentMethod === 'Credit' ? 0 : Math.min(tenderedNum, grandTotal);

    try {
      const res = await api.post('/sales/invoices', {
        customerId: selectedCustomerId || null,
        customerName: selectedCustomerObj ? selectedCustomerObj.name : walkInName,
        discountAmount,
        taxAmount,
        paidAmount: effectivePaid,
        paymentMethod,
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: Math.max(1, Number(c.quantity) || 1)
        }))
      });

      const created = res.data.invoice || {};
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

      setReceiptInvoice({
        ...created,
        customerName: created.customerName || (selectedCustomerObj?.name || walkInName),
        subtotal,
        discountAmount,
        taxAmount,
        totalAmount: grandTotal,
        paidAmount: effectivePaid,
        creditDue,
        changeReturn,
        tenderedNum: paymentMethod === 'Cash' ? tenderedNum : effectivePaid,
        paymentMethod,
        createdAt: created.createdAt || new Date().toISOString(),
        cashierName: created.createdBy?.name || currentUser.name || 'Cashier',
        displayItems:
          created.items && created.items.length > 0
            ? created.items.map((it, idx) => ({
                id: it.id || idx,
                productName:
                  it.product?.name || cartSnapshot[idx]?.productName || `Item #${it.productId}`,
                quantity: it.quantity,
                unitPrice: Number(it.unitPrice),
                subtotal: Number(it.subtotal)
              }))
            : cartSnapshot
      });

      setCart([]);
      setSelectedCustomerId('');
      setWalkInName('Walk-in Customer');
      setDiscountInput('');
      setCashTendered('');
      setPaymentMethod('Cash');
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Invoice creation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const matchText =
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.color || '').toLowerCase().includes(q) ||
      (p.size || '').toLowerCase().includes(q);
    const matchCat = activeCategory === 'ALL' || String(p.categoryId) === String(activeCategory);
    return matchText && matchCat;
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
        {/* LEFT: INSTANT BARCODE SCANNER & PRODUCT CATALOG */}
        <div className="lg:col-span-7 space-y-4">
          {/* Dedicated Auto-Focus Barcode Scanner Bar */}
          <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
                <Barcode className="w-4 h-4 text-emerald-400" />
                Instant Barcode Scanner Mode (Press F2 Anytime)
              </span>
              <span className="text-[10px] text-slate-400">Auto-adds &amp; increments SKU</span>
            </div>

            <form onSubmit={handleBarcodeScanSubmit} className="flex gap-2">
              <input
                ref={barcodeInputRef}
                type="text"
                value={barcodeText}
                onChange={(e) => setBarcodeText(e.target.value)}
                placeholder="Scan Code-128 SKU barcode or type SKU + Enter..."
                className="flex-1 px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-400 font-mono text-xs font-bold outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                Scan / Add
              </button>
            </form>

            {scanFeedback && (
              <div
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                  scanFeedback.type === 'ok'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                }`}
              >
                {scanFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{scanFeedback.msg}</span>
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-bold text-slate-900 text-sm">
                Select Products ({filteredProducts.length})
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search by name, SKU, size, color..."
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:bg-white focus:border-blue-600"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100">
              <button
                onClick={() => setActiveCategory('ALL')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeCategory === 'ALL'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All ({products.length})
              </button>
              {categories.map((c) => {
                const count = products.filter((p) => p.categoryId === c.id).length;
                return (
                  <button
                    key={c.id}
                    onClick={() => setActiveCategory(c.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      String(activeCategory) === String(c.id)
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {c.name} ({count})
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
              {filteredProducts.map((p) => {
                const quickVal = cardQuantities[p.id] ?? '';
                return (
                  <div
                    key={p.id}
                    className={`p-4 rounded-xl border transition flex flex-col justify-between ${
                      p.currentStock > 0
                        ? 'border-slate-200 hover:border-blue-500 hover:bg-blue-50/20'
                        : 'border-slate-100 bg-slate-50 opacity-60'
                    }`}
                  >
                    <div
                      onClick={() => {
                        if (p.currentStock > 0) {
                          addToCart(p, quickVal || 1);
                          barcodeInputRef.current?.focus();
                        }
                      }}
                      className={p.currentStock > 0 ? 'cursor-pointer' : 'cursor-not-allowed'}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono text-slate-400">{p.sku}</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            p.currentStock > 0
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {p.currentStock} left
                        </span>
                      </div>
                      <h4 className="font-semibold text-slate-900 text-sm mt-1.5">{p.name}</h4>
                      {(p.size || p.color) && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          {[p.size && `Size: ${p.size}`, p.color].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-100">
                      <span className="font-bold text-blue-600 text-sm">
                        LKR {Number(p.sellingPrice).toLocaleString()}
                      </span>

                      {p.currentStock > 0 && (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            max={p.currentStock}
                            value={quickVal}
                            onChange={(e) =>
                              setCardQuantities((prev) => ({ ...prev, [p.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addToCart(p, quickVal || 1);
                                barcodeInputRef.current?.focus();
                              }
                            }}
                            placeholder="1"
                            className="w-14 px-2 py-1 text-center text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              addToCart(p, quickVal || 1);
                              barcodeInputRef.current?.focus();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: CURRENT POS BILL (CRM + DISCOUNTS + VAT + CASH CHANGE + CREDIT) */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleCheckout}
            className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 sticky top-6"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-900">Current POS Bill</h3>
              </div>
              <span className="text-xs font-semibold bg-blue-50 text-blue-600 px-2.5 py-1 rounded-full">
                {cart.length} items ({totalUnitsInCart} units)
              </span>
            </div>

            {/* Customer Selector (CRM or Walk-in) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Customer</label>
                <button
                  type="button"
                  onClick={() => setShowQuickCust(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" /> + New CRM Customer
                </button>
              </div>

              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
              >
                <option value="">Walk-in Customer (Cash / Immediate Pay)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}{' '}
                    {Number(c.creditBalance) > 0
                      ? `— Due: LKR ${Number(c.creditBalance).toLocaleString()}`
                      : ''}
                  </option>
                ))}
              </select>

              {!selectedCustomerId && (
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    required
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Walk-in Customer Name"
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              )}
            </div>

            {/* Cart Items List */}
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  Scan a barcode or select products on the left to build bill.
                </p>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.productId}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 text-xs">{item.name}</p>
                        <p className="text-[10px] text-slate-500">
                          LKR {item.price.toLocaleString()} × {item.quantity || 0}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.productId, (Number(item.quantity) || 1) - 1)
                          }
                          className="w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          max={item.maxStock}
                          value={item.quantity}
                          onChange={(e) => updateCartQuantity(item.productId, e.target.value)}
                          onBlur={() => normalizeCartQuantity(item.productId)}
                          className="w-14 py-0.5 text-center text-xs font-extrabold bg-white border border-slate-300 rounded-md"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.productId, (Number(item.quantity) || 0) + 1)
                          }
                          className="w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-bold text-slate-900 text-xs">
                        LKR {(item.price * (Number(item.quantity) || 0)).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Discount & Tax/VAT Controls */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Bill Discount
                </label>
                <div className="flex">
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value)}
                    className="px-2 py-1.5 bg-slate-100 border border-r-0 border-slate-200 rounded-l-lg text-xs font-bold"
                  >
                    <option value="LKR">LKR</option>
                    <option value="PERCENT">%</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-r-lg text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  VAT / Tax (%)
                </label>
                <select
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                >
                  <option value={0}>No Tax (0%)</option>
                  <option value={2.5}>SSCL (2.5%)</option>
                  <option value={18}>VAT (18%)</option>
                </select>
              </div>
            </div>

            {/* Payment Method & Cash Tendered / Change Calculator */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold"
                >
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Credit">Credit (Pay Later)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  {paymentMethod === 'Cash' ? 'Cash Given (LKR)' : 'Amount Paid Now'}
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={paymentMethod === 'Credit'}
                  value={paymentMethod === 'Credit' ? 0 : cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  placeholder={String(grandTotal)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50"
                />
              </div>
            </div>

            {/* Totals, Change & Credit Due Summary */}
            <div className="border-t border-slate-100 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal:</span>
                <span>LKR {subtotal.toLocaleString()}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Discount:</span>
                  <span>- LKR {discountAmount.toLocaleString()}</span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({taxRate}%):</span>
                  <span>+ LKR {taxAmount.toLocaleString()}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-base font-extrabold text-slate-900 pt-1.5 border-t border-slate-100">
                <span>Grand Total</span>
                <span className="text-blue-600">LKR {grandTotal.toLocaleString()}</span>
              </div>

              {changeReturn > 0 && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center text-emerald-800 font-extrabold">
                  <span>Balance / Change to Return:</span>
                  <span className="text-sm">LKR {changeReturn.toLocaleString()}</span>
                </div>
              )}

              {creditDue > 0 && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex justify-between items-center text-rose-700 font-extrabold">
                  <span>Credit Balance Due:</span>
                  <span className="text-sm">LKR {creditDue.toLocaleString()}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={cart.length === 0 || submitting}
                className="w-full mt-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2 text-sm disabled:opacity-50 cursor-pointer"
              >
                <Receipt className="w-4 h-4" />
                <span>{submitting ? 'Processing...' : 'Complete Sale & Print Bill'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* QUICK-ADD CRM CUSTOMER MODAL */}
      {showQuickCust && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Quick-Add CRM Customer</h3>
            <form onSubmit={handleQuickCreateCustomer} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Customer Name
                </label>
                <input
                  required
                  value={quickCust.name}
                  onChange={(e) => setQuickCust({ ...quickCust, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  value={quickCust.phone}
                  onChange={(e) => setQuickCust({ ...quickCust, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickCust(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-xl cursor-pointer"
                >
                  Save &amp; Select
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INSTANT PRINTABLE POS CUSTOMER RECEIPT MODAL */}
      {receiptInvoice && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-8 shadow-2xl space-y-5">
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2 rounded-xl text-xs font-semibold print:hidden">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Invoice generated &amp; stock updated!</span>
            </div>

            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <BlacweraLogo size={36} lightText={false} />
              <div className="text-right">
                <h3 className="text-base font-extrabold text-slate-900">TAX INVOICE / RECEIPT</h3>
                <p className="text-xs font-mono text-blue-600 font-bold mt-0.5">
                  {receiptInvoice.invoiceNumber}
                </p>
                <p className="text-[11px] text-slate-400">
                  {new Date(receiptInvoice.createdAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex justify-between text-xs bg-slate-50 p-3.5 rounded-xl">
              <div>
                <p className="text-slate-400">Billed To:</p>
                <p className="font-bold text-slate-900 text-sm">{receiptInvoice.customerName}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-400">Payment Mode:</p>
                <p className="font-bold text-slate-800">{receiptInvoice.paymentMethod}</p>
                <p className="text-[10px] text-slate-400">By {receiptInvoice.cashierName}</p>
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receiptInvoice.displayItems.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 font-medium text-slate-800">{item.productName}</td>
                    <td className="py-2 text-center">{item.quantity}</td>
                    <td className="py-2 text-right">{item.unitPrice.toLocaleString()}</td>
                    <td className="py-2 text-right font-semibold">
                      {item.subtotal.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-3 space-y-1 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal:</span>
                <span>LKR {Number(receiptInvoice.subtotal).toLocaleString()}</span>
              </div>
              {Number(receiptInvoice.discountAmount) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount:</span>
                  <span>- LKR {Number(receiptInvoice.discountAmount).toLocaleString()}</span>
                </div>
              )}
              {Number(receiptInvoice.taxAmount) > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax / VAT:</span>
                  <span>+ LKR {Number(receiptInvoice.taxAmount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between items-center text-base font-extrabold text-slate-900 pt-2 border-t border-slate-100">
                <span>Grand Total</span>
                <span className="text-blue-600">
                  LKR {Number(receiptInvoice.totalAmount).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-slate-600 pt-1">
                <span>Amount Paid:</span>
                <span className="font-bold">
                  LKR {Number(receiptInvoice.paidAmount).toLocaleString()}
                </span>
              </div>
              {Number(receiptInvoice.changeReturn) > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Change Returned:</span>
                  <span>LKR {Number(receiptInvoice.changeReturn).toLocaleString()}</span>
                </div>
              )}
              {Number(receiptInvoice.creditDue) > 0 && (
                <div className="flex justify-between text-rose-600 font-bold">
                  <span>Credit Balance Due:</span>
                  <span>LKR {Number(receiptInvoice.creditDue).toLocaleString()}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-2 print:hidden">
              <button
                onClick={() => {
                  setReceiptInvoice(null);
                  setTimeout(() => barcodeInputRef.current?.focus(), 150);
                }}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> New Sale
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}