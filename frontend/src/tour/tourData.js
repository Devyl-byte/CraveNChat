import { ChefHat, LayoutDashboard, ShoppingBag, Store } from 'lucide-react';

export const roles = [
    {
        id: 'customer', name: 'Customer', icon: ShoppingBag,
        description: 'Browse nearby restaurants, order pickup and connect with other customers.',
        sections: [['directory', 'Restaurants'], ['menu', 'Menu'], ['checkout', 'Checkout'], ['orders', 'My orders'], ['chat', 'Campus chat'], ['buddies', 'Lunch buddies']],
        controls: ['Shop from any listed outlet and choose a pickup time', 'Pay at pickup or try prepaid checkout', 'Message the outlet or match with another prepaid customer'],
    },
    {
        id: 'kitchen', name: 'Kitchen', icon: ChefHat,
        description: 'Work your outlet’s queue from ticket review to pickup.',
        sections: [['queue', 'Order queue'], ['history', 'Ticket history']],
        controls: ['Assign, accept, or decline tickets for your outlet', 'Start prep, update the ETA and mark food ready', 'Verify pickup codes, record counter payment, or close unclaimed tickets'],
    },
    {
        id: 'restaurant', name: 'Restaurant', icon: Store,
        description: 'Manage listings, staff, inventory and service for your outlets.',
        sections: [['menu', 'Menu'], ['service', 'Service settings'], ['outlets', 'Outlets'], ['staff', 'Team'], ['sales', 'Sales'], ['inbox', 'Order inbox']],
        controls: ['Request outlet listings and grant outlet staff access', 'Manage prices, stock, prep time, pickup windows and queue capacity', 'Reply to private order conversations and review sales'],
    },
    {
        id: 'admin', name: 'Admin', icon: LayoutDashboard,
        description: 'Approve listings, operate the campus, support customers and manage access.',
        sections: [['overview', 'Overview'], ['outlets', 'Outlet listings'], ['support', 'Support'], ['moderation', 'Moderation'], ['audit', 'Audit log'], ['access', 'Admin access']],
        controls: ['Operations admins approve listings and control intake', 'Support admins claim cases and moderate chat reports', 'Platform admins manage named campus access and audit changes'],
    },
];

export const statuses = {
    paymentPending: 'Awaiting payment',
    placed: 'Awaiting acceptance',
    accepted: 'Accepted',
    preparing: 'Preparing',
    ready: 'Ready for pickup',
    collected: 'Collected',
    cancelled: 'Cancelled',
    declined: 'Declined',
};

export const closedStatuses = ['collected', 'cancelled', 'declined'];
export const isActive = order => !closedStatuses.includes(order.status);
export const categories = ['Snacks', 'Mains', 'Drinks'];
const currency = new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0,
});
const clock = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
export const amount = value => currency.format(value);
export const timeLabel = value => clock.format(new Date(value));
export const totalFor = items => items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0) / 100;
export const ticketNumber = id => '#' + String(id).padStart(3, '0');
export const pickupCode = id => String(1000 + (id * 127) % 9000);

const storageKey = 'cravenchat-tour-v1';
const defaultService = { accepting: true, prepMinutes: 15, intervalMinutes: 15, windows: 2, capacity: 10 };

function seedTicket(id, status, items, now) {
    return {
        id, status, items, source: 'sample', note: '', pickupAt: now + 15 * 60000,
        code: pickupCode(id), history: [{ text: statuses[status], at: now }],
    };
}

export function initialTour() {
    const menu = [
        { id: 'samosa', name: 'Crispy Samosas', price: 30, category: 'Snacks', description: 'Two golden potato samosas with green chutney.', image: '/images/samosa.webp', available: true, stock: 12, vegetarian: true, allergens: 'Wheat' },
        { id: 'noodles', name: 'Cheese Maggi', price: 65, category: 'Mains', description: 'Masala noodles tossed with melted cheese.', image: '/images/noodles.webp', available: true, stock: 8, vegetarian: true, allergens: 'Wheat, milk' },
        { id: 'coffee', name: 'Cold Coffee', price: 55, category: 'Drinks', description: 'Chilled coffee blended with milk and cocoa.', image: '/images/coffee.webp', available: true, stock: 10, vegetarian: true, allergens: 'Milk' },
    ];
    const now = Date.now();
    return {
        version: 2,
        menu,
        cart: {},
        orders: [
            seedTicket(102, 'preparing', [{ ...menu[1], quantity: 1 }], now - 3 * 60000),
            seedTicket(101, 'ready', [{ ...menu[2], quantity: 2 }], now - 6 * 60000),
        ],
        nextId: 103,
        service: { ...defaultService },
        holdReason: '',
        chatOpen: true,
        messages: [
            { id: 'sample-1', author: 'Campus regular', text: 'Cold coffee between lectures is always a good idea.' },
            { id: 'sample-2', author: 'Lunch club', text: 'Anyone grabbing samosas after class?' },
        ],
        reports: [],
        activity: [{ actor: 'System', text: 'Tour workspace started.', at: now }],
    };
}

function upgradeTour(saved) {
    const fresh = initialTour();
    const now = Date.now();
    const reserved = new Map();
    for (const order of saved.orders) {
        if (order.source !== 'customer' || !isActive(order)) continue;
        for (const item of order.items) reserved.set(item.id, (reserved.get(item.id) ?? 0) + item.quantity);
    }
    return {
        ...fresh,
        ...saved,
        version: 2,
        service: { ...defaultService, accepting: saved.accepting !== false },
        menu: saved.menu.map(dish => {
            const known = fresh.menu.find(item => item.id === dish.id);
            const stock = Math.max(0, (known?.stock ?? 10) - (reserved.get(dish.id) ?? 0));
            return { stock, vegetarian: known?.vegetarian ?? false, allergens: known?.allergens ?? '', ...dish };
        }),
        orders: saved.orders.map(order => ({ ...seedTicket(order.id, order.status, order.items, now), ...order })),
        activity: saved.activity.map(event => ({ actor: 'System', text: event.text, at: Date.parse(event.time) || now })),
    };
}

export function readTour() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey));
        const valid = saved && Array.isArray(saved.menu) && Array.isArray(saved.orders) &&
            Array.isArray(saved.messages) && Array.isArray(saved.activity) && saved.cart && Number.isSafeInteger(saved.nextId);
        if (!valid) return initialTour();
        if (saved.version === 2 && saved.service && Array.isArray(saved.reports)) return saved;
        if (saved.version === undefined) return upgradeTour(saved);
        return initialTour();
    } catch {
        return initialTour();
    }
}

export function logActivity(state, actor, text, at = Date.now()) {
    return { ...state, activity: [{ actor, text, at }, ...state.activity].slice(0, 100) };
}
