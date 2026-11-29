import { useState } from 'react';
import { ArrowRight, Clock3, Coffee, Minus, Plus, Search, ShoppingBag, Sparkles, Utensils } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { TicketItems, TicketStatus, TicketTimeline } from './OrderDetails';
import TourChat from './TourChat';
import { amount, categories, isActive, ticketNumber, timeLabel, totalFor } from './tourData';
import { cartLines, changeCart, intakeIssue, moveTourOrder, pickupWindows, placeTourOrder } from './tourOrders';

function DishCard({ dish, inBag, addDish }) {
    const limit = Math.min(dish.stock, 20);
    return <article className="cn-dish">
        {dish.image
            ? <img src={dish.image} alt="" />
            : <div className="cn-dish-art"><Utensils size={40} aria-hidden="true" /></div>}
        <div className="cn-dish-copy">
            <p className="cn-label">{dish.category}{dish.vegetarian && ' · Vegetarian'}</p>
            <h3>{dish.name}</h3>
            <p>{dish.description}</p>
            {dish.allergens && <p className="cn-allergens">Allergens: {dish.allergens}</p>}
            <div className="cn-dish-bottom">
                <div><strong>{amount(dish.price)}</strong>
                    <small className={'cn-stock-label' + (dish.stock <= 3 ? ' cn-stock-low' : '')}>{dish.stock ? dish.stock + ' left' : 'Sold out'}</small></div>
                <button type="button" className="cn-add" disabled={inBag >= limit} aria-label={'Add ' + dish.name} onClick={addDish}>
                    <Plus size={19} aria-hidden="true" />
                </button>
            </div>
        </div>
    </article>;
}

function Bag({ state, update, announce }) {
    const navigate = useNavigate();
    const [window, setWindow] = useState(null);
    const [note, setNote] = useState('');
    const [error, setError] = useState('');
    const basket = cartLines(state);
    const windows = pickupWindows(state.service);
    const selected = windows.includes(window) ? window : windows[0];
    const intake = intakeIssue(state);

    function checkout(event) {
        event.preventDefault();
        const result = placeTourOrder(state, { window: selected, note });
        if (result.error) {
            setError(result.error);
            return;
        }
        update(result.state);
        announce(result.message);
        navigate('/tour/customer?section=orders');
    }

    return <section className="cn-panel cn-basket" id="tour-bag" tabIndex={-1} aria-labelledby="bag-title">
        <div className="cn-panel-heading"><span className="cn-panel-icon"><ShoppingBag size={20} aria-hidden="true" /></span>
            <h2 id="bag-title">Your bag</h2><span className="cn-count">{basket.reduce((total, item) => total + item.quantity, 0)}</span></div>
        {basket.length ? <ul className="cn-basket-items">{basket.map(dish => <li key={dish.id}>
            <div><strong>{dish.name}</strong><small>{amount(dish.price * dish.quantity)}</small>
                {(!dish.available || dish.quantity > dish.stock) && <small className="cn-stock-low">Reduce quantity to {dish.available ? dish.stock : 0}.</small>}</div>
            <div className="cn-quantity">
                <button type="button" aria-label={'Remove one ' + dish.name} onClick={() => { update(current => changeCart(current, dish.id, -1)); setError(''); }}><Minus size={16} aria-hidden="true" /></button>
                <span>{dish.quantity}</span>
                <button type="button" aria-label={'Add one ' + dish.name} disabled={!dish.available || dish.quantity >= Math.min(dish.stock, 20)}
                    onClick={() => update(current => changeCart(current, dish.id, 1))}><Plus size={16} aria-hidden="true" /></button>
            </div>
        </li>)}</ul> : <div className="cn-basket-empty"><Coffee size={27} aria-hidden="true" /><p>Pick a dish to start your order.</p></div>}
        <form className="cn-checkout" onSubmit={checkout}>
            {basket.length > 0 && <>
                <label>Pickup window <select value={selected} onChange={event => { setWindow(Number(event.target.value)); setError(''); }}>
                    {windows.map((minutes, index) => <option key={minutes} value={minutes}>{index === 0 ? 'ASAP · about ' + minutes + ' min' : 'In ' + minutes + ' min'}</option>)}
                </select></label>
                <label>Order note <small>Optional</small>
                    <textarea value={note} maxLength={160} rows={2} onChange={event => setNote(event.target.value)} placeholder="For example, chutney on the side" />
                </label>
                <p className="cn-help">Pay at the counter in the simulated flow.</p>
            </>}
            {intake && <p className="cn-inline-warning" role="status">{intake}</p>}
            {error && <p className="cn-inline-error" role="alert">{error}</p>}
            <div className="cn-total"><span>Total</span><strong>{amount(totalFor(basket))}</strong></div>
            <button type="submit" className="cn-button cn-button-dark cn-full" disabled={!basket.length || Boolean(intake)}>
                Place demo order <ArrowRight size={17} aria-hidden="true" />
            </button>
        </form>
    </section>;
}

