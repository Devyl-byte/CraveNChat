import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialTour, totalFor } from '../src/tour/tourData.js';
import { changeCart, intakeIssue, moveTourOrder, pickupWindows, placeTourOrder } from '../src/tour/tourOrders.js';

const now = Date.UTC(2026, 0, 1, 12);
const stock = state => state.menu.find(dish => dish.id === 'samosa').stock;
const place = (state = initialTour()) => placeTourOrder(changeCart(state, 'samosa', 1), { window: 30, note: ' Chutney on the side ' }, now);

test('reserves stock, snapshots prices and requires correct pickup verification', () => {
    const initial = initialTour();
    const placed = place(initial);
    assert.equal(stock(placed.state), stock(initial) - 1);
    assert.equal(placed.order.note, 'Chutney on the side');
    assert.equal(placed.order.pickupAt, now + 30 * 60000);
    assert.equal(totalFor(placed.order.items), 30);
    assert.deepEqual(placed.state.cart, {});
    const { id, code } = placed.order;
    assert.match(moveTourOrder(placed.state, id, 'prepare').error, /unavailable/);
    const accepted = moveTourOrder(placed.state, id, 'accept', {}, now).state;
    assert.match(moveTourOrder(accepted, id, 'cancel').error, /unavailable/);
    const preparing = moveTourOrder(accepted, id, 'prepare', {}, now).state;
    const delayed = moveTourOrder(preparing, id, 'delay', { minutes: 10, reason: 'Extra prep time' }, now).state;
    assert.equal(delayed.orders[0].pickupAt, now + 40 * 60000);
    const ready = moveTourOrder(delayed, id, 'ready', {}, now).state;
    assert.match(moveTourOrder(ready, id, 'collect', { code: '0000' }).error, /does not match/);
    const collected = moveTourOrder(ready, id, 'collect', { code }, now).state;
    assert.equal(collected.orders[0].status, 'collected');
    assert.equal(stock(collected), stock(initial) - 1);
    assert.equal(collected.orders[0].history.length, 6);
    assert.match(moveTourOrder(collected, id, 'collect', { code }).error, /unavailable/);
});

test('releases reservations exactly once when closed before prep', () => {
    const initial = initialTour();
    for (const [action, details] of [['cancel', {}], ['decline', { reason: 'Item unavailable' }]]) {
        const { state, order } = place(initial);
        const closed = moveTourOrder(state, order.id, action, details).state;
        assert.equal(stock(closed), stock(initial));
        assert.match(moveTourOrder(closed, order.id, action, details).error, /unavailable/);
    }
    const { state, order } = place(initial);
    const accepted = moveTourOrder(state, order.id, 'accept').state;
    const closed = moveTourOrder(accepted, order.id, 'staffCancel', { reason: 'Customer requested cancellation' }).state;
    assert.equal(stock(closed), stock(initial));
});

test('closing a ready no-show frees queue capacity and keeps consumed stock', () => {
    const initial = initialTour();
    const { state, order } = place({ ...initial, service: { ...initial.service, capacity: 3 } });
    const accepted = moveTourOrder(state, order.id, 'accept').state;
    const preparing = moveTourOrder(accepted, order.id, 'prepare').state;
    const ready = moveTourOrder(preparing, order.id, 'ready').state;
    assert.match(intakeIssue(ready), /queue is full/);
    const closed = moveTourOrder(ready, order.id, 'staffCancel', { reason: 'Order was not collected' }).state;
    assert.equal(intakeIssue(closed), '');
    assert.equal(stock(closed), stock(initial) - 1);
    assert.equal(closed.orders[0].status, 'cancelled');
});

test('intake and stock checks apply at checkout regardless of the cart', () => {
    const initial = initialTour();
    const bag = changeCart(initial, 'samosa', 1);
    const order = { window: 15 };
    assert.deepEqual(pickupWindows(initial.service), [15, 30, 45]);
    assert.match(placeTourOrder({ ...bag, holdReason: 'Maintenance' }, order).error, /Maintenance/);
    assert.match(placeTourOrder({ ...bag, service: { ...bag.service, accepting: false } }, order).error, /restaurant has paused/);
    assert.match(placeTourOrder({ ...bag, service: { ...bag.service, capacity: 2 } }, order).error, /queue is full/);
    assert.match(placeTourOrder(bag, { window: 999 }).error, /pickup window/);
    const emptyStock = { ...bag, menu: bag.menu.map(dish => dish.id === 'samosa' ? { ...dish, stock: 0 } : dish) };
    assert.equal(changeCart(emptyStock, 'samosa', 1), emptyStock);
    assert.match(placeTourOrder(emptyStock, order).error, /available stock/);
});
