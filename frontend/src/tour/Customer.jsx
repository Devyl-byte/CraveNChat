import { useState } from 'react';
import { ArrowRight, ChevronRight, Clock3, Coffee, MessageSquare, Minus, Plus, Search, ShoppingBag, Sparkles, Utensils } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { amount, categories, logActivity, stages, ticketNumber, totalFor } from './tourData';

export function TicketStatus({ status }) {
    const stage = stages.find(stage => stage.id === status);
    return <span className={'cn-status cn-status-' + stage.id}><span aria-hidden="true" />{stage.customerLabel}</span>;
}

function DishCard({ dish, changeQuantity }) {
    return <article className="cn-dish">
        {dish.image
            ? <img src={dish.image} alt="" />
            : <div className="cn-dish-art"><Utensils size={40} aria-hidden="true" /></div>}
        <div className="cn-dish-copy">
            <p className="cn-label">{dish.category}</p>
            <h3>{dish.name}</h3><p>{dish.description}</p>
            <div className="cn-dish-bottom">
                <strong>{amount(dish.price)}</strong>
                <button type="button" className="cn-add" aria-label={'Add ' + dish.name} onClick={() => changeQuantity(dish.id, 1)}><Plus size={19} aria-hidden="true" /></button>
            </div>
        </div>
    </article>;
}

function CampusChat({ state, update, announce }) {
    const [draft, setDraft] = useState('');
    const [params, setParams] = useSearchParams();
    const chatVisible = params.get('panel') === 'chat';

    function toggleChat() {
        const next = new URLSearchParams(params);
        if (chatVisible) next.delete('panel');
        else next.set('panel', 'chat');
        setParams(next, { replace: true });
    }
    return <section className="cn-panel cn-chat">
        <button className="cn-chat-trigger" type="button" aria-expanded={chatVisible} aria-controls="tour-chat" onClick={toggleChat}>
            <span className="cn-panel-icon"><MessageSquare size={20} aria-hidden="true" /></span>
            <span><strong>Campus chat</strong><small>Try a conversation in this session</small></span>
            <ChevronRight size={18} aria-hidden="true" />
        </button>
        <div id="tour-chat" hidden={!chatVisible} className="cn-chat-body">
            <ul className="cn-chat-list">
                {state.messages.map(message => <li key={message.id}><strong>{message.author}</strong><p>{message.text}</p></li>)}
            </ul>
            <form onSubmit={event => {
                event.preventDefault();
                const text = draft.trim();
                if (!state.chatOpen || !text) return;
                const message = { id: crypto.randomUUID(), author: 'You', text };
                update(current => logActivity({ ...current, messages: [...current.messages, message].slice(-30) }, 'A message was posted in campus chat.'));
                setDraft('');
                announce('Message posted in the tour.');
            }}>
                <label htmlFor="tour-message">Your message</label>
                <div className="cn-input-row">
                    <input id="tour-message" value={draft} onChange={event => setDraft(event.target.value)} maxLength={280} disabled={!state.chatOpen} />
                    <button className="cn-button cn-button-dark" type="submit" disabled={!state.chatOpen || !draft.trim()}>Send</button>
                </div>
            </form>
            {!state.chatOpen && <p>Campus chat is paused by Admin.</p>}
        </div>
    </section>;
}

