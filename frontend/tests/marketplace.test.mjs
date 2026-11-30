import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adminAccess, campusAction, closeShift, saveListing, shiftTotals, staffAction } from '../src/tour/marketAdmin.js';
import { actorById, canAccessOutlet, initialMarket, minute } from '../src/tour/marketData.js';
import { connectionAction, refreshConnections, reportConnection } from '../src/tour/marketConnections.js';
import { changeMarketCart, expireOrders, marketOrderAction, orderIntake, pickupDeadline, samplePayment, setMarketAddOn, startCheckout } from '../src/tour/marketOrders.js';
import { canDiscuss, caseAction, moderationAction, unreadCase } from '../src/tour/marketSupport.js';
import { totalFor } from '../src/tour/tourData.js';

const now = Date.UTC(2026, 0, 1, 12);
const outlet = (state, id) => state.outlets.find(shop => shop.id === id);
const stock = (state, id, dish) => outlet(state, id).menu.find(item => item.id === dish).stock;
const reserve = (state, actor, shop, dish, details = {}) =>
    startCheckout(changeMarketCart(state, actor, shop, dish, 1), actor, shop, { window: 15, method: 'prepaid', intent: 'meet', ...details }, now);
const prepay = (state, actor, shop, dish, details) => {
    const reserved = reserve(state, actor, shop, dish, details);
    return samplePayment(reserved.state, actor, reserved.order.id, 'paid', now);
};

test('sample prepayment reserves one outlet, fails safely and retries the saved bag', () => {
    const fresh = initialMarket();
    const draft = reserve(fresh, 'asha', 'canteen', 'samosa');
    assert.equal(draft.order.status, 'paymentPending');
    assert.equal(stock(draft.state, 'canteen', 'samosa'), 11);
    assert.equal(stock(draft.state, 'noodle', 'samosa'), 12);
    assert.equal(changeMarketCart(draft.state, 'asha', 'canteen', 'samosa', 1), draft.state);
    assert.match(marketOrderAction(draft.state, 'dev', draft.order.id, 'accept').error, /unavailable/);
    const failed = samplePayment(draft.state, 'asha', draft.order.id, 'failed', now).state;
    assert.equal(stock(failed, 'canteen', 'samosa'), 12);
    assert.equal(failed.carts.asha.canteen.samosa, 1);
    const hold = startCheckout(failed, 'asha', 'canteen', { window: 15, method: 'prepaid' }, now);
    const expired = expireOrders(hold.state, now + 3 * minute);
    assert.equal(stock(expired, 'canteen', 'samosa'), 12);
    assert.equal(expired.orders.some(order => order.id === hold.order.id), false);
});

test('the last portion stays reserved while another customer checks out', () => {
    const base = initialMarket();
    const current = outlet(base, 'canteen');
    current.menu = current.menu.map(dish => dish.id === 'samosa' ? { ...dish, stock: 1 } : dish);
    const firstCart = changeMarketCart(base, 'asha', 'canteen', 'samosa', 1);
    const both = changeMarketCart(firstCart, 'kabir', 'canteen', 'samosa', 1);
    const first = startCheckout(both, 'asha', 'canteen', { window: 15, method: 'prepaid' }, now);
    assert.equal(stock(first.state, 'canteen', 'samosa'), 0);
    assert.match(startCheckout(first.state, 'kabir', 'canteen', { window: 15, method: 'counter' }, now).error, /stock/);
});

test('prepaid ticket routes to its outlet, keeps add-on price and refunds on review timeout', () => {
    const base = changeMarketCart(initialMarket(), 'asha', 'noodle', 'noodles', 1);
    const added = setMarketAddOn(base, 'asha', 'noodle', 'noodles', true);
    const draft = startCheckout(added, 'asha', 'noodle', { window: 15, method: 'prepaid', intent: 'meet' }, now);
    const paid = samplePayment(draft.state, 'asha', draft.order.id, 'paid', now);
    assert.equal(totalFor(paid.order.items), 105);
    assert.equal(paid.order.items[0].addOn, 'Extra cheese');
    assert.match(marketOrderAction(paid.state, 'dev', paid.order.id, 'accept').error, /another workspace/);
    const expired = expireOrders(paid.state, now + 4 * minute);
    assert.equal(expired.orders.find(order => order.id === paid.order.id).payment.status, 'refunded');
    assert.equal(stock(expired, 'noodle', 'noodles'), 8);
    assert.equal(expireOrders(expired, now + 5 * minute), expired);
});

