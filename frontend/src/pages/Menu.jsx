import { useEffect, useState } from 'react';
import { getMenu, getAvailability, placeOrder } from '../services/api';
import {
    Coffee, Cookie, Grid2X2, ListFilter, Plus, RefreshCw,
    Search, Soup, Utensils, X, ArrowDown, CircleCheck, CircleAlert
} from 'lucide-react';
import AiAssistant from '../components/features/AiAssistant';
import './menu.css';

const retryDelays = [4000, 10000, 20000];
const dishPhotos = {
    'samosa (2pcs)': '/images/samosa.webp',
    'cheese maggi': '/images/noodles.webp',
    'cold coffee': '/images/coffee.webp'
};
const categories = [
    { name: 'All items', icon: Grid2X2 },
    { name: 'Snacks', icon: Cookie, tag: 'snack' },
    { name: 'Noodles', icon: Soup, tag: 'noodle' },
    { name: 'Drinks', icon: Coffee, tag: 'beverage' },
    { name: 'Other', icon: Utensils }
];

function categoryFor(item) {
    const tags = (item.aiTags ?? '').toLowerCase().split(',').map(tag => tag.trim());
    return categories.find(category => category.tag && tags.includes(category.tag))?.name ?? 'Other';
}

function DishPhoto({ name }) {
    const src = dishPhotos[name.toLowerCase().trim()];
    const [failedSrc, setFailedSrc] = useState(null);
    return (
        <div className="cm-photo" aria-hidden="true">
            {src && src !== failedSrc
                ? <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} />
                : <Utensils size={36} strokeWidth={1.25} />}
        </div>
    );
}

