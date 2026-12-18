// The extra details stored as JSON inside the consignor and item
// "notes" fields. Shared by the admin app and the seller page on the
// storefront, so both read and write exactly the same shape.

// Seller statuses for people who sign up on the store's "Sell with us" page.
// Consignors the store adds itself have no seller status.
export const SELLER_STATUSES = ['pending', 'approved', 'declined', 'blocked'];

// Item statuses used only for items sellers post themselves, before the
// store approves them. Approved items become normal "Available" items.
export const SUBMITTED = 'Submitted';
export const DECLINED = 'Declined';

// What sellers can tick for "What do you sell?" on the sign-up form.
export const SELL_CATEGORIES = ['Clothing', 'Shoes', 'Sports memorabilia', 'Collectibles', 'Accessories', 'Other'];

// The sign-up answers that are not already consignor fields.
export function cleanSellerApplication(value) {
  const source = value && typeof value === 'object' ? value : {};
  const categories = Array.isArray(source.categories)
    ? source.categories.filter((entry) => SELL_CATEGORIES.includes(entry))
    : [];
  return {
    payoutEmail: String(source.payoutEmail || '').trim().slice(0, 200),
    categories: [...new Set(categories)],
    categoryNote: String(source.categoryNote || '').trim().slice(0, 300),
    link: String(source.link || '').trim().slice(0, 300),
    agreedAt: String(source.agreedAt || ''),
  };
}

export function isSellerSubmission(item) {
  return item?.status === SUBMITTED || item?.status === DECLINED;
}

export function parseConsignorDetails(rawValue) {
  const fallback = {
    notes: rawValue || '',
    address: '',
    city: '',
    province: '',
    postalCode: '',
    country: '',
    locationId: '',
    unsoldPreference: 'Please return',
    importKey: '',
    customerId: '',
    sellerStatus: '',
    sellerAppliedAt: '',
    sellerApplication: cleanSellerApplication(null),
  };
  if (!rawValue) return fallback;
  try {
    const parsed = JSON.parse(rawValue);
    if (parsed?.schema !== 'consignor-details-v1') return fallback;
    return {
      ...fallback,
      ...parsed,
      notes: parsed.notes || '',
      sellerApplication: cleanSellerApplication(parsed.sellerApplication),
    };
  } catch {
    return fallback;
  }
}

export function consignorDetails(value) {
  return JSON.stringify({
    schema: 'consignor-details-v1',
    notes: value.notes || '',
    address: value.address || '',
    city: value.city || '',
    province: value.province || '',
    postalCode: value.postalCode || '',
    country: value.country || '',
    locationId: value.locationId || '',
    unsoldPreference: value.unsoldPreference || 'Please return',
    importKey: value.importKey || '',
    customerId: value.customerId || '',
    sellerStatus: SELLER_STATUSES.includes(value.sellerStatus) ? value.sellerStatus : '',
    sellerAppliedAt: value.sellerAppliedAt || '',
    sellerApplication: cleanSellerApplication(value.sellerApplication),
  });
}

export function parseItemDetails(rawValue) {
  const fallback = {
    notes: rawValue || '',
    tags: [],
    vendor: '',
    brand: '',
    productDescription: '',
    shopifyTitle: '',
    shopifyPrice: null,
    shopifyCategoryId: '',
    shopifyCategoryName: '',
    seoTitle: '',
    seoDescription: '',
    publishOnline: false,
    payoutId: '',
    payoutDate: '',
    payoutMethod: '',
    payoutReference: '',
    payoutNote: '',
    payoutAmount: 0,
    payoutTotal: 0,
    payoutAdjustment: 0,
    saleSource: '',
    locationId: '',
    importKey: '',
    source: '',
    submittedAt: '',
    declineReason: '',
    sellerPhotoIds: [],
    shipsFrom: '',
  };
  if (!rawValue) return fallback;
  try {
    const parsed = JSON.parse(rawValue);
    if (parsed?.schema !== 'consignment-product-details-v1') return fallback;
    return {
      ...fallback,
      ...parsed,
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
      sellerPhotoIds: Array.isArray(parsed.sellerPhotoIds) ? parsed.sellerPhotoIds : [],
      notes: parsed.notes || '',
    };
  } catch {
    return fallback;
  }
}

export function itemDetails(value) {
  return JSON.stringify({
    schema: 'consignment-product-details-v1',
    notes: value.notes || '',
    tags: Array.isArray(value.tags)
      ? value.tags
      : String(value.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean),
    vendor: value.vendor || '',
    brand: value.brand || '',
    productDescription: value.productDescription || '',
    shopifyTitle: value.shopifyTitle || '',
    shopifyPrice: value.shopifyPrice === '' || value.shopifyPrice == null ? null : Number(value.shopifyPrice),
    shopifyCategoryId: value.shopifyCategoryId || '',
    shopifyCategoryName: value.shopifyCategoryName || '',
    sku: value.sku ?? value.itemNumber ?? '',
    weight: value.weight ?? '',
    weightUnit: value.weightUnit || 'KILOGRAMS',
    shopifyHandle: value.shopifyHandle || value.shopifyProductHandle || '',
    seoTitle: value.seoTitle || '',
    seoDescription: value.seoDescription || '',
    publishOnline: value.publishOnline === true,
    payoutId: value.payoutId || '',
    payoutDate: value.payoutDate || '',
    payoutMethod: value.payoutMethod || '',
    payoutReference: value.payoutReference || '',
    payoutNote: value.payoutNote || '',
    payoutAmount: Number(value.payoutAmount || 0),
    payoutTotal: Number(value.payoutTotal || 0),
    payoutAdjustment: Number(value.payoutAdjustment || 0),
    saleSource: value.saleSource || '',
    locationId: value.locationId || '',
    importKey: value.importKey || '',
    source: value.source || '',
    submittedAt: value.submittedAt || '',
    declineReason: value.declineReason || '',
    sellerPhotoIds: Array.isArray(value.sellerPhotoIds) ? value.sellerPhotoIds.filter(Boolean) : [],
    shipsFrom: value.shipsFrom || '',
  });
}
