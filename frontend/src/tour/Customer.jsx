import { useState } from 'react';
import { ArrowRight, Clock3, Coffee, CreditCard, MapPin, Minus, Plus, Search, ShoppingBag, Sparkles, Utensils } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { TicketItems, TicketStatus, TicketTimeline } from './OrderDetails';
import TourChat from './TourChat';
import LunchBuddy, { BuddyOptions } from './LunchBuddy';
import { OrderConversation } from './OrderSupport';
import { amount, categories, isActive, ticketNumber, timeLabel, totalFor } from './tourData';
import { canAccessOutlet, campus, paymentLabels } from './marketData';
import { availableWindows, changeMarketCart, heldFor, marketOrderAction, orderIntake, samplePayment, setMarketAddOn, startCheckout } from './marketOrders';
import { caseAction, unreadCase } from './marketSupport';
import { cartLines } from './tourOrders';

function Directory({ market, actor, chooseOutlet }) {
    const [query, setQuery] = useState('');
    const [openOnly, setOpenOnly] = useState(false);
    const navigate = useNavigate();
    const outlets = market.outlets.filter(outlet => canAccessOutlet(actor, outlet) &&
        [outlet.name, outlet.location, ...outlet.menu.filter(dish => dish.available).map(dish => dish.name)].join(' ').toLowerCase().includes(query.trim().toLowerCase()) &&
        (!openOnly || !orderIntake(market, outlet)));
    return <section aria-labelledby="directory-title">
        <div className="cn-content-head"><div><h2 id="directory-title">Around {campus.name}</h2><p>Choose an outlet for pickup. Each restaurant has its own menu and pickup time.</p></div></div>
        <div className="cn-menu-tools">
            <label className="cn-search"><Search size={17} aria-hidden="true" /><input aria-label="Search restaurants"
                placeholder="Search restaurants" value={query} onChange={event => setQuery(event.target.value)} /></label>
            <label className="cn-checkbox"><input type="checkbox" checked={openOnly} onChange={event => setOpenOnly(event.target.checked)} /> Accepting orders</label>
        </div>
        {!outlets.length && <p className="cn-empty">No outlets match these filters.</p>}
        <div className="cn-outlet-grid">{outlets.map(outlet => {
            const issue = orderIntake(market, outlet);
            const photo = outlet.menu.find(dish => dish.available && dish.image)?.image;
            return <article className="cn-panel cn-outlet-card" key={outlet.id} aria-label={outlet.name}>
                {photo ? <img src={photo} alt="" /> : <div className="cn-dish-art"><Utensils size={36} aria-hidden="true" /></div>}
                <div className="cn-outlet-body">
                    <div className="cn-ticket-head"><h3>{outlet.name}</h3>
                        <span className={'cn-status ' + (issue ? 'cn-status-declined' : 'cn-status-ready')}>{issue ? 'Intake paused' : 'Open'}</span></div>
                    <p><MapPin size={15} aria-hidden="true" /> {outlet.location}</p>
                    <p><Clock3 size={15} aria-hidden="true" /> {issue || 'Pickup from ' + outlet.service.prepMinutes + ' min'}</p>
                    <button type="button" className="cn-button cn-button-dark" aria-label={'View menu for ' + outlet.name}
                        onClick={() => { chooseOutlet(outlet.id); navigate('/tour/customer?section=menu&account=' + actor.id); }}>View menu <ArrowRight size={16} aria-hidden="true" /></button>
                </div>
            </article>;
        })}</div>
    </section>;
}

function DishCard({ dish, inBag, addDish, reserved }) {
    return <article className="cn-dish">
        {dish.image ? <img src={dish.image} alt="" /> : <div className="cn-dish-art"><Utensils size={38} aria-hidden="true" /></div>}
        <div className="cn-dish-copy">
            <p className="cn-label">{dish.category}{dish.vegetarian && ' · Vegetarian'}</p>
            <h3>{dish.name}</h3><p>{dish.description}</p>
            {dish.allergens && <p className="cn-allergens">Allergens: {dish.allergens}</p>}
            <div className="cn-dish-bottom">
                <div><strong>{amount(dish.price)}</strong><small className={'cn-stock-label' + (dish.stock <= 3 ? ' cn-stock-low' : '')}>{dish.stock ? dish.stock + ' left' : 'Sold out'}</small></div>
                <button type="button" className="cn-add" disabled={reserved || inBag >= Math.min(dish.stock, 20)} aria-label={'Add ' + dish.name} onClick={addDish}><Plus size={19} aria-hidden="true" /></button>
            </div>
        </div>
    </article>;
}

