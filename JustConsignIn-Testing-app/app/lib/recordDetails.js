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
  // Checked against the store's own category list when someone applies.
  const categories = Array.isArray(source.categories)
    ? source.categories.map((entry) => String(entry || '').trim().slice(0, 60)).filter(Boolean).slice(0, 50)
    : [];
  return {
    payoutEmail: String(source.payoutEmail || '').trim().slice(0, 200),
    categories: [...new Set(categories)],
    categoryNote: String(source.categoryNote || '').trim().slice(0, 300),
    link: String(source.link || '').trim().slice(0, 300),
    instagram: String(source.instagram || '').trim().slice(0, 300),
    facebook: String(source.facebook || '').trim().slice(0, 300),
    otherSites: (Array.isArray(source.otherSites) ? source.otherSites : [])
      .map((entry) => String(entry || '').trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 5),
    agreedAt: String(source.agreedAt || ''),
  };
}

const URL_PATTERN = /^https?:\/\/[^\s/]+\.[^\s]+$/i;

// Turns what a seller typed into a link: a full link, a bare web address,
// or (for Instagram and Facebook) a username. Returns '' if it isn't one.
export function toProfileLink(kind, value) {
  let entry = String(value || '').trim();
  if (!entry) return '';
  const hosts = { instagram: 'instagram.com', facebook: 'facebook.com' };
  if (hosts[kind] && /^@?[A-Za-z0-9._-]+$/.test(entry) && !entry.includes(hosts[kind]) && !/\.(com|ca|net|org)$/i.test(entry)) {
    entry = `https://${hosts[kind]}/${entry.replace(/^@/, '')}`;
  }
  if (!/^https?:\/\//i.test(entry)) entry = `https://${entry}`;
  return URL_PATTERN.test(entry) ? entry : '';
}

// The package a seller-shipped item goes out in. Stored in cm and grams;
// shipping prices and labels are worked out from it.
export const PARCEL_TYPES = [
  { id: 'envelope', label: 'Padded envelope', lengthCm: 30, widthCm: 23, heightCm: 3 },
  { id: 'small', label: 'Small box', lengthCm: 25, widthCm: 20, heightCm: 10 },
  { id: 'medium', label: 'Medium box', lengthCm: 40, widthCm: 30, heightCm: 20 },
  { id: 'large', label: 'Large box', lengthCm: 60, widthCm: 40, heightCm: 40 },
  { id: 'custom', label: 'My own size' },
];
export const PARCEL_LIMITS = { maxSideCm: 200, minWeightG: 10, maxWeightG: 30000 };

// Shopify's weight units, and how to turn grams into each one.
export const WEIGHT_UNITS = {
  KILOGRAMS: { label: 'kg', grams: 1000, digits: 3 },
  GRAMS: { label: 'g', grams: 1, digits: 0 },
  POUNDS: { label: 'lb', grams: 453.59237, digits: 2 },
  OUNCES: { label: 'oz', grams: 28.349523125, digits: 1 },
};

export function weightUnitOf(unit) {
  return WEIGHT_UNITS[unit] ? unit : 'KILOGRAMS';
}

export function gramsToUnit(grams, unit) {
  const { grams: perUnit, digits } = WEIGHT_UNITS[weightUnitOf(unit)];
  const value = Number(grams) / perUnit;
  // Round up so shipping is never priced under the real weight.
  return Math.ceil(value * 10 ** digits - 1e-9) / 10 ** digits;
}

export function unitToGrams(value, unit) {
  return Number(value) * WEIGHT_UNITS[weightUnitOf(unit)].grams;
}

export function cleanParcel(value) {
  const source = value && typeof value === 'object' ? value : {};
  const number = (entry, digits) => {
    const parsed = Number(entry);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 10 ** digits) / 10 ** digits : 0;
  };
  return {
    type: PARCEL_TYPES.some((entry) => entry.id === source.type) ? source.type : '',
    lengthCm: number(source.lengthCm, 1),
    widthCm: number(source.widthCm, 1),
    heightCm: number(source.heightCm, 1),
    weightG: number(source.weightG, 0),
  };
}

// Why a parcel can't be shipped, or '' when it's fine.
export function parcelProblem(parcel) {
  const value = cleanParcel(parcel);
  if (!value.lengthCm || !value.widthCm || !value.heightCm) return 'Enter the package length, width and height.';
  if (Math.max(value.lengthCm, value.widthCm, value.heightCm) > PARCEL_LIMITS.maxSideCm) {
    return 'The package is too big to ship (longest side over 200 cm).';
  }
  if (!value.weightG) return 'Enter the package weight.';
  if (value.weightG < PARCEL_LIMITS.minWeightG) return 'The weight looks too low. Weigh it packed, in the box.';
  if (value.weightG > PARCEL_LIMITS.maxWeightG) return 'The package is too heavy to ship (over 30 kg).';
  return '';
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
    parcel: cleanParcel(null),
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
      parcel: cleanParcel(parsed.parcel),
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
    parcel: cleanParcel(value.parcel),
  });
}
