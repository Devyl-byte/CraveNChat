import { actorById, canAccessOutlet, campus, marketLog, newOutlet, setOutlet } from './marketData.js';
import { amount, isActive, totalFor } from './tourData.js';

const details = fields => ({
    name: fields.name?.trim().slice(0, 70),
    location: fields.location?.trim().slice(0, 140),
    pickup: fields.pickup?.trim().slice(0, 180),
    contact: fields.contact?.trim().slice(0, 80) ?? '',
});

export function saveListing(state, actorId, outletId, fields, at = Date.now()) {
    const actor = actorById(state, actorId);
    const outlet = state.outlets.find(item => item.id === outletId);
    const values = details(fields);
    if (actor?.role !== 'restaurant' || (outletId ? !canAccessOutlet(actor, outlet) : actor.kind !== 'owner')) {
        return { error: 'This listing belongs to another workspace.' };
    }
    if (!values.name || !values.location || !values.pickup) return { error: 'Enter an outlet name, location and pickup directions.' };
    if (!outletId && !values.contact) return { error: 'Enter a contact name for the listing review.' };
    if (outletId) {
        if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(fields.opens) || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(fields.closes) || fields.opens === fields.closes) {
            return { error: 'Set different opening and closing times.' };
        }
        const hours = { opens: fields.opens, closes: fields.closes, holiday: (fields.holiday ?? '').trim().slice(0, 120) };
        const message = 'Updated outlet details for ' + values.name + '.';
        return { state: marketLog(setOutlet(state, { ...outlet, ...values, hours }), actor, message, at, outlet.id), message };
    }
    const created = newOutlet({ id: crypto.randomUUID(), restaurantId: actor.restaurantId, ...values });
    const message = 'Submitted ' + created.name + ' for campus approval.';
    return { state: marketLog({ ...state, outlets: [...state.outlets, created] }, actor, message, at, created.id), message };
}

export function staffAction(state, actorId, outletId, action, fields, at = Date.now()) {
    const actor = actorById(state, actorId);
    const outlet = state.outlets.find(item => item.id === outletId);
    if (actor?.role !== 'restaurant' || !canAccessOutlet(actor, outlet)) return { error: 'Staff access belongs to this outlet’s management.' };
    let next;
    let message;
    if (action === 'add') {
        const name = fields.name?.trim().slice(0, 50);
        if (!name || !['kitchen', 'manager'].includes(fields.kind) || (fields.kind === 'manager' && actor.kind !== 'owner')) {
            return { error: 'Enter a name and choose a role you can assign.' };
        }
        const person = {
            id: crypto.randomUUID(), role: fields.kind === 'manager' ? 'restaurant' : 'kitchen',
            kind: fields.kind === 'manager' ? 'manager' : undefined, name, campusId: outlet.campusId, outletId, enabled: true,
        };
        next = [...state.accounts, person];
        message = 'Gave ' + name + ' access to ' + outlet.name + '.';
    } else {
        const person = state.accounts.find(item => item.id === fields.personId && item.outletId === outletId);
        if (!person || person.id === actorId || (person.role !== 'kitchen' && actor.kind !== 'owner')) {
            return { error: 'Choose a team member you can manage.' };
        }
        next = state.accounts.map(item => item.id === person.id ? { ...person, enabled: !person.enabled } : item);
        message = (person.enabled ? 'Removed' : 'Restored') + ' outlet access for ' + person.name + '.';
        if (person.enabled) state = { ...state, orders: state.orders.map(order => order.assignedTo === person.id ? { ...order, assignedTo: null } : order) };
    }
    return { state: marketLog({ ...state, accounts: next }, actor, message, at, outlet.id), message };
}