export default function Customer({ state, update, announce }) {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('All dishes');
    const [recommend, setRecommend] = useState(false);
    const available = state.menu.filter(dish => dish.available);
    const matches = available.filter(dish => (category === 'All dishes' || dish.category === category)
        && (dish.name + ' ' + dish.description + ' ' + dish.category).toLowerCase().includes(query.trim().toLowerCase()));
    const basket = available.filter(dish => state.cart[dish.id]).map(dish => ({ ...dish, quantity: state.cart[dish.id] }));
    const orderCount = basket.reduce((total, item) => total + item.quantity, 0);
    const recentOrders = state.orders.filter(order => order.source === 'customer').slice(0, 5);

    function changeQuantity(id, delta) {
        update(current => {
            const cart = { ...current.cart };
            const quantity = Math.min(20, (cart[id] ?? 0) + delta);
            if (quantity > 0) cart[id] = quantity;
            else delete cart[id];
            return { ...current, cart };
        });
        const dish = available.find(item => item.id === id);
        const next = Math.min(20, (state.cart[id] ?? 0) + delta);
        announce(dish.name + ' quantity in bag: ' + Math.max(0, next) + '.');
    }

    function checkout() {
        if (!state.accepting || basket.length === 0) return;
        const order = { id: state.nextId, source: 'customer', status: 'placed', items: basket };
        update(current => logActivity({ ...current, orders: [order, ...current.orders], cart: {}, nextId: order.id + 1 },
            'Customer placed pickup order ' + ticketNumber(order.id) + '.'));
        announce('Order ' + ticketNumber(order.id) + ' placed. Open Kitchen to prepare it.');
    }

    return <div className="cn-customer-grid">
        <div className="cn-column">
            <section aria-labelledby="menu-title">
                <div className="cn-content-head">
                    <div><h2 id="menu-title">Today’s menu</h2><p><Clock3 size={16} aria-hidden="true" /> {state.accepting ? 'Pickup at the campus canteen' : 'Pickup ordering is paused'}</p></div>
                    <button type="button" className="cn-button cn-button-outline" aria-pressed={recommend} onClick={() => setRecommend(value => !value)}><Sparkles size={17} aria-hidden="true" /> Crave-Bot</button>
                </div>
                {recommend && <p className="cn-insight" role="status">{(matches[0] ?? available[0])
                    ? 'Try the ' + (matches[0] ?? available[0]).name + ' for ' + amount((matches[0] ?? available[0]).price) + '.'
                    : 'The restaurant has no available dishes right now.'}</p>}
                <div className="cn-menu-tools">
                    <div className="cn-filters" aria-label="Filter menu" role="group">
                        {['All dishes', ...categories].map(value => <button type="button" key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>)}
                    </div>
                    <label className="cn-search"><Search size={17} aria-hidden="true" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search dishes" aria-label="Search dishes" /></label>
                </div>
                <div className="cn-dishes">{matches.map(dish => <DishCard key={dish.id} dish={dish} changeQuantity={changeQuantity} />)}</div>
                {matches.length === 0 && <p className="cn-empty">{available.length ? 'No dishes match your filters.' : 'No dishes are available. Check the Restaurant view to add a dish.'}</p>}
            </section>
            <CampusChat state={state} update={update} announce={announce} />
        </div>
        <aside className="cn-column" aria-label="Your bag and pickup orders">
            <section className="cn-panel cn-basket" id="tour-bag" tabIndex={-1}>
                <div className="cn-panel-heading"><span className="cn-panel-icon"><ShoppingBag size={20} aria-hidden="true" /></span><h2>Your bag</h2><span className="cn-count">{orderCount}</span></div>
                {basket.length ? <ul className="cn-basket-items">{basket.map(dish => <li key={dish.id}>
                    <div><strong>{dish.name}</strong><small>{amount(dish.price * dish.quantity)}</small></div>
                    <div className="cn-quantity">
                        <button type="button" aria-label={'Remove one ' + dish.name} onClick={() => changeQuantity(dish.id, -1)}><Minus size={16} aria-hidden="true" /></button>
                        <span>{dish.quantity}</span>
                        <button type="button" aria-label={'Add one ' + dish.name} disabled={dish.quantity >= 20} onClick={() => changeQuantity(dish.id, 1)}><Plus size={16} aria-hidden="true" /></button>
                    </div>
                </li>)}</ul> : <div className="cn-basket-empty"><Coffee size={27} aria-hidden="true" /><p>Pick a dish to start your order.</p></div>}
                <div className="cn-total"><span>Total</span><strong>{amount(totalFor(basket))}</strong></div>
                <button type="button" className="cn-button cn-button-dark cn-full" onClick={checkout} disabled={!basket.length || !state.accepting}>
                    {state.accepting ? 'Place demo order' : 'Pickup paused'} <ArrowRight size={17} aria-hidden="true" />
                </button>
            </section>
            {recentOrders.length > 0 && <section className="cn-panel cn-tracking">
                <h2>Your pickup orders</h2>
                <ul>{recentOrders.map(order => <li key={order.id}><strong>{ticketNumber(order.id)}</strong><TicketStatus status={order.status} /></li>)}</ul>
                <Link className="cn-text-action" to="/tour/kitchen">Follow your order in Kitchen <ArrowRight size={16} aria-hidden="true" /></Link>
            </section>}
        </aside>
        {orderCount > 0 && <div className="cn-jump-bag-slot">
            <a href="#tour-bag" className="cn-button cn-button-dark cn-jump-bag"><ShoppingBag size={17} aria-hidden="true" /> View bag ({orderCount})</a>
        </div>}
    </div>;
}
