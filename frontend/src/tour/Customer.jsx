import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock3, Coffee, CreditCard, MapPin, Minus, Plus, Search, ShoppingBag, Sparkles, Utensils } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { TicketItems, TicketStatus, TicketTimeline } from './OrderDetails';
import TourChat from './TourChat';
import LunchBuddy, { BuddyOptions } from './LunchBuddy';
import { OrderConversation } from './OrderSupport';
import ShopDirectory from './ShopDirectory';
import { shopPath } from './shopNavigation';
import { amount, categories, isActive, ticketNumber, timeLabel, totalFor } from './tourData';
import { canAccessOutlet, paymentLabels } from './marketData';
import { availableWindows, changeMarketCart, heldFor, marketOrderAction, orderIntake, samplePayment, setMarketAddOn, startCheckout } from './marketOrders';
import { caseAction, unreadCase } from './marketSupport';
import { cartLines } from './tourOrders';

function DishCard({ dish, inBag, addDish, reserved }) {
    return <article className="cn-dish">
        {dish.image ? <img src={dish.image} alt="" /> : <div className="cn-dish-art"><Utensils size={38} aria-hidden="true" /></div>}
        <div className="cn-dish-copy">
            <p className="cn-label">{dish.category}{dish.vegetarian && ' · Vegetarian'}</p>
            <h3>{dish.name}</h3><p>{dish.description}</p>
            {dish.allergens && <p className="cn-allergens">Allergens: {dish.allergens}</p>}
            <div className="cn-dish-bottom">
                <div><strong>{amount(dish.price)}</strong>{dish.stock <= 3 && <small className="cn-stock-label cn-stock-low">{dish.stock ? dish.stock + ' left' : 'Sold out'}</small>}</div>
                <button type="button" className="cn-add" disabled={reserved || inBag >= Math.min(dish.stock, 20)} aria-label={'Add ' + dish.name} onClick={addDish}>
                    <Plus size={17} aria-hidden="true" /> <span>{inBag ? inBag + ' in bag' : 'Add'}</span>
                </button>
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
        <div className="cn-panel-heading"><span className="cn-panel-icon"><CreditCard size={22} aria-hidden="true" /></span><h2>Sample payment</h2></div>
        <p>{market.outlets.find(outlet => outlet.id === order.outletId)?.name} · Reserved until {timeLabel(order.paymentBy)}</p>
        <TicketItems items={order.items} prices />
        <div className="cn-total"><span>Amount</span><strong>{amount(totalFor(order.items))}</strong></div>
        <div className="cn-test-options">
            <button type="button" className="cn-button cn-button-dark" onClick={() => complete('paid')}>Confirm sample payment</button>
            <button type="button" className="cn-button cn-button-outline" onClick={() => complete('cancelled')}>Cancel payment</button>
        </div>
        <details className="cn-order-details"><summary>Payment scenarios</summary>
            <button type="button" className="cn-button cn-button-outline" onClick={() => complete('failed')}>Try a declined payment</button>
        </details>
    </div>;
}

function pricedCart(state, market, actor, outlet) {
    const extras = market.addOns?.[actor.id]?.[outlet.id] ?? {};
    return cartLines(state).map(dish => ({ ...dish, unitPrice: dish.price + (extras[dish.id] ? dish.addOn?.price ?? 0 : 0) }));
}

const cartTotal = basket => totalFor(basket.map(dish => ({ ...dish, price: dish.unitPrice })));