export function campusAction(state, actorId, action, fields, at = Date.now()) {
    const actor = actorById(state, actorId);
    const outlet = state.outlets.find(item => item.id === fields.outletId);
    const reason = fields.reason?.trim().slice(0, 120);
    if (actor?.role !== 'admin' || !['platform', 'operations'].includes(actor.kind) || actor.campusId !== campus.id) {
        return { error: 'This action requires campus operations access.' };
    }
    if (action === 'campusHold' || action === 'campusResume') {
        if (action === 'campusHold' && !reason) return { error: 'Enter a reason for the campus hold.' };
        const message = action === 'campusHold' ? 'Paused campus intake · ' + reason : 'Reopened campus intake.';
        return { state: marketLog({ ...state, holdReason: action === 'campusHold' ? reason : '' }, actor, message, at), message };
    }
    if (!canAccessOutlet(actor, outlet)) return { error: 'Choose an outlet in your campus.' };
    let updated;
    let message;
    if (action === 'approve' && outlet.listing === 'pending') {
        updated = { ...outlet, listing: 'active', hold: '' };
        message = 'Approved ' + outlet.name + '.';
    } else if (action === 'suspend' && outlet.listing === 'active' && reason) {
        updated = { ...outlet, listing: 'suspended', hold: reason };
        message = 'Suspended ' + outlet.name + ' · ' + reason;
    } else if (action === 'restore' && outlet.listing === 'suspended') {
        updated = { ...outlet, listing: 'active', hold: '' };
        message = 'Restored ' + outlet.name + '.';
    } else if (action === 'outletHold' && outlet.listing === 'active' && reason) {
        updated = { ...outlet, hold: reason };
        message = 'Paused intake at ' + outlet.name + ' · ' + reason;
    } else if (action === 'outletResume' && outlet.listing === 'active' && outlet.hold) {
        updated = { ...outlet, hold: '' };
        message = 'Lifted the intake hold at ' + outlet.name + '.';
    } else {
        return { error: 'Choose an available action and include a reason for holds or suspensions.' };
    }
    return { state: marketLog(setOutlet(state, updated), actor, message, at, outlet.id), message };
}

export function adminAccess(state, actorId, action, fields, at = Date.now()) {
    const actor = actorById(state, actorId);
    if (actor?.role !== 'admin' || actor.kind !== 'platform') return { error: 'Platform admin access is required.' };
    let next;
    let message;
    if (action === 'add') {
        const name = fields.name?.trim().slice(0, 50);
        if (!name || !['operations', 'support'].includes(fields.kind)) return { error: 'Enter a name and an admin assignment.' };
        next = [...state.accounts, { id: crypto.randomUUID(), role: 'admin', kind: fields.kind, name, campusId: campus.id, enabled: true }];
        message = 'Assigned campus admin access to ' + name + '.';
    } else {
        const person = state.accounts.find(item => item.id === fields.personId && item.role === 'admin' && item.kind !== 'platform');
        if (!person) return { error: 'Choose a campus admin.' };
        next = state.accounts.map(item => item.id === person.id ? { ...item, enabled: !person.enabled } : item);
        message = (person.enabled ? 'Removed' : 'Restored') + ' campus admin access for ' + person.name + '.';
        if (person.enabled) {
            state = {
                ...state,
                cases: state.cases.map(item => item.status === 'escalated' && item.assignedTo === person.id ? { ...item, assignedTo: null } : item),
                reports: state.reports.map(item => item.status === 'open' && item.assignedTo === person.id ? { ...item, assignedTo: null } : item),
            };
        }
    }
    return { state: marketLog({ ...state, accounts: next }, actor, message, at), message };
}

export function shiftTotals(state, outlet) {
    const settled = new Set((outlet.shifts ?? []).flatMap(shift => shift.orderIds));
    const orders = state.orders.filter(order => order.outletId === outlet.id && order.status === 'collected' &&
        order.payment.status === 'paid' && !settled.has(order.id));
    const total = method => orders.filter(order => order.payment.method === method).reduce((sum, order) => sum + Math.round(totalFor(order.items) * 100), 0) / 100;
    return { orderIds: orders.map(order => order.id), counter: total('counter'), prepaid: total('prepaid') };
}

export function closeShift(state, actorId, outletId, cash, at = Date.now()) {
    const actor = actorById(state, actorId);
    const outlet = state.outlets.find(item => item.id === outletId);
    if (actor?.role !== 'restaurant' || !canAccessOutlet(actor, outlet)) return { error: 'A manager for this outlet must close the shift.' };
    if (state.orders.some(order => order.outletId === outlet.id && isActive(order))) return { error: 'Finish the open tickets and payment reservations first.' };
    const counted = Number(cash);
    if (cash === '' || cash == null || !Number.isFinite(counted) || counted < 0 || counted > 999999) return { error: 'Enter the cash counted at the counter.' };
    const totals = shiftTotals(state, outlet);
    if (!outlet.service.accepting && !totals.orderIds.length && outlet.shifts?.length) return { error: 'This shift is already closed.' };
    const variance = (Math.round(counted * 100) - Math.round(totals.counter * 100)) / 100;
    const entry = { ...totals, id: crypto.randomUUID(), counted, variance, at, by: actor.name };
    const updated = { ...outlet, service: { ...outlet.service, accepting: false }, shifts: [entry, ...(outlet.shifts ?? [])] };
    const message = 'Closed the shift · expected ' + amount(totals.counter) + ' · counted ' + amount(counted) + '.';
    return { state: marketLog(setOutlet(state, updated), actor, message, at, outlet.id), message };
}
