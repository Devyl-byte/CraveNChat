import { initialTour, readTour } from './tourData.js';

const storageKey = 'cravenchat-market-v1';
export const campus = { id: 'north-campus', name: 'North Campus' };
export const minute = 60000;

const previewCustomerName = 'RNA';

const accounts = [
    { id: 'asha', name: previewCustomerName, role: 'customer' },
    { id: 'kabir', name: 'Kabir', role: 'customer' },
    { id: 'meera', name: 'Meera', role: 'customer' },
    { id: 'dev', name: 'Dev', role: 'kitchen', outletId: 'canteen' },
    { id: 'nisha', name: 'Nisha', role: 'kitchen', outletId: 'canteen' },
    { id: 'riya', name: 'Riya', role: 'kitchen', outletId: 'noodle' },
    { id: 'mohan', name: 'Mohan', role: 'kitchen', outletId: 'cafe' },
    { id: 'isha', name: 'Isha', role: 'kitchen', outletId: 'library-cafe' },
    { id: 'lata', name: 'Lata', role: 'kitchen', outletId: 'cafe-sports' },
    { id: 'anika', name: 'Anika', role: 'restaurant', kind: 'owner', restaurantId: 'college-food' },
    { id: 'neel', name: 'Neel', role: 'restaurant', kind: 'manager', outletId: 'canteen' },
    { id: 'arjun', name: 'Arjun', role: 'restaurant', kind: 'owner', restaurantId: 'noodle-corner' },
    { id: 'sana', name: 'Sana', role: 'restaurant', kind: 'owner', restaurantId: 'campus-cafe' },
    { id: 'aadi', name: 'Aadi', role: 'restaurant', kind: 'manager', outletId: 'cafe' },
    { id: 'priya', name: 'Priya', role: 'admin', kind: 'operations' },
    { id: 'varun', name: 'Varun', role: 'admin', kind: 'operations' },
    { id: 'leena', name: 'Leena', role: 'admin', kind: 'support' },
    { id: 'om', name: 'Om', role: 'admin', kind: 'support' },
    { id: 'tara', name: 'Tara', role: 'admin', kind: 'platform' },
];

export const accountKinds = {
    owner: 'Owner', manager: 'Outlet manager', operations: 'Campus operations',
    support: 'Campus support', platform: 'Platform admin',
};

export const businesses = {
    'college-food': 'College Food Co.',
    'noodle-corner': 'Noodle Corner',
    'campus-cafe': 'Campus Café',
};

export const buddyIntents = { chat: 'Chat while waiting', meet: 'Meet for lunch' };
export const paymentLabels = { pending: 'Awaiting payment', due: 'Pay at pickup', paid: 'Paid', refunded: 'Refunded', void: 'Voided' };

export function newOutlet(fields) {
    return {
        campusId: campus.id, menu: [], listing: 'pending', hold: '', contact: '',
        hours: { opens: '08:00', closes: '21:00', holiday: '' },
        service: { accepting: true, prepMinutes: 15, intervalMinutes: 15, windows: 2, capacity: 10, reviewMinutes: 4, graceMinutes: 10 },
        ...fields,
    };
}

function seedOutlets(base) {
    const [samosa, noodles, coffee] = initialTour().menu;
    const dishes = (...items) => items.map(dish => ({ ...dish }));
    return [
        newOutlet({
            id: 'canteen', restaurantId: 'college-food', name: 'Campus Canteen', location: 'Inside campus · Student Centre',
            pickup: 'Collect at the marked pickup counter beside the main entrance.', listing: 'active',
            menu: base.menu, service: { ...newOutlet({}).service, ...base.service },
        }),
        newOutlet({
            id: 'noodle', restaurantId: 'noodle-corner', name: 'Noodle Corner', location: 'East Gate · Across from the bus stop',
            pickup: 'Show your pickup code at the counter to the right of the entrance.', listing: 'active',
            menu: dishes({ ...noodles, name: 'Chilli Cheese Noodles', price: 85, addOn: { name: 'Extra cheese', price: 20 } }, { ...samosa, price: 35 }),
        }),
        newOutlet({
            id: 'cafe', restaurantId: 'campus-cafe', name: 'Campus Café', location: 'Main Gate · College Road',
            pickup: 'Collect from the takeaway shelf next to the till.', listing: 'active',
            menu: dishes({ ...coffee, name: 'Iced Mocha', price: 95 }, { ...samosa, name: 'Café Samosas', price: 45 }),
        }),
        newOutlet({
            id: 'library-cafe', restaurantId: 'campus-cafe', name: 'Campus Café · Library', location: 'Library Lane · Beside the bookshop',
            pickup: 'Use the small side window facing the library.', listing: 'active',
            menu: dishes({ ...coffee, price: 65 }),
        }),
        newOutlet({
            id: 'cafe-sports', restaurantId: 'campus-cafe', name: 'Campus Café · Sports Gate', location: 'Sports Gate · South entrance',
            pickup: 'Use the window beside the sports gate.',
            menu: dishes({ ...coffee, price: 75 }),
        }),
    ];
}