function Payment({ order, actor, market, perform, finish, fail }) {
    function complete(outcome) {
        const result = perform(state => samplePayment(state, actor.id, order.id, outcome));
        if (result.order) finish();
        else fail(result.error ?? result.message);
    }
    return <div className="cn-panel cn-test-payment" id="tour-bag" tabIndex={-1}>
        <div className="cn-panel-heading"><span className="cn-panel-icon"><CreditCard size={22} aria-hidden="true" /></span><h2>Sample checkout</h2></div>
        <p>{market.outlets.find(outlet => outlet.id === order.outletId)?.name} · Reserved until {timeLabel(order.paymentBy)}</p>
        <TicketItems items={order.items} prices />
        <div className="cn-total"><span>Amount</span><strong>{amount(totalFor(order.items))}</strong></div>
        <div className="cn-test-options">
            <button type="button" className="cn-button cn-button-dark" onClick={() => complete('paid')}>Confirm sample payment</button>
            <button type="button" className="cn-button cn-button-outline" onClick={() => complete('failed')}>Try a declined payment</button>
            <button type="button" className="cn-button cn-button-outline" onClick={() => complete('cancelled')}>Cancel payment</button>
        </div>
    </div>;
}

function Bag({ state, market, actor, outlet, update, perform, announce }) {
    const navigate = useNavigate();
    const [window, setWindow] = useState(null);
    const [note, setNote] = useState('');
    const [method, setMethod] = useState('counter');
    const [intent, setIntent] = useState(market.preferences[actor.id] ?? '');
    const [error, setError] = useState('');
    const extras = market.addOns?.[actor.id]?.[outlet.id] ?? {};
    const basket = cartLines(state).map(dish => ({ ...dish, unitPrice: dish.price + (extras[dish.id] ? dish.addOn?.price ?? 0 : 0) }));
    const windows = availableWindows(outlet);
    const selected = windows.includes(window) ? window : windows[0];
    const intake = orderIntake(market, outlet);
    const held = market.orders.find(order => order.customerId === actor.id && order.status === 'paymentPending');

    function finish() {
        navigate('/tour/customer?section=orders&account=' + actor.id);
    }

    function checkout(event) {
        event.preventDefault();
        const result = perform(current => startCheckout(current, actor.id, outlet.id, { window: selected, note, method, intent }));
        setError(result.error ?? '');
        if (result.error) return;
        announce(result.message);
        if (result.order.status !== 'paymentPending') finish();
    }

    if (held) return <Payment order={held} actor={actor} market={market} perform={perform} finish={finish} fail={setError} />;

    return <section className="cn-panel cn-basket" id="tour-bag" tabIndex={-1} aria-labelledby="bag-title">
        <div className="cn-panel-heading"><span className="cn-panel-icon"><ShoppingBag size={20} aria-hidden="true" /></span>
            <h2 id="bag-title">Your bag</h2><span className="cn-count">{basket.reduce((total, dish) => total + dish.quantity, 0)}</span></div>
        {basket.length ? <ul className="cn-basket-items">{basket.map(dish => <li key={dish.id}>
            <div><strong>{dish.name}</strong><small>{amount(dish.unitPrice * dish.quantity)}</small>
                {dish.addOn && <label className="cn-checkbox"><input type="checkbox" checked={Boolean(extras[dish.id])}
                    onChange={event => update(current => setMarketAddOn(current, actor.id, outlet.id, dish.id, event.target.checked))} />
                    {dish.addOn.name} {amount(dish.addOn.price)} each</label>}
                {(!dish.available || dish.quantity > dish.stock) && <small className="cn-stock-low">Reduce quantity to {dish.available ? dish.stock : 0}.</small>}</div>
            <div className="cn-quantity">
                <button type="button" aria-label={'Remove one ' + dish.name} onClick={() => { update(current => changeMarketCart(current, actor.id, outlet.id, dish.id, -1)); setError(''); }}><Minus size={16} aria-hidden="true" /></button>
                <span>{dish.quantity}</span>
                <button type="button" aria-label={'Add one ' + dish.name} disabled={!dish.available || dish.quantity >= Math.min(dish.stock, 20)}
                    onClick={() => update(current => changeMarketCart(current, actor.id, outlet.id, dish.id, 1))}><Plus size={16} aria-hidden="true" /></button>
            </div>
        </li>)}</ul> : <div className="cn-basket-empty"><Coffee size={27} aria-hidden="true" /><p>Pick a dish to start your order.</p></div>}
        <form className="cn-checkout" onSubmit={checkout}>
            {basket.length > 0 && <>
                <label>Pickup window <select value={selected ?? ''} disabled={!windows.length} onChange={event => { setWindow(Number(event.target.value)); setError(''); }}>
                    {!windows.length && <option value="">No pickup windows</option>}
                    {windows.map((minutes, index) => <option key={minutes} value={minutes}>{index === 0 ? 'ASAP · about ' + minutes + ' min' : 'In ' + minutes + ' min'}</option>)}
                </select></label>
                <label>Payment method <select value={method} onChange={event => setMethod(event.target.value)}>
                    <option value="counter">Pay at pickup</option><option value="prepaid">Prepay online · sample</option>
                </select></label>
                {method === 'prepaid' && <BuddyOptions value={intent} onChange={setIntent} description="Find a lunch buddy" />}
                <label>Order note <small>Optional</small>
                    <textarea value={note} maxLength={160} rows={2} onChange={event => setNote(event.target.value)} placeholder="For example, chutney on the side" />
                </label>
            </>}
            {intake && <p className="cn-inline-warning" role="status">{intake}</p>}
            {error && <p className="cn-inline-error" role="alert">{error}</p>}
            <div className="cn-total"><span>Total</span><strong>{amount(totalFor(basket.map(dish => ({ ...dish, price: dish.unitPrice }))))}</strong></div>
            <button type="submit" className="cn-button cn-button-dark cn-full" disabled={!basket.length || Boolean(intake)}>
                {method === 'prepaid' ? 'Continue to sample payment' : 'Place sample order'} <ArrowRight size={17} aria-hidden="true" />
            </button>
        </form>
    </section>;
}