const Menu = () => {
    const [liveMenu, setLiveMenu] = useState(null);
    const [retry, setRetry] = useState(0);
    const [failed, setFailed] = useState(false);
    const [ordering, setOrdering] = useState(null);
    const [notice, setNotice] = useState(null);
    const [category, setCategory] = useState('All items');
    const [search, setSearch] = useState('');
    const [accepting, setAccepting] = useState(null);
    const menuItems = liveMenu ?? [];
    const availableCategories = new Set(menuItems.map(categoryFor));
    const activeCategory = availableCategories.has(category) ? category : 'All items';
    const visibleItems = menuItems.filter(item =>
        (activeCategory === 'All items' || categoryFor(item) === activeCategory) &&
        [item.name, item.description, item.aiTags].join(' ').toLowerCase().includes(search.trim().toLowerCase())
    );

    useEffect(() => {
        const controller = new AbortController();
        let timer;
        const fetchMenu = async (attempt) => {
            try {
                const [{ data }, availability] = await Promise.all([
                    getMenu(controller.signal), getAvailability(controller.signal).catch(() => null)
                ]);
                if (!Array.isArray(data)) throw new Error('Invalid menu response');
                if (controller.signal.aborted) return;
                setLiveMenu(data);
                setFailed(false);
                setAccepting(availability?.data?.acceptingOrders ?? null);
                timer = setTimeout(() => fetchMenu(0), 60000);
            } catch {
                if (controller.signal.aborted) return;
                setFailed(true);
                setAccepting(false);
                setLiveMenu(null);
                if (attempt < retryDelays.length) {
                    timer = setTimeout(() => fetchMenu(attempt + 1), retryDelays[attempt]);
                }
            }
        };
        fetchMenu(0);
        return () => {
            controller.abort();
            clearTimeout(timer);
        };
    }, [retry]);

    const handleOrder = async (item) => {
        if (!accepting || ordering !== null) return;
        if (!window.confirm('Place a pickup order for ' + item.name + ' at ₹' + item.price + '?')) return;
        setOrdering(item.id);
        setNotice(null);
        try {
            let clientId = sessionStorage.getItem('cravechat-client-id');
            if (!clientId) {
                clientId = crypto.randomUUID();
                sessionStorage.setItem('cravechat-client-id', clientId);
            }
            const storageKey = 'cravechat-request-' + item.id;
            const requestId = sessionStorage.getItem(storageKey) || crypto.randomUUID();
            sessionStorage.setItem(storageKey, requestId);
            const { data } = await placeOrder({ menuItemId: item.id, clientId }, requestId);
            sessionStorage.removeItem(storageKey);
            setNotice({ itemId: item.id, text: 'Pickup order #' + data.id + ' placed for ' + data.items + '.' });
        } catch (error) {
            const status = error.response?.status;
            const text = status === 429 ? 'Order limit reached. Try again in a minute.'
                : status === 404 ? 'This item is no longer available.'
                    : status === 503 ? 'Ordering is closed.' : 'No confirmation received. Retry this dish in this tab to check the same order.';
            if (status === 503 || status === 404) setRetry(value => value + 1);
            setNotice({ itemId: item.id, text, error: true });
        } finally {
            setOrdering(null);
        }
    };

    return (
        <div className="campus-menu">
            <section className="cm-hero" aria-labelledby="cm-title">
                <h1 id="cm-title">Campus <span>Canteen</span></h1>
                <a href="#canteen-menu" className="cm-browse">Browse menu <ArrowDown size={17} /></a>
            </section>

            <section id="canteen-menu" aria-labelledby="cm-menu-title" tabIndex={-1}>
                <div className="cm-heading">
                    <h2 id="cm-menu-title">The menu</h2>
                    <AiAssistant available={liveMenu !== null} items={menuItems} />
                </div>
                <div className="cm-tools">
                    <div className="cm-filters" role="group" aria-label="Filter by category">
                        {categories.filter(({ name }) => name === 'All items' || availableCategories.has(name))
                            .map(option => (
                                <button key={option.name} type="button" aria-pressed={activeCategory === option.name}
                                    onClick={() => setCategory(option.name)}>
                                    <option.icon size={16} aria-hidden="true" />{option.name}
                                </button>
                            ))}
                    </div>
                    <div className="cm-search">
                        <Search size={17} aria-hidden="true" />
                        <input aria-label="Search menu" value={search} placeholder="Search menu"
                            onChange={event => setSearch(event.target.value)} />
                        {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>
                            <X size={16} />
                        </button>}
                    </div>
                </div>

                {(!accepting || liveMenu === null) && (
                    <div className="cm-connection">
                        <span role="status">{failed ? 'Menu unavailable. Please try again.' : liveMenu === null ? 'Loading the menu…' : accepting === null ? 'Pickup ordering is temporarily unavailable.' : 'Pickup ordering is closed.'}</span>
                        {failed && <button type="button" aria-label="Retry live menu"
                            onClick={() => { setFailed(false); setRetry(value => value + 1); }}>
                            <RefreshCw size={14} /> Retry
                        </button>}
                    </div>
                )}
                <span className="sr-only" role="status" aria-atomic="true">{visibleItems.length} {visibleItems.length === 1 ? 'dish' : 'dishes'} shown</span>
                <div className="cm-grid">
                    {visibleItems.map(item => (
                        <article key={item.id} className="cm-card">
                            <DishPhoto name={item.name} />
                            <div className="cm-card-body">
                                <div className="cm-dish-title"><h3>{item.name}</h3><strong>₹{item.price}</strong></div>
                                <p>{item.description}</p>
                                <div className="cm-card-footer">
                                    <span>{categoryFor(item)}</span>
                                    <button type="button" className="cm-order"
                                        aria-label={'Place pickup order for ' + item.name}
                                        disabled={!accepting || ordering !== null}
                                        onClick={() => handleOrder(item)}>
                                        <Plus size={16} />{ordering === item.id ? 'Placing…' : 'Order'}
                                    </button>
                                </div>
                                <div className="cm-notice" role="status" data-error={notice?.error}>
                                    {notice?.itemId === item.id && <>
                                        {notice.error ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
                                        <span>{notice.text}</span>
                                    </>}
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
                {liveMenu !== null && !visibleItems.length && (
                    <div className="cm-empty" role="status">
                        <ListFilter size={24} />
                        <p>{menuItems.length ? 'No dishes match your filters.' : 'No menu items are available right now.'}</p>
                        {!!menuItems.length && <button type="button" onClick={() => { setSearch(''); setCategory('All items'); }}>
                            Clear filters
                        </button>}
                    </div>
                )}
            </section>
        </div>
    );
};

export default Menu;