test('lunch buddies require paid opted-in orders, compatible windows and two acceptances', () => {
    const one = prepay(initialMarket(), 'asha', 'noodle', 'noodles');
    const incompatible = prepay(one.state, 'kabir', 'cafe', 'coffee', { window: 45 });
    assert.equal(refreshConnections(incompatible.state, now).connections.length, 0);
    const pending = reserve(one.state, 'kabir', 'cafe', 'coffee');
    assert.equal(refreshConnections(pending.state, now).connections.length, 0);
    const two = samplePayment(pending.state, 'kabir', pending.order.id, 'paid', now);
    const matched = refreshConnections(two.state, now);
    assert.equal(matched.connections.length, 1);
    const offer = matched.connections[0];
    const first = connectionAction(matched, 'asha', offer.id, 'accept', '', now).state;
    assert.equal(first.connections[0].status, 'offered');
    assert.match(connectionAction(first, 'meera', offer.id, 'accept', '', now).error, /another customer/);
    const second = connectionAction(first, 'kabir', offer.id, 'accept', '', now).state;
    const sent = connectionAction(second, 'asha', offer.id, 'send', 'Meet by the gate?', now).state;
    const reported = reportConnection(sent, 'kabir', offer.id, sent.connections[0].messages[0].id, 'Other', now).state;
    const claimed = moderationAction(reported, 'leena', reported.reports[0].id, 'claim', now).state;
    assert.match(moderationAction(claimed, 'om', claimed.reports[0].id, 'hidden', now).error, /claim/i);
    const hidden = moderationAction(claimed, 'leena', claimed.reports[0].id, 'hidden', now).state;
    assert.equal(hidden.connections[0].messages[0].hidden, true);
    const closed = connectionAction(hidden, 'asha', offer.id, 'block', '', now).state;
    assert.equal(closed.connections[0].status, 'blocked');
    const cancelled = marketOrderAction(matched, 'asha', one.order.id, 'cancel', {}, now).state;
    assert.equal(refreshConnections(cancelled, now).connections[0].status, 'expired');
});

test('outlet support threads are private and only one admin can claim a case', () => {
    const placed = prepay(initialMarket(), 'asha', 'noodle', 'noodles');
    const id = placed.order.id;
    const opened = caseAction(placed.state, 'asha', id, 'send', { category: 'Pickup question', text: 'Which counter?' }, now).state;
    assert.equal(canDiscuss(opened, actorById(opened, 'kabir'), placed.order, opened.cases[0]), false);
    assert.match(caseAction(opened, 'sana', id, 'send', { text: 'This is another restaurant' }, now).error, /another workspace/);
    assert.equal(unreadCase(opened, 'arjun', opened.cases[0]), true);
    const read = caseAction(opened, 'arjun', id, 'read', {}, now).state;
    assert.equal(unreadCase(read, 'arjun', read.cases[0]), false);
    const escalated = caseAction(read, 'arjun', id, 'escalate', {}, now).state;
    const claimed = caseAction(escalated, 'leena', id, 'claim', {}, now).state;
    assert.match(caseAction(claimed, 'om', id, 'claim', {}, now).error, /assigned/);
    assert.match(caseAction(claimed, 'priya', id, 'send', { text: 'Operation admin' }, now).error, /another workspace/);
    const reassigned = adminAccess(claimed, 'tara', 'toggle', { personId: 'leena' }, now).state;
    assert.equal(reassigned.cases[0].assignedTo, null);
    const resolution = caseAction(caseAction(reassigned, 'om', id, 'claim', {}, now).state, 'om', id, 'resolve', { text: 'Resolved' }, now).state;
    assert.equal(resolution.cases[0].status, 'resolved');
});

