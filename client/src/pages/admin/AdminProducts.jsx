import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../api/axios.js';
import { adminApi, catalogApi } from '../../api/services.js';
import { ProductImage } from '../../components/ProductImage.jsx';
import { formatINR } from '../../utils/formatINR.js';

function toPaise(rupeeStr) {
  const num = Number(rupeeStr);
  if (!Number.isFinite(num) || num <= 0) return NaN;
  return Math.round(num * 100);
}

function paiseToRupeeInput(paise) {
  if (paise === undefined || paise === null) return '';
  return String(Number(paise) / 100);
}

const EMPTY_PRODUCT_FORM = {
  title: '',
  slug: '',
  category_id: '',
  fulfillment_type: 'READY_TO_SHIP',
  lead_time_days: '2',
  base_price_inr: '',
  description: '',
  care_instructions: '',
  is_active: true,
  images: [],
};

const EMPTY_VARIANT_FORM = {
  sku: '',
  color: '',
  size: 'Standard',
  price_inr: '',
  stock_qty: '0',
};

export function AdminProducts() {
  const queryClient = useQueryClient();
  const [editingProduct, setEditingProduct] = useState(null); // null | 'new' | productObj
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [expandedProductId, setExpandedProductId] = useState(null);

  const [newVariantByProduct, setNewVariantByProduct] = useState({});
  const [editingVariant, setEditingVariant] = useState(null); // variantObj + price_inr
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [cloudinaryNotice, setCloudinaryNotice] = useState('');

  const { data: productsData, isLoading } = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: adminApi.listProducts,
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
  });

  const invalidateCatalog = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['product'] });
  };

  const saveProductMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? adminApi.updateProduct(id, payload) : adminApi.createProduct(payload),
    onSuccess: (_data, vars) => {
      invalidateCatalog();
      toast.success(vars.id ? 'Product updated' : 'Product created');
      setEditingProduct(null);
      setCloudinaryNotice('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Could not save product.')),
  });

  const softDeleteMutation = useMutation({
    mutationFn: (id) => adminApi.deleteProduct(id, false),
    onSuccess: () => {
      invalidateCatalog();
      toast.success('Product archived (soft-deleted)');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Could not archive product.')),
  });

  const reactivateMutation = useMutation({
    mutationFn: (id) => adminApi.updateProduct(id, { is_active: true }),
    onSuccess: () => {
      invalidateCatalog();
      toast.success('Product reactivated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Could not reactivate product.')),
  });

  const addVariantMutation = useMutation({
    mutationFn: ({ productId, payload }) => adminApi.createVariant(productId, payload),
    onSuccess: (_data, vars) => {
      invalidateCatalog();
      setNewVariantByProduct((prev) => ({ ...prev, [vars.productId]: { ...EMPTY_VARIANT_FORM } }));
      toast.success('Variant added');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Could not add variant.')),
  });

  const updateVariantMutation = useMutation({
    mutationFn: ({ variantId, payload }) => adminApi.updateVariant(variantId, payload),
    onSuccess: () => {
      invalidateCatalog();
      setEditingVariant(null);
      toast.success('Variant updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Could not update variant.')),
  });

  const deleteVariantMutation = useMutation({
    mutationFn: (variantId) => adminApi.deleteVariant(variantId),
    onSuccess: () => {
      invalidateCatalog();
      toast.success('Variant deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Could not delete variant.')),
  });

  function openNewProduct() {
    setProductForm({ ...EMPTY_PRODUCT_FORM, images: [] });
    setCloudinaryNotice('');
    setImageUrlInput('');
    setEditingProduct('new');
  }

  function openEditProduct(product) {
    setProductForm({
      title: product.title,
      slug: product.slug,
      category_id: product.category_id || '',
      fulfillment_type: product.fulfillment_type,
      lead_time_days: String(product.lead_time_days),
      base_price_inr: paiseToRupeeInput(product.base_price_paise),
      description: product.description,
      care_instructions: product.care_instructions || '',
      is_active: product.is_active,
      images: Array.isArray(product.images) ? [...product.images] : [],
    });
    setCloudinaryNotice('');
    setImageUrlInput('');
    setEditingProduct(product);
  }

  async function handleDirectCloudinaryUpload(fileList) {
    if (!fileList || fileList.length === 0) return;
    setIsUploading(true);
    setCloudinaryNotice('');

    try {
      const signParams = await adminApi.signUpload('chambal-knots/products');
      const isPlaceholder =
        !signParams.cloudName ||
        signParams.cloudName === 'placeholder' ||
        signParams.cloudName.includes('xxxx') ||
        signParams.apiKey === 'placeholder';

      if (isPlaceholder) {
        setCloudinaryNotice(
          'Cloudinary credentials are placeholders in local dev. Configure CLOUDINARY_* keys in server/.env for direct uploads, or paste an https:// image URL below.',
        );
        return;
      }

      const uploaded = [];
      for (const file of Array.from(fileList)) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('api_key', signParams.apiKey);
        formData.append('timestamp', String(signParams.timestamp));
        formData.append('signature', signParams.signature);
        formData.append('folder', signParams.folder);
        formData.append('allowed_formats', signParams.allowedFormats);

        const res = await fetch(
          `https://api.cloudinary.com/v1_1/${signParams.cloudName}/image/upload`,
          { method: 'POST', body: formData },
        );
        const json = await res.json();
        if (!res.ok || !json.secure_url) {
          throw new Error(json?.error?.message || 'Cloudinary upload failed');
        }
        uploaded.push({
          url: json.secure_url,
          public_id: json.public_id,
          alt: productForm.title || file.name,
        });
      }

      setProductForm((prev) => ({ ...prev, images: [...prev.images, ...uploaded] }));
      toast.success(`Uploaded ${uploaded.length} image(s)`);
    } catch (err) {
      toast.error(err.message || getApiErrorMessage(err, 'Image upload failed.'));
    } finally {
      setIsUploading(false);
    }
  }

  function handleAddImageUrl() {
    const trimmed = imageUrlInput.trim();
    if (!trimmed.startsWith('https://')) {
      toast.error('Image URL must start with https://');
      return;
    }
    setProductForm((prev) => ({
      ...prev,
      images: [...prev.images, { url: trimmed, alt: prev.title || 'Product photo' }],
    }));
    setImageUrlInput('');
  }

  function handleProductSubmit(e) {
    e.preventDefault();
    const basePricePaise = toPaise(productForm.base_price_inr);
    if (!Number.isInteger(basePricePaise)) {
      toast.error('Enter a valid base price in ₹.');
      return;
    }
    const leadDays = Number(productForm.lead_time_days);
    if (!Number.isInteger(leadDays) || leadDays < 1) {
      toast.error('Enter a valid lead time in days.');
      return;
    }

    const payload = {
      title: productForm.title.trim(),
      ...(productForm.slug.trim() ? { slug: productForm.slug.trim() } : {}),
      category_id: productForm.category_id || null,
      fulfillment_type: productForm.fulfillment_type,
      lead_time_days: leadDays,
      base_price_paise: basePricePaise,
      description: productForm.description.trim(),
      care_instructions: productForm.care_instructions.trim() || null,
      is_active: productForm.is_active,
      images: productForm.images,
    };

    saveProductMutation.mutate({
      id: editingProduct === 'new' ? null : editingProduct.id,
      payload,
    });
  }

  function handleAddVariant(e, productId) {
    e.preventDefault();
    const form = newVariantByProduct[productId] || EMPTY_VARIANT_FORM;
    const pricePaise = toPaise(form.price_inr);
    if (!Number.isInteger(pricePaise)) {
      toast.error('Enter a valid variant price in ₹.');
      return;
    }
    const stockQty = Number(form.stock_qty);
    if (!Number.isInteger(stockQty) || stockQty < 0) {
      toast.error('Stock quantity must be 0 or greater.');
      return;
    }

    addVariantMutation.mutate({
      productId,
      payload: {
        sku: form.sku.trim(),
        color: form.color.trim(),
        size: form.size.trim() || 'Standard',
        price_paise: pricePaise,
        stock_qty: stockQty,
      },
    });
  }

  function handleSaveVariantEdit(e) {
    e.preventDefault();
    const pricePaise = toPaise(editingVariant.price_inr);
    if (!Number.isInteger(pricePaise)) {
      toast.error('Enter a valid variant price in ₹.');
      return;
    }
    const stockQty = Number(editingVariant.stock_qty);
    if (!Number.isInteger(stockQty) || stockQty < 0) {
      toast.error('Stock quantity must be 0 or greater.');
      return;
    }

    updateVariantMutation.mutate({
      variantId: editingVariant.id,
      payload: {
        sku: editingVariant.sku.trim(),
        color: editingVariant.color.trim(),
        size: editingVariant.size.trim(),
        price_paise: pricePaise,
        stock_qty: stockQty,
      },
    });
  }

  const products = productsData?.products || [];
  const categories = categoriesData?.categories || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl font-bold text-charcoal">Products & Inventory</h2>
          <p className="text-xs text-charcoal-muted">
            {products.length} total product(s) including archived pieces
          </p>
        </div>
        <button type="button" onClick={openNewProduct} className="btn-primary px-5 py-2.5">
          <Plus className="h-4 w-4" />
          New Product
        </button>
      </div>

      {isLoading ? (
        <div className="card-surface p-8 text-center text-sm text-charcoal-muted">
          Loading catalog…
        </div>
      ) : (
        <div className="space-y-4">
          {products.map((product) => {
            const isExpanded = expandedProductId === product.id;
            const variants = product.variants || [];
            const newVar = newVariantByProduct[product.id] || EMPTY_VARIANT_FORM;

            return (
              <div
                key={product.id}
                className={`card-surface overflow-hidden ${
                  product.is_active ? '' : 'opacity-75 bg-parchment/40'
                }`}
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                    <ProductImage
                      image={product.images?.[0]}
                      title={product.title}
                      className="h-full w-full !p-2"
                      compact
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-2xl font-semibold text-charcoal">
                        {product.title}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          product.fulfillment_type === 'MADE_TO_ORDER'
                            ? 'bg-sage-soft text-sage-dark'
                            : 'bg-parchment text-charcoal'
                        }`}
                      >
                        {product.fulfillment_type === 'MADE_TO_ORDER' ? 'MTO' : 'RTS'}
                      </span>
                      {!product.is_active && (
                        <span className="rounded-full bg-charcoal/15 px-2.5 py-0.5 text-[10px] font-semibold text-charcoal">
                          Inactive
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-charcoal-muted">
                      {product.category?.name || 'Uncategorized'} · Base{' '}
                      {formatINR(product.base_price_paise)} · {variants.length} variant(s) ·{' '}
                      <code>{product.slug}</code>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditProduct(product)}
                      className="btn-secondary px-3.5 py-1.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    {product.is_active ? (
                      <button
                        type="button"
                        onClick={() => softDeleteMutation.mutate(product.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Archive
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => reactivateMutation.mutate(product.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-sage/30 bg-sage-soft px-3.5 py-1.5 text-xs font-medium text-sage-dark hover:bg-sage hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedProductId(isExpanded ? null : product.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-sand bg-white px-3 py-1.5 text-xs font-medium text-charcoal hover:border-terracotta"
                    >
                      Variants
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-sand bg-parchment/35 p-4">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-sand text-[10px] font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                          <tr>
                            <th className="py-2 pr-3">SKU</th>
                            <th className="py-2 pr-3">Color</th>
                            <th className="py-2 pr-3">Size</th>
                            <th className="py-2 pr-3">Price</th>
                            <th className="py-2 pr-3">Stock</th>
                            <th className="py-2 pr-3">Reserved (Locked)</th>
                            <th className="py-2 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sand/70">
                          {variants.map((v) => (
                            <tr key={v.id}>
                              <td className="py-2.5 pr-3">
                                <code>{v.sku}</code>
                              </td>
                              <td className="py-2.5 pr-3 font-medium text-charcoal">{v.color}</td>
                              <td className="py-2.5 pr-3">{v.size}</td>
                              <td className="py-2.5 pr-3 font-medium">
                                {formatINR(v.price_paise)}
                              </td>
                              <td className="py-2.5 pr-3">{v.stock_qty}</td>
                              <td className="py-2.5 pr-3">
                                <span
                                  className={`rounded-full px-2 py-0.5 font-medium ${
                                    v.reserved_qty > 0
                                      ? 'bg-terracotta-soft text-terracotta'
                                      : 'bg-white text-charcoal-muted'
                                  }`}
                                >
                                  {v.reserved_qty}
                                </span>
                              </td>
                              <td className="py-2.5 text-right">
                                <div className="inline-flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingVariant({
                                        ...v,
                                        price_inr: paiseToRupeeInput(v.price_paise),
                                      })
                                    }
                                    className="font-medium text-terracotta hover:underline"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={v.reserved_qty > 0}
                                    onClick={() => deleteVariantMutation.mutate(v.id)}
                                    className="font-medium text-red-700 hover:underline disabled:opacity-30"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Add Variant Inline Form */}
                    <form
                      onSubmit={(e) => handleAddVariant(e, product.id)}
                      className="mt-4 grid gap-2 border-t border-sand pt-4 sm:grid-cols-6"
                    >
                      <input
                        required
                        placeholder="SKU"
                        value={newVar.sku}
                        onChange={(e) =>
                          setNewVariantByProduct((p) => ({
                            ...p,
                            [product.id]: { ...newVar, sku: e.target.value },
                          }))
                        }
                        className="input-field py-1.5 text-xs"
                      />
                      <input
                        required
                        placeholder="Color"
                        value={newVar.color}
                        onChange={(e) =>
                          setNewVariantByProduct((p) => ({
                            ...p,
                            [product.id]: { ...newVar, color: e.target.value },
                          }))
                        }
                        className="input-field py-1.5 text-xs"
                      />
                      <input
                        required
                        placeholder="Size"
                        value={newVar.size}
                        onChange={(e) =>
                          setNewVariantByProduct((p) => ({
                            ...p,
                            [product.id]: { ...newVar, size: e.target.value },
                          }))
                        }
                        className="input-field py-1.5 text-xs"
                      />
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="1"
                        placeholder="Price (₹)"
                        value={newVar.price_inr}
                        onChange={(e) =>
                          setNewVariantByProduct((p) => ({
                            ...p,
                            [product.id]: { ...newVar, price_inr: e.target.value },
                          }))
                        }
                        className="input-field py-1.5 text-xs"
                      />
                      <input
                        required
                        type="number"
                        min="0"
                        placeholder="Stock"
                        value={newVar.stock_qty}
                        onChange={(e) =>
                          setNewVariantByProduct((p) => ({
                            ...p,
                            [product.id]: { ...newVar, stock_qty: e.target.value },
                          }))
                        }
                        className="input-field py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={addVariantMutation.isPending}
                        className="btn-primary whitespace-nowrap px-3 py-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0" />
                        Add Variant
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Product Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-charcoal/45 p-4 py-10 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-sand bg-linen p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-sand pb-3">
              <h2 className="font-display text-3xl font-bold text-charcoal">
                {editingProduct === 'new' ? 'Create Product' : `Edit ${editingProduct.title}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-full p-2 text-charcoal-muted hover:bg-parchment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Title *
                  </label>
                  <input
                    required
                    value={productForm.title}
                    onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Slug (optional auto-generated)
                  </label>
                  <input
                    value={productForm.slug}
                    onChange={(e) => setProductForm({ ...productForm, slug: e.target.value })}
                    className="input-field"
                    placeholder="e.g. terracotta-market-tote"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Category
                  </label>
                  <select
                    value={productForm.category_id}
                    onChange={(e) =>
                      setProductForm({ ...productForm, category_id: e.target.value })
                    }
                    className="input-field"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Fulfillment Type
                  </label>
                  <select
                    value={productForm.fulfillment_type}
                    onChange={(e) =>
                      setProductForm({ ...productForm, fulfillment_type: e.target.value })
                    }
                    className="input-field"
                  >
                    <option value="READY_TO_SHIP">Ready to Ship</option>
                    <option value="MADE_TO_ORDER">Made to Order</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Base Price (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={productForm.base_price_inr}
                    onChange={(e) =>
                      setProductForm({ ...productForm, base_price_inr: e.target.value })
                    }
                    className="input-field"
                    placeholder="1299"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Lead Time (Days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={productForm.lead_time_days}
                    onChange={(e) =>
                      setProductForm({ ...productForm, lead_time_days: e.target.value })
                    }
                    className="input-field"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-charcoal">
                    <input
                      type="checkbox"
                      checked={productForm.is_active}
                      onChange={(e) =>
                        setProductForm({ ...productForm, is_active: e.target.checked })
                      }
                      className="rounded border-sand text-terracotta"
                    />
                    Active (visible in storefront)
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                  Description *
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="input-field resize-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                  Care Instructions
                </label>
                <textarea
                  rows={2}
                  value={productForm.care_instructions}
                  onChange={(e) =>
                    setProductForm({ ...productForm, care_instructions: e.target.value })
                  }
                  className="input-field resize-none"
                />
              </div>

              {/* Direct Cloudinary Upload */}
              <div className="rounded-2xl border border-sand bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                    <ImagePlus className="h-4 w-4 text-terracotta" />
                    Product Images (Cloudinary Signed Upload)
                  </p>
                  <label className="btn-secondary cursor-pointer px-3 py-1.5 text-xs">
                    <Upload className="h-3.5 w-3.5" />
                    {isUploading ? 'Uploading…' : 'Upload Files'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={isUploading}
                      className="sr-only"
                      onChange={(e) => handleDirectCloudinaryUpload(e.target.files)}
                    />
                  </label>
                </div>

                {cloudinaryNotice && (
                  <p className="mt-3 rounded-xl bg-sage-soft px-3 py-2 text-xs text-sage-dark">
                    {cloudinaryNotice}
                  </p>
                )}

                <div className="mt-3 flex gap-2">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste an https:// image URL…"
                    className="input-field py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    Add URL
                  </button>
                </div>

                {productForm.images.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {productForm.images.map((img, idx) => (
                      <div
                        key={`${img.url}-${idx}`}
                        className="relative h-16 w-16 overflow-hidden rounded-xl border border-sand"
                      >
                        <img
                          src={img.url}
                          alt={img.alt || 'Product'}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setProductForm((prev) => ({
                              ...prev,
                              images: prev.images.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute right-0.5 top-0.5 rounded-full bg-charcoal/80 p-0.5 text-white"
                          aria-label="Remove image"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveProductMutation.isPending}
                  className="btn-primary"
                >
                  {saveProductMutation.isPending ? 'Saving…' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Variant Modal */}
      {editingVariant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-sand bg-linen p-6 shadow-xl">
            <h2 className="font-display text-2xl font-bold text-charcoal">Edit Variant</h2>
            <p className="mt-1 text-xs text-charcoal-muted">
              Reserved stock (read-only): <strong>{editingVariant.reserved_qty}</strong>
            </p>
            <form onSubmit={handleSaveVariantEdit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-charcoal-muted">SKU</label>
                <input
                  required
                  value={editingVariant.sku}
                  onChange={(e) => setEditingVariant({ ...editingVariant, sku: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Color
                  </label>
                  <input
                    required
                    value={editingVariant.color}
                    onChange={(e) =>
                      setEditingVariant({ ...editingVariant, color: e.target.value })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">Size</label>
                  <input
                    required
                    value={editingVariant.size}
                    onChange={(e) => setEditingVariant({ ...editingVariant, size: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Price (₹)
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={editingVariant.price_inr}
                    onChange={(e) =>
                      setEditingVariant({ ...editingVariant, price_inr: e.target.value })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Stock Qty
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={editingVariant.stock_qty}
                    onChange={(e) =>
                      setEditingVariant({ ...editingVariant, stock_qty: e.target.value })
                    }
                    className="input-field"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingVariant(null)}
                  className="btn-secondary px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateVariantMutation.isPending}
                  className="btn-primary px-5 py-2"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
