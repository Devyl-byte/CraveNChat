import { isActive, ticketNumber } from './tourData.js';
import { changeCart, intakeIssue, moveTourOrder, pickupWindows, placeTourOrder } from './tourOrders.js';
import { actorById, canAccessOutlet, listingIssue, marketLog, minute, outletState, setCart, setOrder, setOutlet } from './marketData.js';

function error(text) {
    return { error: text };
}

export function orderIntake(state, outlet, heldId) {
    const scoped = outletState(state, outlet);
    const staffing = state.accounts.some(person => person.role === 'kitchen' && person.enabled && person.outletId === outlet.id)
        ? '' : 'This outlet is waiting for kitchen staff.';
    const windows = availableWindows(outlet).length ? '' : 'The next pickup window falls after closing time.';
    return listingIssue(outlet) || staffing || windows || intakeIssue({ ...scoped, orders: scoped.orders.filter(order => order.id !== heldId) });
}

export function availableWindows(outlet) {
    const [hour, minuteOfHour] = outlet.hours.closes.split(':').map(Number);
    const closing = hour * 60 + minuteOfHour;
    const minutesLeft = closing > 720 ? closing - 720 : closing + 720;
    return pickupWindows(outlet.service).filter(window => window < minutesLeft);
}

export function changeMarketCart(state, actorId, outletId, dishId, delta) {
    const actor = actorById(state, actorId);
    const outlet = state.outlets.find(item => item.id === outletId);
    if (actor?.role !== 'customer' || !canAccessOutlet(actor, outlet)) return state;
    if (heldFor(state, actorId, outletId)) return state;
    const scope = outletState(state, outlet, actor);
    const cart = changeCart(scope, dishId, delta).cart;
    return cart === scope.cart ? state : setCart(state, actorId, outletId, cart);
}

export function heldFor(state, actorId, outletId) {
    return state.orders.some(order => order.outletId === outletId && order.customerId === actorId && order.status === 'paymentPending');
}

export function setMarketAddOn(state, actorId, outletId, dishId, enabled) {
    const actor = actorById(state, actorId);
    const outlet = state.outlets.find(item => item.id === outletId);
    if (actor?.role !== 'customer' || !canAccessOutlet(actor, outlet) || heldFor(state, actorId, outletId) ||
        !state.carts[actorId]?.[outletId]?.[dishId] || !outlet.menu.some(dish => dish.id === dishId && dish.available && dish.addOn)) return state;
    const customer = state.addOns?.[actorId] ?? {};
    const choices = { ...customer[outletId], [dishId]: enabled };
    return { ...state, addOns: { ...state.addOns, [actorId]: { ...customer, [outletId]: choices } } };
}

export function startCheckout(state, actorId, outletId, fields, at = Date.now()) {
    const actor = actorById(state, actorId);
    const outlet = state.outlets.find(item => item.id === outletId);
    if (actor?.role !== 'customer' || !canAccessOutlet(actor, outlet)) return error('Choose an available outlet.');
    if (state.orders.some(order => order.customerId === actor.id && order.status === 'paymentPending')) {
        return error('Finish your current sample payment first.');
    }
    const blocked = orderIntake(state, outlet);
    if (blocked) return error(blocked);
    if (!availableWindows(outlet).includes(fields.window)) return error('Choose a pickup time before the outlet closes.');
    const result = placeTourOrder(outletState(state, outlet, actor), fields, at);
    if (result.error) return result;

    const prepaid = fields.method === 'prepaid';
    const choices = state.addOns?.[actorId]?.[outletId] ?? {};
    const items = result.order.items.map(item => {
        const addOn = choices[item.id] && outlet.menu.find(dish => dish.id === item.id)?.addOn;
        return addOn ? { ...item, price: (Math.round(item.price * 100) + Math.round(addOn.price * 100)) / 100, addOn: addOn.name } : item;
    });
    const order = {
        ...result.order, items, customerId: actor.id, outletId, campusId: outlet.campusId,
        status: prepaid ? 'paymentPending' : 'placed',
        payment: { method: prepaid ? 'prepaid' : 'counter', status: prepaid ? 'pending' : 'due' },
        intent: prepaid && ['meet', 'chat'].includes(fields.intent) ? fields.intent : '',
        reviewBy: prepaid ? null : at + outlet.service.reviewMinutes * minute,
        paymentBy: prepaid ? at + 3 * minute : null,
        history: prepaid ? [{ text: 'Stock reserved for payment', at }] : result.order.history,
    };
    let next = setOutlet(state, { ...outlet, menu: result.state.menu });
    next = { ...next, orders: [order, ...state.orders], nextId: result.state.nextId };
    if (!prepaid) next = setCart(next, actor.id, outletId, {});
    const message = prepaid ? 'Stock reserved. Complete the sample payment.' : result.message;
    return { state: marketLog(next, actor, message, at, outletId), message, order };
}

function releasePayment(state, order, at, reason, actor) {
    const outlet = state.outlets.find(item => item.id === order.outletId);
    const quantities = new Map(order.items.map(item => [item.id, item.quantity]));
    const menu = outlet.menu.map(dish => ({ ...dish, stock: dish.stock + (quantities.get(dish.id) ?? 0) }));
    const next = setOutlet({ ...state, orders: state.orders.filter(item => item.id !== order.id) }, { ...outlet, menu });
    return marketLog(next, actor, reason, at, outlet.id);
}

