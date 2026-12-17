// "Sell with us": people sign up on the store, post their own items, the
// store approves each one, and the seller ships it themselves.
//
// The store's settings for it live in one merchant-owned shop metafield,
// like the consignment locations, so they survive an app reinstall.
// It is off until the store turns it on in Settings.

const NAMESPACE = 'justconsignin';
const KEY = 'seller_program';

export const SELLER_PROGRAM_DEFAULTS = {
  enabled: false,
  sellerShare: 75, // % of the sale price the seller gets
  shipWithinDays: 3,
  maxWaiting: 20, // items one seller can have waiting for approval
  terms: '',
};

export function parseSellerProgram(value) {
  if (!value) return { ...SELLER_PROGRAM_DEFAULTS };
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return cleanSellerProgram({ ...SELLER_PROGRAM_DEFAULTS, ...parsed });
  } catch {
    return { ...SELLER_PROGRAM_DEFAULTS };
  }
}

function wholeNumber(value, min, max, fallback) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function cleanSellerProgram(input = {}) {
  return {
    enabled: input.enabled === true || input.enabled === 'true',
    sellerShare: wholeNumber(input.sellerShare, 1, 100, SELLER_PROGRAM_DEFAULTS.sellerShare),
    shipWithinDays: wholeNumber(input.shipWithinDays, 1, 30, SELLER_PROGRAM_DEFAULTS.shipWithinDays),
    maxWaiting: wholeNumber(input.maxWaiting, 1, 100, SELLER_PROGRAM_DEFAULTS.maxWaiting),
    terms: String(input.terms || '').slice(0, 4000),
  };
}

const READ_QUERY = `#graphql
  query SellerProgram($namespace: String!, $key: String!) {
    shop {
      id
      primaryDomain { url }
      metafield(namespace: $namespace, key: $key) { value }
    }
  }
`;

const SAVE_MUTATION = `#graphql
  mutation SaveSellerProgram($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields { id }
      userErrors { field message }
    }
  }
`;

async function graphql(admin, query, variables) {
  const response = await admin.graphql(query, { variables });
  const json = await response.json();
  if (json.errors?.length) {
    throw new Error(json.errors.map((error) => error.message).join(', '));
  }
  return json.data;
}

export async function getSellerProgram(admin) {
  const data = await graphql(admin, READ_QUERY, { namespace: NAMESPACE, key: KEY });
  return {
    shopId: data.shop.id,
    storefrontUrl: data.shop.primaryDomain?.url || '',
    settings: parseSellerProgram(data.shop.metafield?.value),
  };
}

export async function saveSellerProgram(admin, shopId, input) {
  const settings = cleanSellerProgram(input);
  const data = await graphql(admin, SAVE_MUTATION, {
    metafields: [{
      ownerId: shopId,
      namespace: NAMESPACE,
      key: KEY,
      type: 'json',
      value: JSON.stringify(settings),
    }],
  });
  const errors = data.metafieldsSet?.userErrors || [];
  if (errors.length) {
    throw new Error(errors.map((error) => error.message).join(', '));
  }
  return settings;
}
