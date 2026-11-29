import { ChefHat, LayoutDashboard, ShoppingBag, Store } from 'lucide-react';

export const roles = [
    { id: 'customer', name: 'Customer', icon: ShoppingBag, description: 'Browse dishes, order lunch and track pickup.' },
    { id: 'kitchen', name: 'Kitchen', icon: ChefHat, description: 'Work the queue from incoming to collected.' },
    { id: 'restaurant', name: 'Restaurant', icon: Store, description: 'Manage dishes, prices and pickup availability.' },
    { id: 'admin', name: 'Admin', icon: LayoutDashboard, description: 'Review activity and moderate the campus chat.' },
];

export const stages = [
    { id: 'placed', label: 'Incoming', customerLabel: 'Order placed', action: 'Start preparing' },
    { id: 'preparing', label: 'Preparing', customerLabel: 'Preparing', action: 'Mark ready' },
    { id: 'ready', label: 'Ready for pickup', customerLabel: 'Ready for pickup', action: 'Mark collected' },
    { id: 'collected', label: 'Collected', customerLabel: 'Collected' },
];

export const categories = ['Snacks', 'Mains', 'Drinks'];
export const money = new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0,
});
export const amount = value => money.format(value);
export const totalFor = items => Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
export const ticketNumber = id => '#' + String(id).padStart(3, '0');

const storageKey = 'cravenchat-tour-v1';

export function initialTour() {
    const menu = [
        { id: 'samosa', name: 'Crispy Samosas', price: 30, category: 'Snacks', description: 'Two golden potato samosas with green chutney.', image: '/images/samosa.webp', available: true },
        { id: 'noodles', name: 'Cheese Maggi', price: 65, category: 'Mains', description: 'Masala noodles tossed with melted cheese.', image: '/images/noodles.webp', available: true },
        { id: 'coffee', name: 'Cold Coffee', price: 55, category: 'Drinks', description: 'Chilled coffee blended with milk and cocoa.', image: '/images/coffee.webp', available: true },
    ];
    return {
        menu,
        cart: {},
        orders: [
            { id: 102, source: 'sample', status: 'preparing', items: [{ ...menu[1], quantity: 1 }] },
            { id: 101, source: 'sample', status: 'ready', items: [{ ...menu[2], quantity: 2 }] },
        ],
        nextId: 103,
        accepting: true,
        chatOpen: true,
        messages: [
            { id: 'sample-1', author: 'Campus regular', text: 'Cold coffee between lectures is always a good idea.' },
            { id: 'sample-2', author: 'Lunch club', text: 'Anyone grabbing samosas after class?' },
        ],
        activity: [{ text: 'Tour workspace started.', time: new Date().toISOString() }],
    };
}

export function readTour() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey));
        return saved && Array.isArray(saved.menu) && Array.isArray(saved.orders) &&
            Array.isArray(saved.messages) && Array.isArray(saved.activity) && saved.cart && Number.isSafeInteger(saved.nextId)
            ? saved : initialTour();
    } catch {
        return initialTour();
    }
}

export function saveTour(state) {
    try {
        sessionStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
        // The tour remains usable in memory when browser storage is unavailable.
    }
}

export function logActivity(state, text) {
    return { ...state, activity: [{ text, time: new Date().toISOString() }, ...state.activity].slice(0, 25) };
}