function CustomerMenu({ state, update, announce }) {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('All dishes');
    const [vegetarian, setVegetarian] = useState(false);
    const [recommend, setRecommend] = useState(false);
    const published = state.menu.filter(dish => dish.available);
    const matches = published.filter(dish => (category === 'All dishes' || dish.category === category) &&
        (!vegetarian || dish.vegetarian) &&
        [dish.name, dish.description, dish.category].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
    const orderCount = cartLines(state).reduce((count, item) => count + item.quantity, 0);
    const recommended = matches.find(dish => dish.stock > 0);
    const intake = intakeIssue(state);

    return <div className="cn-customer-grid">
        <section className="cn-column" aria-labelledby="menu-title">
            <div>
                <div className="cn-content-head">
                    <div><h2 id="menu-title">Today’s menu</h2><p><Clock3 size={16} aria-hidden="true" /> {intake ? 'Browse the menu while intake is paused' : 'Pickup in about ' + state.service.prepMinutes + ' min'}</p></div>
                    <button type="button" className="cn-button cn-button-outline" aria-pressed={recommend} onClick={() => setRecommend(value => !value)}>
                        <Sparkles size={17} aria-hidden="true" /> Crave-Bot
                    </button>
                </div>
                {recommend && <p className="cn-insight" role="status">{recommended
                    ? 'Try the ' + recommended.name + ' for ' + amount(recommended.price) + '.'
                    : 'No in-stock dishes match these filters.'}</p>}
                <div className="cn-menu-tools">
                    <div className="cn-filters" aria-label="Filter menu" role="group">
                        {['All dishes', ...categories].map(value => <button type="button" key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>)}
                    </div>
                    <label className="cn-search"><Search size={17} aria-hidden="true" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search dishes" aria-label="Search dishes" /></label>
                    <label className="cn-checkbox"><input type="checkbox" checked={vegetarian} onChange={event => setVegetarian(event.target.checked)} /> Vegetarian only</label>
                </div>
                <div className="cn-dishes">{matches.map(dish => <DishCard key={dish.id} dish={dish} inBag={state.cart[dish.id] ?? 0} addDish={() => {
                    update(current => changeCart(current, dish.id, 1));
                    announce(dish.name + ' added to your bag.');
                }} />)}</div>
                {matches.length === 0 && <p className="cn-empty">{published.length ? 'No dishes match your filters.' : 'No dishes are published right now.'}</p>}
            </div>
        </section>
        <aside className="cn-column" aria-label="Checkout"><Bag state={state} update={update} announce={announce} /></aside>
        {orderCount > 0 && <div className="cn-jump-bag-slot">
            <a href="#tour-bag" className="cn-button cn-button-dark cn-jump-bag"><ShoppingBag size={17} aria-hidden="true" /> View bag ({orderCount})</a>
        </div>}
    </div>;
}

function CustomerOrders({ state, update, announce }) {
    const [filter, setFilter] = useState('all');
    const [cancelling, setCancelling] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const ownOrders = state.orders.filter(order => order.source === 'customer');
    const orders = ownOrders.filter(order => filter === 'all' || (filter === 'open' ? isActive(order) : !isActive(order)));

    function cancelOrder(order) {
        const result = moveTourOrder(state, order.id, 'cancel');
        if (result.error) {
            setFeedback({ text: result.error, error: true });
            return;
        }
        update(result.state);
        setCancelling(null);
        setFeedback({ text: 'Order ' + ticketNumber(order.id) + ' cancelled.' });
        announce(result.message);
    }

    return <section aria-labelledby="my-orders-title">
        <div className="cn-content-head">
            <div><h2 id="my-orders-title">Your pickup orders</h2><p>Check the ETA and show your pickup code when the food is ready.</p></div>
            <Link to="/tour/kitchen" className="cn-button cn-button-outline">Open Kitchen <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className="cn-filters cn-view-tools" aria-label="Filter orders" role="group">
            {[['all', 'All'], ['open', 'In progress'], ['closed', 'Closed']].map(([value, label]) => <button key={value}
                type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        {feedback && <p className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        {orders.length === 0 && <div className="cn-empty"><p>{ownOrders.length ? 'No orders match this filter.' : 'Your practice orders will appear here.'}</p>
            {!ownOrders.length && <Link to="/tour/customer" className="cn-text-action">Browse the menu <ArrowRight size={16} aria-hidden="true" /></Link>}</div>}
        <div className="cn-receipts">{orders.map(order => <article key={order.id} className="cn-panel cn-receipt">
            <div className="cn-ticket-head"><h3>Order {ticketNumber(order.id)}</h3><TicketStatus status={order.status} /></div>
            <TicketItems items={order.items} prices />
            {order.note && <p className="cn-ticket-note"><strong>Note:</strong> {order.note}</p>}
            <div className="cn-total"><span>{isActive(order) ? 'Total · pay at pickup' : 'Order total'}</span><strong>{amount(totalFor(order.items))}</strong></div>
            {isActive(order) && <div className="cn-pickup-detail">
                {order.status === 'ready' ? <div><span>Pickup code</span><strong className="cn-pickup-code">{order.code}</strong></div>
                    : <div><span>Estimated pickup</span><strong>{timeLabel(order.pickupAt)}</strong></div>}
                <span>Campus canteen counter</span>
            </div>}
            {order.reason && <p className="cn-inline-warning">{order.status === 'declined' ? 'Kitchen declined' : 'Kitchen closed the order'}: {order.reason}.</p>}
            <details className="cn-order-details"><summary>Order timeline</summary><TicketTimeline events={order.history} /></details>
            {order.status === 'placed' && (cancelling === order.id
                ? <div className="cn-inline-form">
                    <p>Cancel this pickup order and release its stock?</p>
                    <div className="cn-form-actions">
                        <button type="button" className="cn-button cn-button-danger" onClick={() => cancelOrder(order)}>Confirm cancellation</button>
                        <button type="button" className="cn-button cn-button-outline" onClick={() => setCancelling(null)}>Keep order</button>
                    </div>
                </div>
                : <button type="button" className="cn-button cn-button-outline" onClick={() => setCancelling(order.id)}>Cancel order</button>)}
        </article>)}</div>
    </section>;
}

export default function Customer(props) {
    if (props.section === 'orders') return <CustomerOrders {...props} />;
    if (props.section === 'chat') return <TourChat {...props} />;
    return <CustomerMenu {...props} />;
}