function Bag({ state, market, actor, outlet, update, perform, announce }) {
    const navigate = useNavigate();
    const [window, setWindow] = useState(null);
    const [note, setNote] = useState('');
    const [method, setMethod] = useState('counter');
    const [intent, setIntent] = useState(market.preferences[actor.id] ?? '');
    const [error, setError] = useState('');
    const extras = market.addOns?.[actor.id]?.[outlet.id] ?? {};
    const basket = pricedCart(state, market, actor, outlet);
    const windows = availableWindows(outlet);
    const selected = windows.includes(window) ? window : windows[0];
    const intake = orderIntake(market, outlet);
    const held = market.orders.find(order => order.customerId === actor.id && order.status === 'paymentPending');

    function finish() {
        navigate(shopPath(actor.id, 'orders'));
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

    return <section className="cn-shop-checkout-grid" aria-labelledby="bag-title">
      <div className="cn-panel cn-basket">
        <div className="cn-panel-heading"><span className="cn-panel-icon"><ShoppingBag size={20} aria-hidden="true" /></span>
            <h2 id="bag-title">Order summary</h2><span className="cn-count">{basket.reduce((total, dish) => total + dish.quantity, 0)}</span></div>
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
        </li>)}</ul> : <div className="cn-basket-empty"><Coffee size={27} aria-hidden="true" /><p>Your bag is empty.</p>
            <Link className="cn-text-action" to={shopPath(actor.id, 'menu', outlet.id)}>Browse this menu <ArrowRight size={16} aria-hidden="true" /></Link></div>}
        <div className="cn-total"><span>Total</span><strong>{amount(cartTotal(basket))}</strong></div>
      </div>
        <form className="cn-panel cn-checkout" onSubmit={checkout}>
            <div className="cn-panel-heading"><span className="cn-panel-icon"><Clock3 size={20} aria-hidden="true" /></span><h2>Pickup details</h2></div>
            <p className="cn-shop-pickup-address"><MapPin size={16} aria-hidden="true" /> {outlet.location}</p>
            <p className="cn-help">{outlet.pickup}</p>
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
    const basket = pricedCart(state, market, actor, outlet);
    const orderCount = basket.reduce((count, item) => count + item.quantity, 0);
    const reservation = market.orders.find(order => order.customerId === actor.id && order.status === 'paymentPending');
    const checkout = shopPath(actor.id, 'checkout', reservation?.outletId ?? outlet.id);
    const recommended = matches.find(dish => dish.stock > 0);
    const menuImage = published.find(dish => dish.image)?.image;
    const intake = orderIntake(market, outlet);
    return <div className="cn-shop-menu">
        <Link to={shopPath(actor.id)} className="cn-text-action cn-shop-back"><ArrowLeft size={16} aria-hidden="true" /> All restaurants</Link>
        <div className="cn-shop-menu-header">
            <div>
                <p className="cn-shop-kicker"><MapPin size={16} aria-hidden="true" /> {outlet.location}</p>
                <h1>{outlet.name}</h1>
                <p><Clock3 size={16} aria-hidden="true" /> {intake || 'Pickup in about ' + outlet.service.prepMinutes + ' min'}</p>
            </div>
            {menuImage && <img src={menuImage} alt="" />}
        </div>
      <div className="cn-customer-grid">
        <section className="cn-column" aria-labelledby="menu-title">
            <div>
                <div className="cn-content-head">
                    <h2 id="menu-title">Menu</h2>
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
        <aside className="cn-panel cn-shop-mini-bag" aria-label="Your bag">
            <div className="cn-panel-heading"><span className="cn-panel-icon"><ShoppingBag size={20} aria-hidden="true" /></span><h2>Your bag</h2></div>
            {basket.length ? <TicketItems items={basket.map(dish => ({ ...dish, price: dish.unitPrice }))} prices /> : <p>Add a dish to start an order.</p>}
            {!reservation && orderCount > 0 && <div className="cn-total"><span>Subtotal</span><strong>{amount(cartTotal(basket))}</strong></div>}
            {(reservation || orderCount > 0) && <Link className="cn-button cn-button-dark cn-full" to={checkout}>
                {reservation ? 'Resume payment' : 'Review order'} <ArrowRight size={17} aria-hidden="true" /></Link>}
        </aside>
        {(reservation || orderCount > 0) && <div className="cn-jump-bag-slot">
            <Link to={checkout} className="cn-button cn-button-dark cn-jump-bag"><ShoppingBag size={17} aria-hidden="true" />
                {reservation ? 'Resume payment' : 'Review order · ' + amount(cartTotal(basket))}</Link>
        </div>}
      </div>
    </div>;
}