function CustomerMenu(props) {
    const { state, market, actor, outlet, update, announce } = props;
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
    const intake = orderIntake(market, outlet);
    return <div className="cn-customer-grid">
        <section className="cn-column" aria-labelledby="menu-title">
            <div>
                <div className="cn-content-head">
                    <div><h2 id="menu-title">{outlet.name}</h2><p><MapPin size={16} aria-hidden="true" /> {outlet.location}</p>
                        <p><Clock3 size={16} aria-hidden="true" /> {intake ? 'Browse the menu while intake is paused' : 'Pickup in about ' + outlet.service.prepMinutes + ' min'}</p></div>
                    <button type="button" className="cn-button cn-button-outline" aria-pressed={recommend} onClick={() => setRecommend(value => !value)}>
                        <Sparkles size={17} aria-hidden="true" /> Crave-Bot
                    </button>
                </div>
                {recommend && <p className="cn-insight" role="status">{recommended ? 'Try the ' + recommended.name + ' for ' + amount(recommended.price) + '.' : 'No in-stock dishes match these filters.'}</p>}
                <div className="cn-menu-tools">
                    <div className="cn-filters" aria-label="Filter menu" role="group">
                        {['All dishes', ...categories].map(value => <button type="button" key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>)}
                    </div>
                    <label className="cn-search"><Search size={17} aria-hidden="true" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search dishes" aria-label="Search dishes" /></label>
                    <label className="cn-checkbox"><input type="checkbox" checked={vegetarian} onChange={event => setVegetarian(event.target.checked)} /> Vegetarian only</label>
                </div>
                <div className="cn-dishes">{matches.map(dish => <DishCard key={dish.id} dish={dish} reserved={heldFor(market, actor.id, outlet.id)} inBag={state.cart[dish.id] ?? 0} addDish={() => {
                    update(current => changeMarketCart(current, actor.id, outlet.id, dish.id, 1));
                    announce(dish.name + ' added to your bag.');
                }} />)}</div>
                {matches.length === 0 && <p className="cn-empty">{published.length ? 'No dishes match your filters.' : 'No dishes are published at this outlet yet.'}</p>}
            </div>
        </section>
        <aside className="cn-column" aria-label="Checkout"><Bag {...props} /></aside>
        {orderCount > 0 && <div className="cn-jump-bag-slot">
            <a href="#tour-bag" className="cn-button cn-button-dark cn-jump-bag"><ShoppingBag size={17} aria-hidden="true" /> View bag ({orderCount})</a>
        </div>}
    </div>;
}

