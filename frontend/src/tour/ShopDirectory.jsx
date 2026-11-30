import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Clock3, Coffee, Cookie, Leaf, MapPin, Search, Utensils, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { amount, isActive, statuses, ticketNumber } from './tourData';
import { canAccessOutlet, campus } from './marketData';
import { availableWindows, orderIntake } from './marketOrders';
import { shopPath } from './shopNavigation';

const filters = [
    ['All outlets', null], ['Mains', Utensils], ['Snacks', Cookie], ['Drinks', Coffee], ['Vegetarian', Leaf],
];

function OutletCard({ outlet, issue, dishes, actor }) {
    const photo = dishes.find(dish => dish.image)?.image ?? outlet.menu.find(dish => dish.available && dish.image)?.image;
    const price = dishes.length ? Math.min(...dishes.map(dish => dish.price)) : null;
    return <article className="cn-panel cn-outlet-card cn-shop-outlet" aria-label={outlet.name}>
        <Link to={shopPath(actor.id, 'menu', outlet.id)} aria-label={'View menu for ' + outlet.name}>
            <div className="cn-shop-outlet-photo">
                {photo ? <img src={photo} alt="" loading="lazy" /> : <div className="cn-dish-art"><Utensils size={34} aria-hidden="true" /></div>}
                {!issue && <span><Clock3 size={14} aria-hidden="true" />{availableWindows(outlet)[0]}+ min</span>}
            </div>
            <div className="cn-shop-outlet-body">
                <div className="cn-shop-outlet-title"><h3>{outlet.name}</h3><ArrowUpRight size={19} aria-hidden="true" /></div>
                <p><MapPin size={15} aria-hidden="true" />{outlet.location}</p>
                <div className="cn-shop-outlet-meta">
                    {issue ? <span className="cn-shop-outlet-closed">{issue}</span> : <span>{dishes.length ? 'Pickup' : 'Menu coming soon'}</span>}
                    {price !== null && <strong>From {amount(price)}</strong>}
                </div>
            </div>
        </Link>
    </article>;
}

export default function ShopDirectory({ market, actor }) {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('All outlets');
    const [openOnly, setOpenOnly] = useState(false);
    const term = query.trim().toLowerCase();
    const latest = market.orders.find(order => order.customerId === actor.id && isActive(order));
    const latestOutlet = market.outlets.find(outlet => outlet.id === latest?.outletId);
    const results = market.outlets.filter(outlet => canAccessOutlet(actor, outlet)).flatMap(outlet => {
        const published = outlet.menu.filter(dish => dish.available);
        const issue = orderIntake(market, outlet) || (published.some(dish => dish.stock > 0) ? '' : published.length ? 'Sold out' : 'Menu coming soon');
        if (openOnly && issue) return [];
        const visibleDishes = published.filter(dish => dish.stock > 0 &&
            (category === 'All outlets' || (category === 'Vegetarian' ? dish.vegetarian : dish.category === category)));
        const outletMatches = [outlet.name, outlet.location].join(' ').toLowerCase().includes(term);
        const dishes = outletMatches ? visibleDishes : visibleDishes.filter(dish =>
            [dish.name, dish.description, dish.category].join(' ').toLowerCase().includes(term));
        return dishes.length || (outletMatches && category === 'All outlets') ? [{ outlet, issue, dishes }] : [];
    });

    function clearFilters() {
        setQuery('');
        setCategory('All outlets');
        setOpenOnly(false);
    }

    return <>
        <section className="cn-shop-hero" aria-labelledby="shop-title">
            <img src="/images/canteen.webp" alt="" fetchPriority="high" width="1600" height="533" />
            <div className="cn-shop-hero-copy">
                <p className="cn-shop-kicker"><MapPin size={15} aria-hidden="true" />Pickup around {campus.name}</p>
                <h1 id="shop-title">Good food.<br /><em>A short walk.</em></h1>
                <p>Order from restaurants near campus and collect when it’s ready.</p>
                <div className="cn-shop-search">
                    <Search size={20} aria-hidden="true" />
                    <input type="search" aria-label="Search restaurants and dishes" placeholder="Search restaurants or dishes" value={query} onChange={event => setQuery(event.target.value)} />
                    {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={18} aria-hidden="true" /></button>}
                </div>
                {term && <a className="cn-shop-search-result" href="#restaurants">{results.length} {results.length === 1 ? 'result' : 'results'} <ArrowRight size={16} aria-hidden="true" /></a>}
            </div>
        </section>
        {latest && latestOutlet && <Link className="cn-shop-active-order" to={shopPath(actor.id, latest.status === 'paymentPending' ? 'checkout' : 'orders', latest.outletId)}>
            <span className="cn-panel-icon"><Clock3 size={19} aria-hidden="true" /></span>
            <span><strong>{statuses[latest.status]}</strong><small>{latestOutlet.name} · Order {ticketNumber(latest.id)}</small></span>
            <ArrowRight size={19} aria-hidden="true" />
        </Link>}
        <section className="cn-shop-catalogue" aria-labelledby="directory-title" id="restaurants" tabIndex={-1}>
            <div className="cn-shop-directory-head">
                <div><h2 id="directory-title">Restaurants near you</h2><p aria-live="polite">{results.length} {results.length === 1 ? 'pickup outlet' : 'pickup outlets'}</p></div>
                <label className="cn-checkbox cn-shop-open"><input type="checkbox" checked={openOnly} onChange={event => setOpenOnly(event.target.checked)} /> Accepting orders</label>
            </div>
            <div className="cn-shop-filters" role="group" aria-label="Browse by food">
                {filters.map(([label, icon]) => {
                    const FilterIcon = icon;
                    return <button key={label} type="button" aria-pressed={category === label} onClick={() => setCategory(label)}>
                        {FilterIcon && <FilterIcon size={16} aria-hidden="true" />}{label}
                    </button>;
                })}
            </div>
            {results.length ? <div className="cn-outlet-grid cn-shop-outlets">{results.map(({ outlet, issue, dishes }) =>
                <OutletCard key={outlet.id} outlet={outlet} issue={issue} dishes={dishes} actor={actor} />)}</div>
                : <div className="cn-panel cn-shop-empty"><Search size={25} aria-hidden="true" /><h3>No restaurants found</h3>
                    <button type="button" className="cn-button cn-button-outline" onClick={clearFilters}>Clear filters</button></div>}
        </section>
    </>;
}
