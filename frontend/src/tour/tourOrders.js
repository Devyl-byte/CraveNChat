import { isActive, logActivity, pickupCode, statuses, ticketNumber } from './tourData.js';

const minute = 60000;
export const declineReasons = ['Item unavailable', 'Kitchen at capacity', 'Canteen closing'];
export const delayReasons = ['Kitchen running behind', 'Waiting on an item', 'Extra prep time'];
export const staffCancelReasons = ['Customer requested cancellation', 'Kitchen cannot fulfill the order'];
export const pickupCancelReasons = ['Order was not collected', ...staffCancelReasons];

export function cartLines(state) {
    return state.menu.filter(dish => state.cart[dish.id] > 0).map(dish => ({ ...dish, quantity: state.cart[dish.id] }));
}

export function pickupWindows(service) {
    return Array.from({ length: service.windows + 1 }, (_, index) => service.prepMinutes + index * service.intervalMinutes);
}

export function intakeIssue(state) {
    if (state.holdReason) return 'Service is on hold: ' + state.holdReason;
    if (!state.service.accepting) return 'The restaurant has paused new pickup orders.';
    if (state.orders.filter(isActive).length >= state.service.capacity) return 'The pickup queue is full. Try again once a ticket is closed.';
    return '';
}

export function changeCart(state, id, delta) {
    const dish = state.menu.find(item => item.id === id);
    if (!dish) return state;
    const previous = state.cart[id] ?? 0;
    if (delta > 0 && (!dish.available || previous >= Math.min(dish.stock, 20))) return state;
    const cart = { ...state.cart };
    if (previous + delta <= 0) delete cart[id];
    else cart[id] = previous + delta;
    return { ...state, cart };
}

function rejected(error) {
    return { error };
}

export function placeTourOrder(state, { window, note = '' }, at = Date.now()) {
    const blocked = intakeIssue(state);
    if (blocked) return rejected(blocked);
    const lines = cartLines(state);
    if (!lines.length) return rejected('Add a dish before placing an order.');
    if (!pickupWindows(state.service).includes(window)) return rejected('Choose an available pickup window.');
    if (lines.some(item => !item.available || item.quantity > item.stock)) {
        return rejected('Adjust the items in your bag to match available stock.');
    }
    const items = lines.map(({ id, name, price, quantity }) => ({ id, name, price, quantity }));
    const order = {
        id: state.nextId, source: 'customer', status: 'placed',
        items, note: note.trim().slice(0, 160), pickupAt: at + window * minute,
        code: pickupCode(state.nextId), history: [{ text: 'Order submitted', at }],
    };
    const reserved = new Map(items.map(item => [item.id, item.quantity]));
    const menu = state.menu.map(dish => ({ ...dish, stock: dish.stock - (reserved.get(dish.id) ?? 0) }));
    const message = 'Order ' + ticketNumber(order.id) + ' sent to the kitchen.';
    return {
        state: logActivity({ ...state, menu, cart: {}, orders: [order, ...state.orders], nextId: order.id + 1 }, 'Customer', message, at),
        message,
        order,
    };
}

const transitions = {
    accept: { from: ['placed'], to: 'accepted', actor: 'Kitchen' },
    decline: { from: ['placed'], to: 'declined', actor: 'Kitchen', release: true },
    expire: { from: ['placed'], to: 'declined', actor: 'System', release: true },
    cancel: { from: ['placed'], to: 'cancelled', actor: 'Customer', release: true },
    staffCancel: { from: ['accepted', 'preparing', 'ready'], to: 'cancelled', actor: 'Kitchen' },
    prepare: { from: ['accepted'], to: 'preparing', actor: 'Kitchen' },
    ready: { from: ['preparing'], to: 'ready', actor: 'Kitchen' },
    collect: { from: ['ready'], to: 'collected', actor: 'Kitchen' },
    delay: { from: ['accepted', 'preparing'], actor: 'Kitchen' },
};

export function moveTourOrder(state, id, action, details = {}, at = Date.now()) {
    const order = state.orders.find(ticket => ticket.id === id);
    const transition = transitions[action];
    if (!order || !transition?.from.includes(order.status)) return rejected('This action is unavailable for the current ticket status.');

    let changes = { status: transition.to ?? order.status };
    let event = statuses[changes.status];
    if (action === 'collect' && details.code?.trim() !== order.code) return rejected('Pickup code does not match. Ask the customer to check their order.');
    if (action === 'decline') {
        if (!declineReasons.includes(details.reason)) return rejected('Choose a reason to decline this order.');
        changes.reason = details.reason;
        event += ' · ' + details.reason;
    }
    if (action === 'expire') {
        changes.reason = 'Kitchen response timed out.';
        event += ' · Kitchen response timed out';
    }
    if (action === 'staffCancel') {
        const reasons = order.status === 'ready' ? pickupCancelReasons : staffCancelReasons;
        if (!reasons.includes(details.reason)) return rejected('Choose a reason to close the ticket.');
        changes.reason = details.reason;
        event += ' by Kitchen · ' + details.reason;
    }
    if (action === 'delay') {
        if (![5, 10, 15].includes(details.minutes) || !delayReasons.includes(details.reason)) {
            return rejected('Choose a delay and reason.');
        }
        changes = { ...changes, pickupAt: Math.max(order.pickupAt, at) + details.minutes * minute };
        event = 'Pickup delayed by ' + details.minutes + ' min · ' + details.reason;
    }

    const updated = { ...order, ...changes, history: [...order.history, { text: event, at }] };
    const orders = state.orders.map(ticket => ticket.id === id ? updated : ticket);
    const reserved = new Map(order.items.map(item => [item.id, item.quantity]));
    const release = transition.release || (action === 'staffCancel' && order.status === 'accepted');
    const menu = release
        ? state.menu.map(dish => ({ ...dish, stock: dish.stock + (reserved.get(dish.id) ?? 0) }))
        : state.menu;
    const message = ticketNumber(id) + ' · ' + event;
    return { state: logActivity({ ...state, orders, menu }, transition.actor, message, at), message };
}