function CustomerCheckout(props) {
    const { market, actor, outlet } = props;
    const otherBags = market.outlets.filter(item => item.id !== outlet?.id && canAccessOutlet(actor, item) &&
        Object.values(market.carts[actor.id]?.[item.id] ?? {}).some(quantity => quantity > 0));
    const reservation = market.orders.some(order => order.customerId === actor.id && order.status === 'paymentPending');

    return <section className="cn-shop-checkout" aria-labelledby="checkout-title">
        <Link to={outlet && canAccessOutlet(actor, outlet) ? shopPath(actor.id, 'menu', outlet.id) : shopPath(actor.id)}
            className="cn-text-action cn-shop-back"><ArrowLeft size={16} aria-hidden="true" /> {outlet && canAccessOutlet(actor, outlet) ? 'Back to menu' : 'All restaurants'}</Link>
        <div className="cn-shop-page-head"><h1 id="checkout-title">Checkout</h1>{outlet && <p>{outlet.name} · Pickup</p>}</div>
        {outlet ? <Bag {...props} /> : <div className="cn-panel cn-shop-empty"><ShoppingBag size={25} aria-hidden="true" /><h2>Your bag is empty</h2>
            <Link className="cn-button cn-button-dark" to={shopPath(actor.id)}>Browse restaurants</Link></div>}
        {!reservation && otherBags.length > 0 && <section className="cn-shop-other-bags" aria-label="Your other bags">
            <h2>Other bags</h2>
            {otherBags.map(item => <Link to={shopPath(actor.id, 'checkout', item.id)} className="cn-text-action" key={item.id}>{item.name} <ArrowRight size={16} aria-hidden="true" /></Link>)}
        </section>}
    </section>;
}

const orderProgress = [
    ['placed', 'Placed'], ['accepted', 'Accepted'], ['preparing', 'Preparing'], ['ready', 'Ready'], ['collected', 'Collected'],
];

function PickupProgress({ status }) {
    const current = orderProgress.findIndex(([id]) => id === status);
    if (current < 0) return null;
    return <ol className="cn-shop-progress" aria-label="Order progress">
        {orderProgress.map(([id, label], index) => <li key={id} data-state={index < current ? 'complete' : 'upcoming'} aria-current={index === current ? 'step' : undefined}>
            <span aria-hidden="true">{index < current && <Check size={13} />}</span>{label}
        </li>)}
    </ol>;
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
        <div className="cn-shop-page-head"><h1 id="my-orders-title">My orders</h1><p>Track pickup and contact the restaurant.</p></div>
        <div className="cn-filters cn-view-tools" aria-label="Filter orders" role="group">
            {[['all', 'All'], ['open', 'In progress'], ['closed', 'Closed']].map(([value, label]) => <button key={value}
                type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        {feedback && <p className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        {orders.length === 0 && <div className="cn-empty"><p>{ownOrders.length ? 'No orders match this filter.' : 'Your pickup orders will appear here.'}</p>
            {!ownOrders.length && <Link to={shopPath(actor.id)} className="cn-text-action">Browse restaurants <ArrowRight size={16} aria-hidden="true" /></Link>}</div>}
        <div className="cn-receipts">{orders.map(order => {
            const outlet = market.outlets.find(item => item.id === order.outletId);
            const entry = market.cases.find(item => item.orderId === order.id);
            const worker = market.accounts.find(item => item.enabled && item.role === 'kitchen' && item.outletId === order.outletId);
            return <article key={order.id} className="cn-panel cn-receipt">
                <div className="cn-ticket-head"><h3>Order {ticketNumber(order.id)}</h3><TicketStatus status={order.status} /></div>
                <p className="cn-help">{outlet.name} · {outlet.location}</p>
                <PickupProgress status={order.status} />
                <TicketItems items={order.items} prices />
                {order.note && <p className="cn-ticket-note"><strong>Note:</strong> {order.note}</p>}
                <div className="cn-total"><span>{paymentLabels[order.payment.status]}</span><strong>{amount(totalFor(order.items))}</strong></div>
                {order.status === 'paymentPending' ? <Link className="cn-text-action" to={shopPath(actor.id, 'checkout', outlet.id)}>Complete sample payment <ArrowRight size={16} aria-hidden="true" /></Link> :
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
    if (props.section === 'checkout') return <CustomerCheckout {...props} />;
    if (props.section === 'menu' && props.outlet) return <CustomerMenu {...props} />;
    return <ShopDirectory {...props} />;
}