test('campus operations approve a listing, holds are scoped, and staff are assigned to one outlet', () => {
    const initial = initialMarket();
    const filed = saveListing(initial, 'sana', null, { name: 'New location', location: 'Gate', pickup: 'Counter', contact: 'Sana' }, now).state;
    const listing = filed.outlets.at(-1);
    assert.equal(canAccessOutlet(actorById(filed, 'asha'), listing), false);
    assert.match(campusAction(filed, 'leena', 'approve', { outletId: listing.id }, now).error, /operations/);
    const approved = campusAction(filed, 'priya', 'approve', { outletId: listing.id }, now).state;
    assert.equal(canAccessOutlet(actorById(approved, 'asha'), outlet(approved, listing.id)), true);
    assert.match(orderIntake(approved, outlet(approved, listing.id)), /waiting for kitchen staff/);
    const team = staffAction(approved, 'sana', listing.id, 'add', { name: 'Jay', kind: 'kitchen' }, now).state;
    assert.equal(orderIntake(team, outlet(team, listing.id)), '');
    assert.deepEqual(team.outlets.filter(shop => canAccessOutlet(team.accounts.at(-1), shop)).map(shop => shop.id), [listing.id]);
    const paused = campusAction(team, 'varun', 'outletHold', { outletId: 'noodle', reason: 'Counter maintenance' }, now).state;
    assert.match(orderIntake(paused, outlet(paused, 'noodle')), /maintenance/);
    assert.equal(orderIntake(paused, outlet(paused, 'cafe')), '');
});

test('counter collection verifies both code and receipt, with independent kitchen assignment', () => {
    const placed = reserve(initialMarket(), 'meera', 'canteen', 'samosa', { method: 'counter' });
    const id = placed.order.id;
    const assigned = marketOrderAction(placed.state, 'dev', id, 'assign', { assignee: 'nisha' }, now).state;
    assert.match(marketOrderAction(assigned, 'dev', id, 'accept', {}, now).error, /assigned/);
    const accepted = marketOrderAction(assigned, 'nisha', id, 'accept', {}, now).state;
    const preparing = marketOrderAction(accepted, 'nisha', id, 'prepare', {}, now).state;
    const ready = marketOrderAction(preparing, 'nisha', id, 'ready', {}, now).state;
    const deadline = pickupDeadline(ready.orders.find(order => order.id === id), outlet(ready, 'canteen'));
    const noShow = { reason: 'Order was not collected' };
    assert.match(marketOrderAction(ready, 'nisha', id, 'staffCancel', noShow, deadline - 1).error, /grace period/);
    assert.equal(marketOrderAction(ready, 'nisha', id, 'staffCancel', noShow, deadline).state.orders[0].status, 'cancelled');
    assert.match(marketOrderAction(ready, 'nisha', id, 'collect', { code: placed.order.code }, now).error, /payment/);
    const collected = marketOrderAction(ready, 'nisha', id, 'collect', { code: placed.order.code, paidAtCounter: true }, now).state;
    assert.equal(collected.orders.find(order => order.id === id).payment.status, 'paid');
});

test('an outlet lead reconciles counter receipts once and closes intake for its shift', () => {
    const placed = reserve(initialMarket(), 'asha', 'noodle', 'noodles', { method: 'counter' });
    assert.match(closeShift(placed.state, 'arjun', 'noodle', '0', now).error, /open tickets/);
    let state = placed.state;
    for (const action of ['accept', 'prepare', 'ready', 'collect']) {
        state = marketOrderAction(state, 'riya', placed.order.id, action, { code: placed.order.code, paidAtCounter: true }, now).state;
    }
    assert.equal(shiftTotals(state, outlet(state, 'noodle')).counter, 85);
    assert.match(closeShift(state, 'anika', 'noodle', '85', now).error, /manager/);
    const closed = closeShift(state, 'arjun', 'noodle', '82', now).state;
    assert.equal(outlet(closed, 'noodle').shifts[0].variance, -3);
    assert.equal(shiftTotals(closed, outlet(closed, 'noodle')).counter, 0);
    assert.match(orderIntake(closed, outlet(closed, 'noodle')), /paused/);
    assert.equal(orderIntake(closed, outlet(closed, 'cafe')), '');
});