function CustomerOrders({ market, actor, perform, announce }) {
    const [filter, setFilter] = useState('all');
    const [cancelling, setCancelling] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const ownOrders = market.orders.filter(order => order.customerId === actor.id);
    const orders = ownOrders.filter(order => filter === 'all' || (filter === 'open' ? isActive(order) : !isActive(order)));

    function cancelOrder(order) {
        const result = perform(state => marketOrderAction(state, actor.id, order.id, 'cancel'));
        setFeedback({ text: result.error ?? result.message, error: Boolean(result.error) });
        if (!result.error) {
            setCancelling(null);
            announce(result.message);
        }
    }

    return <section aria-labelledby="my-orders-title">
        <div className="cn-content-head"><div><h2 id="my-orders-title">Your pickup orders</h2><p>Track each outlet separately and open its private order conversation.</p></div></div>
        <div className="cn-filters cn-view-tools" aria-label="Filter orders" role="group">
            {[['all', 'All'], ['open', 'In progress'], ['closed', 'Closed']].map(([value, label]) => <button key={value}
                type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        {feedback && <p className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        {orders.length === 0 && <div className="cn-empty"><p>{ownOrders.length ? 'No orders match this filter.' : 'Your pickup orders will appear here.'}</p>
            {!ownOrders.length && <Link to={'/tour/customer?account=' + actor.id} className="cn-text-action">Browse restaurants <ArrowRight size={16} aria-hidden="true" /></Link>}</div>}
        <div className="cn-receipts">{orders.map(order => {
            const outlet = market.outlets.find(item => item.id === order.outletId);
            const entry = market.cases.find(item => item.orderId === order.id);
            const worker = market.accounts.find(item => item.enabled && item.role === 'kitchen' && item.outletId === order.outletId);
            return <article key={order.id} className="cn-panel cn-receipt">
                <div className="cn-ticket-head"><h3>Order {ticketNumber(order.id)}</h3><TicketStatus status={order.status} /></div>
                <p className="cn-help">{outlet.name} · {outlet.location}</p>
                <TicketItems items={order.items} prices />
                {order.note && <p className="cn-ticket-note"><strong>Note:</strong> {order.note}</p>}
                <div className="cn-total"><span>{paymentLabels[order.payment.status]}</span><strong>{amount(totalFor(order.items))}</strong></div>
                {order.status === 'paymentPending' ? <Link className="cn-text-action" to={'/tour/customer?section=menu&account=' + actor.id + '&outlet=' + outlet.id}>Complete sample payment <ArrowRight size={16} aria-hidden="true" /></Link> :
                    isActive(order) && <div className="cn-pickup-detail">
                        {order.status === 'ready' ? <div><span>Pickup code</span><strong className="cn-pickup-code">{order.code}</strong></div>
                            : <div><span>Estimated pickup</span><strong>{timeLabel(order.pickupAt)}</strong></div>}
                        <span>{outlet.pickup}</span>
                    </div>}
                {order.intent && order.payment.status === 'paid' && <Link className="cn-text-action" to={'/tour/customer?section=buddies&account=' + actor.id}>Open lunch buddies <ArrowRight size={16} aria-hidden="true" /></Link>}
                {order.reason && <p className="cn-inline-warning">{order.reason}</p>}
                <details className="cn-order-details"><summary>Order timeline</summary><TicketTimeline events={order.history} /></details>
                {order.status !== 'paymentPending' && <details className="cn-order-details" onToggle={event => {
                    if (event.currentTarget.open) perform(state => caseAction(state, actor.id, order.id, 'read'));
                }}>
                    <summary>{entry ? 'Order conversation' : 'Message restaurant'}{unreadCase(market, actor.id, entry) && ' · New reply'}{entry?.status === 'escalated' && ' · With support'}</summary>
                    <OrderConversation market={market} actor={actor} order={order} entry={entry} perform={perform} />
                </details>}
                {order.status === 'placed' && (cancelling === order.id
                    ? <div className="cn-inline-form">
                        <p>Cancel this pickup order and release its stock?</p>
                        <div className="cn-form-actions">
                            <button type="button" className="cn-button cn-button-danger" onClick={() => cancelOrder(order)}>Confirm cancellation</button>
                            <button type="button" className="cn-button cn-button-outline" onClick={() => setCancelling(null)}>Keep order</button>
                        </div>
                    </div>
                    : <button type="button" className="cn-button cn-button-outline" onClick={() => setCancelling(order.id)}>Cancel order</button>)}
                {isActive(order) && worker && order.status !== 'paymentPending' &&
                    <Link className="cn-text-action cn-follow-link" to={'/tour/kitchen?account=' + worker.id}>View outlet kitchen <ArrowRight size={16} aria-hidden="true" /></Link>}
            </article>;
        })}</div>
    </section>;
}

export default function Customer(props) {
    if (props.section === 'orders') return <CustomerOrders {...props} />;
    if (props.section === 'chat') return <TourChat {...props} />;
    if (props.section === 'buddies') return <LunchBuddy {...props} />;
    if (props.section === 'menu' && props.outlet) return <CustomerMenu {...props} />;
    return <Directory {...props} />;
}
