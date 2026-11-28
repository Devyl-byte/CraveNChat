import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMenu, placeOrder } from '../services/api';
import {
    Coffee, Cookie, Grid2X2, ListFilter, Plus, RefreshCw,
    Search, Soup, Utensils, X, ArrowDown, ArrowUpRight, CircleCheck, CircleAlert
} from 'lucide-react';
import AiAssistant from '../components/features/AiAssistant';
import './menu.css';

const demoMenuItems = [
    {
        id: 'demo-samosa',
        name: 'Samosa (2pcs)',
        price: 20,
        description: 'Classic crispy potato samosas served with chutney.',
        aiTags: 'snack, spicy, potato, popular'
    },
    {
        id: 'demo-maggi',
        name: 'Cheese Maggi',
        price: 45,
        description: 'Instant noodles loaded with extra melted cheese.',
        aiTags: 'noodle, cheesy, quick, hot'
    },
    {
        id: 'demo-coffee',
        name: 'Cold Coffee',
        price: 40,
        description: 'Thick and creamy cold coffee with chocolate syrup.',
        aiTags: 'beverage, cold, caffeine, sweet'
    }
];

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
    const menuItems = liveMenu ?? demoMenuItems;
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
                const { data } = await getMenu(controller.signal);
                if (!Array.isArray(data)) throw new Error('Invalid menu response');
                if (!controller.signal.aborted) setLiveMenu(data);
            } catch {
                if (controller.signal.aborted) return;
                setFailed(true);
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
        if (liveMenu === null || ordering !== null) return;
        setOrdering(item.id);
        setNotice(null);
        try {
            let clientId = sessionStorage.getItem('cravechat-client-id');
            if (!clientId) {
                clientId = crypto.randomUUID();
                sessionStorage.setItem('cravechat-client-id', clientId);
            }
            const { data } = await placeOrder({ menuItemId: item.id, clientId });
            setNotice({ itemId: item.id, text: 'Demo order #' + data.id + ' placed for ' + data.items + '.' });
        } catch (error) {
            const status = error.response?.status;
            const text = status === 429 ? 'Order limit reached. Try again in a minute.'
                : status === 404 ? 'This item is no longer available.'
                    : 'Could not confirm the order. Check the Demo Kitchen before trying again.';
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

                {liveMenu === null && (
                    <div className="cm-connection">
                        <span role="status">{failed ? 'Sample menu · Ordering offline' : 'Sample menu · Connecting…'}</span>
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
                                        aria-label={'Place demo order for ' + item.name}
                                        disabled={liveMenu === null || ordering !== null}
                                        onClick={() => handleOrder(item)}>
                                        <Plus size={16} />{ordering === item.id ? 'Placing…' : 'Demo order'}
                                    </button>
                                </div>
                                <div className="cm-notice" role="status" data-error={notice?.error}>
                                    {notice?.itemId === item.id && <>
                                        {notice.error ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
                                        <span>{notice.text} <Link to="/kitchen">View kitchen <ArrowUpRight size={14} /></Link></span>
                                    </>}
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
                {!visibleItems.length && (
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
