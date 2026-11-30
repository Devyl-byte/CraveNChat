import { actorById, marketLog, minute } from './marketData.js';
import { isActive } from './tourData.js';

const activeConnection = connection => ['offered', 'connected'].includes(connection.status);
const pending = order => order.intent && order.payment.method === 'prepaid' && order.payment.status === 'paid' && isActive(order);
const owned = (connection, actor) => connection?.people.includes(actor.id);
const blocked = (state, a, b) => state.blocks.some(pair => pair.includes(a) && pair.includes(b));

function updateConnection(state, connection) {
    return { ...state, connections: state.connections.map(item => item.id === connection.id ? connection : item) };
}

export function refreshConnections(state, at = Date.now()) {
    const orders = state.orders.map(order => pending(order) && order.pickupAt + 10 * minute <= at ? { ...order, intent: '' } : order);
    const ordersById = new Map(orders.map(order => [order.id, order]));
    const connections = state.connections.map(connection => {
        if (connection.status !== 'offered') return connection;
        const valid = connection.orderIds.every(id => {
            const order = ordersById.get(id);
            return order && pending(order);
        });
        return valid && connection.expiresAt > at ? connection : { ...connection, status: 'expired' };
    });
    let changed = orders.some((order, index) => order !== state.orders[index]) ||
        connections.some((connection, index) => connection !== state.connections[index]);
    const busy = new Set(connections.filter(activeConnection).flatMap(connection => connection.people));
    const attempted = new Set(connections.map(connection => connection.id));
    const candidates = orders.filter(pending).sort((a, b) => a.id - b.id);

    for (const order of candidates) {
        if (busy.has(order.customerId)) continue;
        const match = candidates.find(other => {
            const id = [order.id, other.id].sort((a, b) => a - b).join('-');
            return order.customerId !== other.customerId && order.campusId === other.campusId && order.intent === other.intent &&
                !busy.has(other.customerId) && !attempted.has(id) && !blocked(state, order.customerId, other.customerId) &&
                (order.intent === 'chat' || Math.abs(order.pickupAt - other.pickupAt) <= 15 * minute);
        });
        if (!match) continue;
        const id = [order.id, match.id].sort((a, b) => a - b).join('-');
        connections.push({
            id, campusId: order.campusId, people: [order.customerId, match.customerId], orderIds: [order.id, match.id],
            intent: order.intent, eta: Math.max(order.pickupAt, match.pickupAt),
            expiresAt: Math.min(order.pickupAt, match.pickupAt) + 10 * minute,
            status: 'offered', accepted: [], messages: [],
        });
        busy.add(order.customerId);
        busy.add(match.customerId);
        attempted.add(id);
        changed = true;
    }
    return changed ? { ...state, orders, connections } : state;
}

export function connectionAction(state, actorId, id, action, text, at = Date.now()) {
    state = refreshConnections(state, at);
    const actor = actorById(state, actorId);
    const connection = state.connections.find(item => item.id === id);
    if (actor?.role !== 'customer' || !owned(connection, actor)) return { error: 'This connection belongs to another customer.' };
    const peerId = connection.people.find(person => person !== actorId);
    if (action === 'accept' && connection.status === 'offered' && !connection.accepted.includes(actorId)) {
        const accepted = [...connection.accepted, actorId];
        const status = accepted.length === 2 ? 'connected' : 'offered';
        return { state: updateConnection(state, { ...connection, accepted, status }), message: status === 'connected' ? 'You’re connected.' : 'Invite accepted. Waiting for the other customer.' };
    }
    if (action === 'send' && connection.status === 'connected') {
        const body = text.trim();
        if (!body || body.length > 500) return { error: 'Write a message up to 500 characters.' };
        const messages = [...connection.messages, { id: crypto.randomUUID(), authorId: actor.id, body, at }];
        return { state: updateConnection(state, { ...connection, messages }), message: 'Message sent.' };
    }
    if (action === 'block' && !blocked(state, actorId, peerId)) {
        const next = { ...state, blocks: [...state.blocks, [actorId, peerId]] };
        return { state: refreshConnections(updateConnection(next, { ...connection, status: 'blocked' }), at), message: 'Customer blocked.' };
    }
    if ((action === 'skip' && connection.status === 'offered') || (action === 'leave' && connection.status === 'connected')) {
        return { state: refreshConnections(updateConnection(state, { ...connection, status: action === 'skip' ? 'skipped' : 'ended' }), at), message: action === 'skip' ? 'Invite skipped.' : 'Connection closed.' };
    }
    return { state, message: 'This invitation is already closed.' };
}

export function reportConnection(state, actorId, id, messageId, reason, at = Date.now()) {
    const actor = actorById(state, actorId);
    const connection = state.connections.find(item => item.id === id);
    const message = connection?.messages.find(item => item.id === messageId && item.authorId !== actorId);
    if (actor?.role !== 'customer' || !owned(connection, actor) || !message ||
        !['Spam', 'Harassment', 'Personal information', 'Other'].includes(reason) ||
        state.reports.some(report => report.messageId === messageId && report.reporterId === actorId)) {
        return { error: 'This message has already been reported or is unavailable.' };
    }
    const report = {
        id: crypto.randomUUID(), source: 'connection', campusId: actor.campusId, connectionId: id, messageId,
        authorId: message.authorId, reporterId: actorId, text: message.body, reason, status: 'open', at,
    };
    return { state: marketLog({ ...state, reports: [report, ...state.reports] }, actor, 'Reported a lunch-buddy message.', at), message: 'Report sent to campus support.' };
}

export function stopMatching(state, actorId, at = Date.now()) {
    const actor = actorById(state, actorId);
    if (actor?.role !== 'customer') return { error: 'This preference belongs to the customer.' };
    const orders = state.orders.map(order => order.customerId === actor.id && isActive(order) && order.intent ? { ...order, intent: '' } : order);
    return { state: refreshConnections({ ...state, orders }, at), message: 'You left the matching pool for your current orders.' };
}
