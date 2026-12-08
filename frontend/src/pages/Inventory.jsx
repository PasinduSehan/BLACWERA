import { useState, useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import api from '../api/axios';
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  Printer,
  Tag,
  CheckCircle2,
  X,
  Layers,
  Barcode,
  SlidersHorizontal,
  Edit3
} from 'lucide-react';

// 100% Real Scannable ISO/IEC 15417 Code-128 Barcode Component using JsBarcode
function RealCode128Svg({ sku }) {
  const svgRef = useRef(null);
  const text = String(sku || 'SKU-001').trim();

  useEffect(() => {
    if (svgRef.current && text) {
      try {
        JsBarcode(svgRef.current, text, {
          format: 'CODE128',
          lineColor: '#000000',
          background: '#ffffff',
          width: 1.6,
          height: 38,
          displayValue: false,
          margin: 4
        });
      } catch (err) {
        console.error('Barcode render error:', err);
      }
    }
  }, [text]);

  return <svg ref={svgRef} className="mx-auto max-w-full" />;
}

export default function Inventory({ user }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Quick Filter & Search States
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL'); // ALL | IN_STOCK | LOW_STOCK | OUT_OF_STOCK
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  // Add Product Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProduct, setNewProduct] = useState({
    sku: '',
    name: '',
    brand: '',
    size: '',
    color: '',
    categoryId: '',
    costPrice: '',
    sellingPrice: '',
    reorderLevel: 5,
    initialStock: 0
  });

  // Edit Product Modal
  const [editProduct, setEditProduct] = useState(null);

  // Quick Stock Adjustment Modal
  const [adjustProduct, setAdjustProduct] = useState(null);
  const [adjustType, setAdjustType] = useState('IN'); // IN | OUT
  const [adjustQty, setAdjustQty] = useState(1);
  const [adjustRef, setAdjustRef] = useState('Manual Stock Audit');

  // Add Category Modal
  const [showCatModal, setShowCatModal] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Printable SKU / Barcode Label Modal
  const [labelProduct, setLabelProduct] = useState(null);
  const [labelCopies, setLabelCopies] = useState(4);
  const [includePriceOnLabel, setIncludePriceOnLabel] = useState(true);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadInventory = async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/inventory/products'),
        api.get('/inventory/categories')
      ]);
      const fetchedCats = catRes.data.categories || [];
      setProducts(prodRes.data.products || []);
      setCategories(fetchedCats);
      if (fetchedCats.length > 0 && !newProduct.categoryId) {
        setNewProduct((prev) => ({ ...prev, categoryId: fetchedCats[0].id }));
      }
    } catch (err) {
      console.error('Failed to load inventory:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(loadInventory);
  }, []);

  // Computed Stock Status Counts
  const outOfStockCount = products.filter((p) => Number(p.currentStock) === 0).length;
  const lowStockCount = products.filter(
    (p) => Number(p.currentStock) > 0 && Number(p.currentStock) <= Number(p.reorderLevel || 5)
  ).length;
  const inStockCount = products.filter(
    (p) => Number(p.currentStock) > Number(p.reorderLevel || 5)
  ).length;

  const totalRetailValue = products.reduce(
    (sum, p) => sum + Number(p.sellingPrice) * Number(p.currentStock || 0),
    0
  );

  // Apply Search + Stock Health Filter + Category Filter
  const filteredProducts = products.filter((p) => {
    const stock = Number(p.currentStock || 0);
    const reorder = Number(p.reorderLevel || 5);

    if (stockFilter === 'OUT_OF_STOCK' && stock !== 0) return false;
    if (stockFilter === 'LOW_STOCK' && !(stock > 0 && stock <= reorder)) return false;
    if (stockFilter === 'IN_STOCK' && !(stock > reorder)) return false;

    if (selectedCategory !== 'ALL' && p.categoryId !== selectedCategory) return false;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q) ||
      (p.category?.name || '').toLowerCase().includes(q)
    );
  });

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/products', {
        ...newProduct,
        costPrice: Number(newProduct.costPrice),
        sellingPrice: Number(newProduct.sellingPrice),
        reorderLevel: Number(newProduct.reorderLevel),
        initialStock: Number(newProduct.initialStock || 0)
      });
      showToast('Product added to catalog!');
      setShowAddModal(false);
      setNewProduct({
        sku: '',
        name: '',
        brand: '',
        size: '',
        color: '',
        categoryId: categories[0]?.id || '',
        costPrice: '',
        sellingPrice: '',
        reorderLevel: 5,
        initialStock: 0
      });
      loadInventory();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add product');
    }
  };

  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    if (!editProduct) return;
    try {
      await api.put(`/inventory/products/${editProduct.id}`, {
        name: editProduct.name,
        brand: editProduct.brand,
        size: editProduct.size,
        color: editProduct.color,
        categoryId: editProduct.categoryId,
        costPrice: Number(editProduct.costPrice),
        sellingPrice: Number(editProduct.sellingPrice),
        reorderLevel: Number(editProduct.reorderLevel)
      });
      showToast('Product details updated!');
      setEditProduct(null);
      loadInventory();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update product');
    }
  };

  const handleStockAdjustment = async (e) => {
    e.preventDefault();
    if (!adjustProduct || Number(adjustQty) <= 0) return;
    try {
      await api.post('/inventory/stock-adjust', {
        productId: adjustProduct.id,
        type: adjustType,
        quantity: Number(adjustQty),
        referenceNo: adjustRef || 'Manual Stock Adjustment'
      });
      showToast(
        adjustType === 'IN'
          ? `Added +${adjustQty} units to ${adjustProduct.name}`
          : `Deducted -${adjustQty} units from ${adjustProduct.name}`
      );
      setAdjustProduct(null);
      setAdjustQty(1);
      loadInventory();
    } catch (err) {
      alert(err.response?.data?.message || 'Stock adjustment failed');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      await api.post('/inventory/categories', { name: catName, description: catDesc });
      showToast('Category created!');
      setCatName('');
      setCatDesc('');
      setShowCatModal(false);
      loadInventory();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create category');
    }
  };

  const openBarcodeModal = (product) => {
    setLabelProduct(product);
    setLabelCopies(Math.min(Math.max(Number(product.currentStock) || 2, 1), 12));
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-semibold print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-400">Total Active SKUs</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{products.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Retail Value: <strong>LKR {totalRetailValue.toLocaleString()}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStockFilter(stockFilter === 'IN_STOCK' ? 'ALL' : 'IN_STOCK')}
          className={`text-left p-5 rounded-2xl border shadow-sm transition cursor-pointer ${
            stockFilter === 'IN_STOCK'
              ? 'bg-emerald-50 border-emerald-500'
              : 'bg-white border-slate-200/80 hover:border-emerald-300'
          }`}
        >
          <p className="text-[11px] font-bold uppercase text-emerald-600">Healthy Stock</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{inStockCount} Items</p>
          <p className="text-[11px] text-slate-500 mt-1">Above reorder threshold</p>
        </button>

        <button
          type="button"
          onClick={() => setStockFilter(stockFilter === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK')}
          className={`text-left p-5 rounded-2xl border shadow-sm transition cursor-pointer ${
            stockFilter === 'LOW_STOCK'
              ? 'bg-amber-50 border-amber-500'
              : 'bg-white border-slate-200/80 hover:border-amber-300'
          }`}
        >
          <p className="text-[11px] font-bold uppercase text-amber-600">Low Stock Warning</p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1">{lowStockCount} Items</p>
          <p className="text-[11px] text-amber-700/80 mt-1">Click to filter low stock</p>
        </button>

        <button
          type="button"
          onClick={() => setStockFilter(stockFilter === 'OUT_OF_STOCK' ? 'ALL' : 'OUT_OF_STOCK')}
          className={`text-left p-5 rounded-2xl border shadow-sm transition cursor-pointer ${
            stockFilter === 'OUT_OF_STOCK'
              ? 'bg-rose-50 border-rose-500'
              : 'bg-white border-slate-200/80 hover:border-rose-300'
          }`}
        >
          <p className="text-[11px] font-bold uppercase text-rose-600">Out of Stock (0 Qty)</p>
          <p className="text-2xl font-extrabold text-rose-700 mt-1">{outOfStockCount} Items</p>
          <p className="text-[11px] text-rose-700/80 mt-1">Click to filter zero stock</p>
        </button>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Product Name, SKU, or Brand..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          {/* Action Buttons */}
          {(user?.role === 'ADMIN' || user?.role === 'MANAGER') && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowCatModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-indigo-600" /> + New Category
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Product
              </button>
            </div>
          )}
        </div>

        {/* Quick Stock Status Pills + Category Selector */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All Products (${products.length})` },
              { id: 'LOW_STOCK', label: `Low Stock (${lowStockCount})` },
              { id: 'OUT_OF_STOCK', label: `Out of Stock (${outOfStockCount})` },
              { id: 'IN_STOCK', label: `In Stock (${inStockCount})` }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStockFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  stockFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Tag className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Product Catalog Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden print:hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <th className="py-3.5 px-5">Product &amp; Variant</th>
                <th className="py-3.5 px-4">SKU Code</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4 text-right">Cost Price</th>
                <th className="py-3.5 px-4 text-right">Selling Price</th>
                <th className="py-3.5 px-4 text-center">Stock Level</th>
                <th className="py-3.5 px-5 text-right">Actions &amp; Barcode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400">
                    Loading inventory catalog...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400">
                    No products match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const stock = Number(p.currentStock || 0);
                  const reorder = Number(p.reorderLevel || 5);
                  const isOut = stock === 0;
                  const isLow = stock > 0 && stock <= reorder;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-slate-900">{p.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {[p.brand, p.size, p.color].filter(Boolean).join(' • ') || 'Standard'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-600">{p.sku}</td>
                      <td className="py-3.5 px-4 text-slate-600 font-medium">
                        {p.category?.name || 'General'}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-500">
                        LKR {Number(p.costPrice).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        LKR {Number(p.sellingPrice).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-600">
                            <AlertTriangle className="w-3 h-3" /> 0 (Out of Stock)
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700">
                            <AlertTriangle className="w-3 h-3" /> {stock} left (Low)
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700">
                            {stock} in stock
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {(user?.role === 'ADMIN' || user?.role === 'MANAGER') && (
                            <>
                              <button
                                type="button"
                                onClick={() => setAdjustProduct(p)}
                                title="Adjust Stock Quantity"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold transition cursor-pointer"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" /> Stock
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditProduct({ ...p })}
                                title="Edit Price / Details"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Edit
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openBarcodeModal(p)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition cursor-pointer"
                          >
                            <Barcode className="w-3.5 h-3.5" /> Barcode
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PRINTABLE REAL CODE-128 BARCODE LABEL MODAL */}
      {labelProduct && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto print:shadow-none print:max-w-none print:p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 print:hidden">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Barcode className="w-5 h-5 text-blue-600" />
                  <span>Print Real Scannable Code-128 Labels</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {labelProduct.name} ({labelProduct.sku}) — Scannable with USB, Laser &amp; Phone Scanners
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs">
                  <label className="font-semibold text-slate-600">Copies:</label>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    value={labelCopies}
                    onChange={(e) =>
                      setLabelCopies(Math.min(Math.max(1, Number(e.target.value) || 1), 40))
                    }
                    className="w-16 px-2.5 py-1.5 border border-slate-200 rounded-lg font-bold text-center"
                  />
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePriceOnLabel}
                    onChange={(e) => setIncludePriceOnLabel(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  Show Price
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/70 print:bg-white print:border-none print:p-0 print:grid-cols-3">
              {Array.from({ length: labelCopies }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-dashed border-slate-300 rounded-lg p-3 text-center flex flex-col justify-between"
                >
                  <p className="text-[9px] font-extrabold tracking-widest uppercase text-slate-400">
                    BLACWERA
                  </p>
                  <p className="text-xs font-bold text-slate-900 truncate mt-0.5">
                    {labelProduct.name}
                  </p>
                  {(labelProduct.size || labelProduct.color) && (
                    <p className="text-[10px] text-slate-500">
                      {[labelProduct.size, labelProduct.color].filter(Boolean).join(' / ')}
                    </p>
                  )}

                  <div className="my-1.5">
                    <RealCode128Svg sku={labelProduct.sku} />
                    <p className="text-[11px] font-mono font-extrabold text-slate-800 tracking-wider mt-0.5">
                      {labelProduct.sku}
                    </p>
                  </div>

                  {includePriceOnLabel && (
                    <p className="text-xs font-extrabold text-slate-900 border-t border-slate-100 pt-1">
                      LKR {Number(labelProduct.sellingPrice).toLocaleString()}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setLabelProduct(null)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print {labelCopies} Label(s)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK STOCK ADJUSTMENT MODAL */}
      {adjustProduct && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Adjust Stock Level</h3>
              <button
                onClick={() => setAdjustProduct(null)}
                className="text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              <strong>{adjustProduct.name}</strong> (Current Stock:{' '}
              <strong>{adjustProduct.currentStock}</strong>)
            </p>

            <form onSubmit={handleStockAdjustment} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustType('IN')}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${
                    adjustType === 'IN'
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  + Add Stock (IN)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustType('OUT')}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${
                    adjustType === 'OUT'
                      ? 'bg-rose-50 border-rose-600 text-rose-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  - Remove Stock (OUT)
                </button>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Quantity *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Audit Note / Reference
                </label>
                <input
                  value={adjustRef}
                  onChange={(e) => setAdjustRef(e.target.value)}
                  placeholder="e.g., Physical stock count correction"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustProduct(null)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PRODUCT MODAL */}
      {editProduct && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Edit Product ({editProduct.sku})
              </h3>
              <button
                onClick={() => setEditProduct(null)}
                className="text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateProduct} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Product Name *</label>
                <input
                  required
                  value={editProduct.name}
                  onChange={(e) => setEditProduct({ ...editProduct, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Brand</label>
                  <input
                    value={editProduct.brand || ''}
                    onChange={(e) => setEditProduct({ ...editProduct, brand: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Size</label>
                  <input
                    value={editProduct.size || ''}
                    onChange={(e) => setEditProduct({ ...editProduct, size: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Color</label>
                  <input
                    value={editProduct.color || ''}
                    onChange={(e) => setEditProduct({ ...editProduct, color: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cost Price *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={editProduct.costPrice}
                    onChange={(e) => setEditProduct({ ...editProduct, costPrice: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Selling Price *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={editProduct.sellingPrice}
                    onChange={(e) =>
                      setEditProduct({ ...editProduct, sellingPrice: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reorder Alert</label>
                  <input
                    type="number"
                    min="0"
                    value={editProduct.reorderLevel}
                    onChange={(e) =>
                      setEditProduct({ ...editProduct, reorderLevel: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditProduct(null)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Update Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD PRODUCT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-600" /> Add New Product SKU
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">SKU Code *</label>
                  <input
                    required
                    value={newProduct.sku}
                    onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })}
                    placeholder="e.g., BW-TS-001"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category *</label>
                  <select
                    required
                    value={newProduct.categoryId}
                    onChange={(e) => setNewProduct({ ...newProduct, categoryId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Product Name *</label>
                <input
                  required
                  value={newProduct.name}
                  onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                  placeholder="e.g., Classic Cotton Polo Shirt"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Brand</label>
                  <input
                    value={newProduct.brand}
                    onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
                    placeholder="BLACWERA"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Size</label>
                  <input
                    value={newProduct.size}
                    onChange={(e) => setNewProduct({ ...newProduct, size: e.target.value })}
                    placeholder="L / XL"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Color</label>
                  <input
                    value={newProduct.color}
                    onChange={(e) => setNewProduct({ ...newProduct, color: e.target.value })}
                    placeholder="Navy Blue"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cost Price *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={newProduct.costPrice}
                    onChange={(e) => setNewProduct({ ...newProduct, costPrice: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Selling Price *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={newProduct.sellingPrice}
                    onChange={(e) => setNewProduct({ ...newProduct, sellingPrice: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Opening Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={newProduct.initialStock}
                    onChange={(e) => setNewProduct({ ...newProduct, initialStock: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reorder Alert</label>
                  <input
                    type="number"
                    min="0"
                    value={newProduct.reorderLevel}
                    onChange={(e) => setNewProduct({ ...newProduct, reorderLevel: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD CATEGORY MODAL */}
      {showCatModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Create Product Category</h3>
            <form onSubmit={handleCreateCategory} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category Name *</label>
                <input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g., Men's Formal Wear"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <input
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Optional notes"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-semibold cursor-pointer"
                >
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
