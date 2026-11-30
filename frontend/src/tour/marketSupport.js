import { actorById, canAccessOutlet, marketLog, setOrder } from './marketData.js';
import { isActive, ticketNumber } from './tourData.js';

export const caseCategories = ['Pickup question', 'Order change', 'Missing or incorrect item', 'Payment', 'Other'];

export function canSupport(actor, campusId) {
    return actor?.role === 'admin' && ['support', 'platform'].includes(actor.kind) && actor.campusId === campusId;
}

export function canDiscuss(state, actor, order, entry) {
    if (!order || order.campusId !== actor?.campusId) return false;
    if (actor.role === 'customer') return order.customerId === actor.id;
    if (actor.role === 'restaurant') return canAccessOutlet(actor, state.outlets.find(item => item.id === order.outletId));
    return canSupport(actor, order.campusId) && entry?.assignedTo === actor.id;
}

export function unreadCase(state, actorId, entry) {
    const last = entry?.messages.at(-1);
    return Boolean(last && last.authorId !== actorId && state.caseReads?.[actorId]?.[entry.orderId] !== last.id);
}

function setCase(state, entry) {
    return { ...state, cases: [entry, ...state.cases.filter(item => item.orderId !== entry.orderId)] };
}

function append(entry, authorId, text, at) {
    return { ...entry, messages: [...entry.messages, { id: crypto.randomUUID(), authorId, text, at }], changedAt: at };
}

export function caseAction(state, actorId, orderId, action, fields = {}, at = Date.now()) {
    const actor = actorById(state, actorId);
    const order = state.orders.find(item => item.id === orderId && item.status !== 'paymentPending');
    const entry = state.cases.find(item => item.orderId === orderId);
    const support = order && canSupport(actor, order.campusId);
    const allowed = canDiscuss(state, actor, order, entry);
    const ticket = ticketNumber(orderId);

    if (action === 'claim') {
        if (!support || entry?.status !== 'escalated' || entry.assignedTo) return { error: 'This case is unavailable or has been assigned.' };
        return { state: marketLog(setCase(state, { ...entry, assignedTo: actorId }), actor, 'Claimed support case for ' + ticket + '.', at, order.outletId), message: 'Case assigned to you.' };
    }
    if (!allowed) return { error: 'This order conversation belongs to another workspace.' };
    if (action === 'read') {
        if (!unreadCase(state, actorId, entry)) return { state };
        const caseReads = { ...state.caseReads, [actorId]: { ...state.caseReads?.[actorId], [orderId]: entry.messages.at(-1).id } };
        return { state: { ...state, caseReads } };
    }

    let next;
    let message;
    const text = fields.text?.trim();
    if (action === 'send') {
        if (!text || text.length > 500 || entry?.status === 'resolved') return { error: 'Enter a message up to 500 characters in an open conversation.' };
        if (!entry && (actor.role !== 'customer' || !caseCategories.includes(fields.category))) return { error: 'Choose a topic to start this conversation.' };
        next = setCase(state, append(entry ?? {
            orderId, customerId: order.customerId, outletId: order.outletId, campusId: order.campusId,
            category: fields.category, status: 'open', assignedTo: null, messages: [],
        }, actor.id, text, at));
        return { state: next, message: 'Message sent.' };
    }
    if (action === 'escalate' && entry?.status === 'open') {
        message = 'Escalated ' + ticket + ' to campus support.';
        next = setCase(state, { ...entry, status: 'escalated', changedAt: at });
    } else if (action === 'resolve' && text && text.length <= 500 &&
        ((entry?.status === 'open' && actor.role === 'restaurant') || (entry?.status === 'escalated' && support))) {
        message = 'Resolved support case for ' + ticket + '.';
        next = setCase(state, { ...append(entry, actor.id, text, at), status: 'resolved' });
    } else if (action === 'reopen' && entry?.status === 'resolved' && actor.role === 'customer') {
        message = 'Reopened support case for ' + ticket + '.';
        next = setCase(state, { ...entry, status: 'open', assignedTo: null, changedAt: at });
    } else if (action === 'refund' && entry?.status === 'escalated' && support &&
        !isActive(order) && order.payment.method === 'prepaid' && order.payment.status === 'paid') {
        message = 'Recorded a sample refund for ' + ticket + '.';
        next = setOrder(state, {
            ...order, payment: { ...order.payment, status: 'refunded' },
            history: [...order.history, { at, text: 'Sample refund recorded by support' }],
        });
        next = setCase(next, append(entry, actor.id, message, at));
    } else {
        return { error: 'That action is unavailable for this case.' };
    }
    return { state: marketLog(next, actor, message, at, order.outletId), message };
}

export function moderationAction(state, actorId, id, action, at = Date.now()) {
    const actor = actorById(state, actorId);
    const report = state.reports.find(item => item.id === id);
    if (!report || !canSupport(actor, report.campusId)) return { error: 'This report belongs to another workspace.' };
    let updated;
    let message;
    if (action === 'claim' && report.status === 'open' && !report.assignedTo) {
        updated = { ...report, assignedTo: actorId };
        message = 'Claimed a chat report.';
    } else if (report.assignedTo === actorId && (report.status === 'open' && ['hidden', 'dismissed'].includes(action) ||
            report.status === 'hidden' && action === 'restored')) {
        updated = { ...report, status: action, resolvedAt: at };
        message = { hidden: 'Hid a reported message.', dismissed: 'Dismissed a chat report.', restored: 'Restored a chat message.' }[action];
    } else {
        return { error: 'Claim the open report before reviewing it.' };
    }
    const next = { ...state, reports: state.reports.map(item => item.id === id ? updated : item) };
    const hidden = action === 'hidden';
    if (hidden || action === 'restored') {
        const mark = message => message.id === report.messageId ? { ...message, hidden } : message;
        if (report.source === 'connection') {
            next.connections = state.connections.map(item => item.id === report.connectionId ? { ...item, messages: item.messages.map(mark) } : item);
        } else {
            next.messages = state.messages.map(mark);
        }
    }
    return { state: marketLog(next, actor, message, at), message };
}