export function samplePayment(state, actorId, orderId, outcome, at = Date.now()) {
    const actor = actorById(state, actorId);
    const order = state.orders.find(item => item.id === orderId && item.customerId === actorId);
    if (actor?.role !== 'customer' || order?.status !== 'paymentPending') return error('This sample payment is already closed.');
    if (!['paid', 'failed', 'cancelled'].includes(outcome)) return error('Choose a sample payment outcome.');
    const outlet = state.outlets.find(item => item.id === order.outletId);
    const blocked = orderIntake(state, outlet, order.id);
    if (outcome !== 'paid' || order.paymentBy <= at || blocked) {
        const message = order.paymentBy <= at ? 'The reservation expired. Try checkout again.' :
            outcome === 'failed' ? 'Sample payment declined. Your bag is saved.' :
            outcome === 'cancelled' ? 'Sample payment cancelled. Your bag is saved.' : blocked;
        return { state: releasePayment(state, order, at, message, actor), message, order: null };
    }
    const message = 'Payment confirmed and order ' + ticketNumber(order.id) + ' sent to the kitchen.';
    const updated = {
        ...order, status: 'placed', paymentBy: null, reviewBy: at + outlet.service.reviewMinutes * minute,
        payment: { ...order.payment, status: 'paid' },
        history: [...order.history, { text: 'Prepaid order submitted', at }],
    };
    const next = setCart(setOrder(state, updated), actorId, outlet.id, {});
    return { state: marketLog(next, actor, message, at, outlet.id), message, order: updated };
}

export function marketOrderAction(state, actorId, orderId, action, details = {}, at = Date.now()) {
    const actor = actorById(state, actorId);
    const order = state.orders.find(item => item.id === orderId);
    const outlet = state.outlets.find(item => item.id === order?.outletId);
    const customer = actor?.role === 'customer' && action === 'cancel' && order?.customerId === actor.id;
    const kitchen = actor?.role === 'kitchen' && !['cancel', 'expire'].includes(action) && canAccessOutlet(actor, outlet);
    if (!order || !(customer || kitchen)) return error('This ticket belongs to another workspace.');
    if (action === 'collect' && order.payment.status === 'due' && !details.paidAtCounter) return error('Confirm that payment was received at the counter.');
    if (action === 'staffCancel' && details.reason === 'Order was not collected' && order.status === 'ready' && pickupDeadline(order, outlet) > at) {
        return error('The pickup grace period is still active.');
    }
    if (action === 'accept' && order.assignedTo && order.assignedTo !== actorId) return error('This ticket has been assigned to another kitchen staff member.');
    if (action === 'assign') {
        if (!isActive(order) || order.status === 'paymentPending') return error('Only open tickets can be assigned.');
        const member = actorById(state, details.assignee);
        if (member?.role !== 'kitchen' || !canAccessOutlet(member, outlet)) return error('Choose a staff member assigned to this outlet.');
        const message = ticketNumber(order.id) + ' assigned to ' + member.name + '.';
        return { state: marketLog(setOrder(state, { ...order, assignedTo: member.id }), actor, message, at, outlet.id), message };
    }

    const result = moveTourOrder(outletState(state, outlet, actor), orderId, action, details, at);
    if (result.error) return result;
    const updated = result.state.orders.find(item => item.id === order.id);
    const beforePrep = ['placed', 'accepted'].includes(order.status);
    if (['cancelled', 'declined'].includes(updated.status)) {
        const status = order.payment.status === 'due' ? 'void' : beforePrep ? 'refunded' : order.payment.status;
        updated.payment = { ...order.payment, status };
        if (status === 'refunded') updated.history = [...updated.history, { text: 'Sample refund recorded', at }];
    }
    if (action === 'accept') updated.assignedTo = order.assignedTo || actor.id;
    if (action === 'ready') updated.noShowAfter = Math.max(order.pickupAt, at) + (outlet.service.graceMinutes ?? 10) * minute;
    if (action === 'collect' && order.payment.status === 'due') updated.payment = { ...order.payment, status: 'paid' };
    const next = setOutlet(setOrder(state, updated), { ...outlet, menu: result.state.menu });
    return { state: marketLog(next, actor, result.message, at, outlet.id), message: result.message };
}

export function pickupDeadline(order, outlet) {
    return order.noShowAfter ?? (order.pickupAt + (outlet.service.graceMinutes ?? 10) * minute);
}

export function expireOrders(state, at = Date.now()) {
    let next = state;
    for (const order of state.orders) {
        if (order.status === 'paymentPending' && order.paymentBy <= at) {
            next = releasePayment(next, order, at, 'An unpaid checkout reservation expired.');
        }
        if (order.status === 'placed' && order.reviewBy && order.reviewBy <= at) {
            const outlet = next.outlets.find(item => item.id === order.outletId);
            const result = moveTourOrder(outletState(next, outlet), order.id, 'expire', {}, at);
            if (!result.error) {
                const declined = result.state.orders.find(item => item.id === order.id);
                declined.payment = { ...order.payment, status: order.payment.method === 'prepaid' ? 'refunded' : 'void' };
                if (declined.payment.status === 'refunded') declined.history = [...declined.history, { text: 'Sample refund recorded', at }];
                next = marketLog(setOutlet(setOrder(next, declined), { ...outlet, menu: result.state.menu }),
                    null, result.message, at, outlet.id);
            }
        }
    }
    return next;
}
