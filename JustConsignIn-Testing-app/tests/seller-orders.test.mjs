import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanTracking, fulfillItem, itemShipping, loadOrders, shipByDate } from '../app/seller-orders.server.js';

const ITEM = { itemNumber: '6-003', dateSold: '2026-12-17', orderName: '#1001', details: {} };
const ORDER = {
  id: 'gid://shopify/Order/1',
  name: '#1001',
  cancelledAt: null,
  shippingAddress: { name: 'Pat Buyer', address1: '1 Main St', city: 'Toronto', provinceCode: 'ON', zip: 'M1M 1M1', country: 'Canada' },
  fulfillmentOrders: { nodes: [
    { id: 'gid://shopify/FulfillmentOrder/9', status: 'OPEN', lineItems: { nodes: [
      { id: 'gid://shopify/FulfillmentOrderLineItem/1', remainingQuantity: 1, lineItem: { id: 'L1', sku: 'OTHER-1' } },
      { id: 'gid://shopify/FulfillmentOrderLineItem/2', remainingQuantity: 1, lineItem: { id: 'L2', sku: '6-003' } },
    ] } },
  ] },
  fulfillments: [],
};

test('ship-by date adds the store days', () => {
  assert.equal(shipByDate('2026-12-17', 3), '2026-12-20');
  assert.equal(shipByDate('', 3), '');
});

test('item to ship shows the address and ship-by date, late after it', () => {
  const s = itemShipping(ITEM, ORDER, { shipWithinDays: 3, today: '2026-12-18' });
  assert.equal(s.status, 'to_ship');
  assert.equal(s.shipBy, '2026-12-20');
  assert.deepEqual(s.address, ['Pat Buyer', '1 Main St', 'Toronto ON M1M 1M1', 'Canada']);
  assert.equal(itemShipping(ITEM, ORDER, { shipWithinDays: 3, today: '2026-12-21' }).status, 'late');
});

test('no address when the app cannot read it', () => {
  const s = itemShipping(ITEM, { ...ORDER, shippingAddress: undefined }, { addressAllowed: false, today: '2026-12-18' });
  assert.equal(s.address, null);
  assert.equal(s.addressHidden, true);
});

test('shipped and cancelled come from the order', () => {
  const shipped = { ...ORDER, fulfillments: [{ status: 'SUCCESS', createdAt: '2026-12-18T10:00:00Z', trackingInfo: [{ company: 'Canada Post', number: '1234567890', url: 'https://t.example/1' }], fulfillmentLineItems: { nodes: [{ lineItem: { sku: '6-003' } }] } }] };
  const s = itemShipping(ITEM, shipped, {});
  assert.equal(s.status, 'shipped');
  assert.equal(s.tracking, '1234567890');
  assert.equal(s.shippedAt, '2026-12-18');
  assert.equal(s.address, null);
  const other = { ...ORDER, fulfillments: [{ status: 'SUCCESS', trackingInfo: [], fulfillmentLineItems: { nodes: [{ lineItem: { sku: 'OTHER-1' } }] } }] };
  assert.equal(itemShipping(ITEM, other, { today: '2026-12-18' }).status, 'to_ship');
  assert.equal(itemShipping(ITEM, { ...ORDER, cancelledAt: '2026-12-18' }, {}).status, 'cancelled');
});

test('tracking input is checked', () => {
  assert.match(cleanTracking({ carrier: '', tracking: '123456' }).problem, /carrier/);
  assert.match(cleanTracking({ carrier: 'Other', tracking: '123456' }).problem, /carrier name/);
  assert.match(cleanTracking({ carrier: 'UPS', tracking: '12' }).problem, /tracking/);
  assert.deepEqual(cleanTracking({ carrier: 'UPS', tracking: '1Z 999 AA1 0123456784' }), { carrier: 'UPS', tracking: '1Z999AA10123456784' });
  assert.deepEqual(cleanTracking({ carrier: 'Other', otherCarrier: 'Canpar', tracking: 'D123456' }), { carrier: 'Canpar', tracking: 'D123456' });
});

function mockAdmin(reply) {
  const calls = [];
  return {
    calls,
    graphql: async (query, { variables }) => {
      calls.push({ query, variables });
      return { json: async () => reply(query, variables, calls.length) };
    },
  };
}

test('marking shipped fulfills only the seller item and emails the buyer', async () => {
  const admin = mockAdmin(() => ({ data: { fulfillmentCreate: { fulfillment: { id: 'gid://shopify/Fulfillment/5', trackingInfo: [{ company: 'UPS', number: '1Z999', url: 'https://ups/1Z999' }] }, userErrors: [] } } }));
  const result = await fulfillItem(admin, ITEM, ORDER, { carrier: 'UPS', tracking: '1Z999' });
  const input = admin.calls[0].variables.fulfillment;
  assert.equal(input.notifyCustomer, true);
  assert.deepEqual(input.lineItemsByFulfillmentOrder, [{ fulfillmentOrderId: 'gid://shopify/FulfillmentOrder/9', fulfillmentOrderLineItems: [{ id: 'gid://shopify/FulfillmentOrderLineItem/2', quantity: 1 }] }]);
  assert.equal(result.trackingUrl, 'https://ups/1Z999');
  await assert.rejects(fulfillItem(admin, { ...ITEM, itemNumber: 'nope' }, ORDER, { carrier: 'UPS', tracking: '1Z999' }), /already marked shipped/);
});

test('missing permission gives a plain message', async () => {
  const admin = mockAdmin(() => ({ errors: [{ message: 'Access denied for fulfillmentCreate field.' }] }));
  await assert.rejects(fulfillItem(admin, ITEM, ORDER, { carrier: 'UPS', tracking: '1Z999' }), /has not turned on shipping/);
});

test('orders load without the address when addresses are not allowed', async () => {
  const admin = mockAdmin((query) => (query.includes('shippingAddress')
    ? { errors: [{ message: 'This app is not approved to access the Order object shippingAddress field.' }] }
    : { data: { nodes: [{ id: 'gid://shopify/Order/1', name: '#1001' }] } }));
  const { orders, addressAllowed } = await loadOrders(admin, ['gid://shopify/Order/1', 'bad']);
  assert.equal(addressAllowed, false);
  assert.equal(orders.get('gid://shopify/Order/1').name, '#1001');
});