export function initialMarket(base = initialTour()) {
    return {
        version: 1,
        accounts: accounts.map(account => ({ ...account, campusId: campus.id, enabled: true })),
        outlets: seedOutlets(base),
        orders: base.orders.map(order => ({
            ...order, outletId: 'canteen', campusId: campus.id,
            pickupAt: order.source === 'sample' && order.status === 'ready' ? order.history.at(-1).at - 15 * minute : order.pickupAt,
            customerId: order.source === 'customer' ? 'asha' : null,
            payment: { method: 'counter', status: order.status === 'collected' ? 'paid' : ['declined', 'cancelled'].includes(order.status) ? 'void' : 'due' },
        })),
        nextId: base.nextId,
        carts: { asha: { canteen: base.cart } },
        holdReason: base.holdReason,
        chatOpen: base.chatOpen,
        messages: base.messages.map(message => ({ ...message, campusId: campus.id, authorId: message.author === 'You' ? 'asha' : message.authorId, author: message.author === 'You' ? previewCustomerName : message.author })),
        reports: base.reports.map(report => ({ ...report, source: 'campus', campusId: campus.id })),
        activity: base.activity,
        cases: [],
        preferences: { asha: 'meet', kabir: 'meet' },
        connections: [],
        blocks: [],
    };
}

export function readMarket() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey));
        if (saved?.version !== 1 || !Array.isArray(saved.outlets) || !Array.isArray(saved.connections)) {
            return initialMarket(readTour());
        }
        return {
            ...saved,
            accounts: saved.accounts.map(account => account.id === 'asha' ? { ...account, name: previewCustomerName } : account),
            messages: saved.messages.map(message => message.authorId === 'asha' ? { ...message, author: previewCustomerName } : message),
            activity: saved.activity.map(event => event.actor === 'Customer' && event.by === 'Asha'
                ? { ...event, by: previewCustomerName } : event),
        };
    } catch {
        return initialMarket();
    }
}

export function saveMarket(state) {
    try {
        sessionStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
        // Keep the workspace usable when browser storage is unavailable.
    }
}

export function actorById(state, id) {
    return state.accounts.find(account => account.id === id && account.enabled);
}

export function nameFor(state, id) {
    return state.accounts.find(account => account.id === id)?.name ?? 'Sample customer';
}

export function canAccessOutlet(actor, outlet) {
    if (!actor?.enabled || !outlet || actor.campusId !== outlet.campusId) return false;
    if (actor.role === 'customer') return outlet.listing === 'active';
    if (actor.role === 'admin') return actor.kind !== 'support';
    if (actor.kind === 'owner') return actor.restaurantId === outlet.restaurantId;
    return actor.outletId === outlet.id;
}

export function marketLog(state, actor, text, at = Date.now(), outletId = null) {
    const labels = { customer: 'Customer', restaurant: 'Restaurant', kitchen: 'Kitchen', admin: 'Admin' };
    const event = { actor: labels[actor?.role] ?? 'System', by: actor?.name, outletId, text, at };
    return { ...state, activity: [event, ...state.activity].slice(0, 150) };
}

export function setOutlet(state, outlet) {
    return { ...state, outlets: state.outlets.map(item => item.id === outlet.id ? outlet : item) };
}

export function setOrder(state, order) {
    return { ...state, orders: state.orders.map(item => item.id === order.id ? order : item) };
}

export function setCart(state, customerId, outletId, cart) {
    const choices = state.addOns?.[customerId]?.[outletId] ?? {};
    const addOns = Object.fromEntries(Object.entries(choices).filter(([id]) => cart[id] > 0));
    return {
        ...state,
        carts: { ...state.carts, [customerId]: { ...state.carts[customerId], [outletId]: cart } },
        addOns: { ...state.addOns, [customerId]: { ...state.addOns?.[customerId], [outletId]: addOns } },
    };
}

export function outletState(state, outlet, actor) {
    return {
        menu: outlet.menu, service: outlet.service,
        orders: state.orders.filter(order => order.outletId === outlet.id),
        cart: state.carts[actor?.id]?.[outlet.id] ?? {},
        nextId: state.nextId, activity: state.activity, holdReason: state.holdReason || outlet.hold,
    };
}

/* The sample campus operates at lunchtime. Hours and exceptions can be inspected without waiting for a real shift. */
export function listingIssue(outlet) {
    if (outlet.listing === 'pending') return 'This outlet is awaiting approval.';
    if (outlet.listing === 'suspended') return 'This outlet’s orders are suspended.';
    if (outlet.hours.holiday) return outlet.hours.holiday;
    const { opens, closes } = outlet.hours;
    const lunch = '12:00';
    const open = opens < closes ? opens <= lunch && lunch < closes : lunch >= opens || lunch < closes;
    return open ? '' : 'This outlet is closed at the tour’s lunch hour.';
}
