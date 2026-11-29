import { useState } from 'react';
import { ArrowRight, Check, ChefHat, ClipboardList, Clock3, Pencil, Plus, Radio, ReceiptText, Store, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { amount, categories, logActivity, stages, ticketNumber, totalFor } from './tourData';

export function Kitchen({ state, update, announce }) {
    function advance(order, status) {
        const stage = stages.find(candidate => candidate.id === status);
        const text = 'Order ' + ticketNumber(order.id) + ' is ' + stage.customerLabel.toLowerCase() + '.';
        update(current => logActivity({ ...current, orders: current.orders.map(ticket => ticket.id === order.id ? { ...ticket, status } : ticket) }, text));
        announce(text);
    }

    return <section aria-labelledby="queue-title">
        <div className="cn-content-head"><div><h2 id="queue-title">Kitchen board</h2><p>Work incoming orders through to collection.</p></div><Link className="cn-button cn-button-outline" to="/tour/customer">Customer view <ArrowRight size={17} aria-hidden="true" /></Link></div>
        <div className="cn-board">
            {stages.map((stage, index) => {
                const tickets = state.orders.filter(order => order.status === stage.id);
                return <section className={'cn-lane cn-lane-' + stage.id} key={stage.id} aria-label={stage.label}>
                    <h3><span aria-hidden="true" />{stage.label}<small>{tickets.length}</small></h3>
                    {tickets.length === 0 && <p className="cn-lane-empty">No tickets here</p>}
                    {tickets.map(order => <article className="cn-ticket" key={order.id}>
                        <div className="cn-ticket-head"><strong>{ticketNumber(order.id)}</strong><span>{order.source === 'sample' ? 'Sample ticket' : 'Your tour order'}</span></div>
                        <ul>{order.items.map(item => <li key={item.id}><span>{item.quantity} × {item.name}</span></li>)}</ul>
                        <div className="cn-ticket-foot"><strong>{amount(totalFor(order.items))}</strong>{stage.action
                            ? <button type="button" className="cn-button cn-button-dark" aria-label={stage.action + ' ' + ticketNumber(order.id)} onClick={() => advance(order, stages[index + 1].id)}>{stage.action}</button>
                            : <span><Check size={16} aria-hidden="true" /> Done</span>}</div>
                    </article>)}
                </section>;
            })}
        </div>
    </section>;
}

const blankDish = { name: '', price: '', category: 'Snacks', description: '', available: true };

export function Restaurant({ state, update, announce }) {
    const [draft, setDraft] = useState(null);
    const [error, setError] = useState('');
    function edit(dish) {
        setError('');
        setDraft(dish);
    }
    function saveDish(event) {
        event.preventDefault();
        const name = draft.name.trim();
        const description = draft.description.trim();
        const price = Number(draft.price);
        if (!name || !description || !Number.isFinite(price) || price < 0.01 || price > 9999) {
            setError('Enter a name, a description and a price from ₹0.01 to ₹9,999.');
            return;
        }
        const dish = { ...draft, id: draft.id ?? crypto.randomUUID(), name, description, price };
        const text = name + (draft.id ? ' was updated.' : ' was added to the menu.');
        update(current => logActivity({
            ...current,
            menu: draft.id ? current.menu.map(item => item.id === dish.id ? dish : item) : [...current.menu, dish],
        }, text));
        edit(null);
        announce(text);
    }
    function toggleDish(dish) {
        const text = dish.name + (dish.available ? ' was hidden from the menu.' : ' is now available.');
        update(current => {
            const cart = { ...current.cart };
            if (dish.available) delete cart[dish.id];
            return logActivity({ ...current, cart, menu: current.menu.map(item => item.id === dish.id ? { ...item, available: !item.available } : item) }, text);
        });
        if (draft?.id === dish.id) setDraft(current => ({ ...current, available: !dish.available }));
        announce(text);
    }

    return <section aria-labelledby="restaurant-title">
        <div className="cn-content-head"><div><h2 id="restaurant-title">Menu management</h2><p>Updates appear instantly in the Customer view.</p></div>
            <button type="button" className="cn-button cn-button-dark" onClick={() => edit(blankDish)}><Plus size={17} aria-hidden="true" /> Add dish</button>
        </div>
        <section className="cn-panel cn-switch-panel" aria-label="Pickup settings">
            <span className="cn-panel-icon"><Store size={20} aria-hidden="true" /></span>
            <div><h3>Pickup orders</h3><p>{state.accepting ? 'Customers can place pickup orders.' : 'Customers can browse while pickup is paused.'}</p></div>
            <button type="button" className="cn-button cn-button-outline" onClick={() => {
                const text = state.accepting ? 'Pickup ordering was paused.' : 'Pickup ordering was reopened.';
                update(current => logActivity({ ...current, accepting: !current.accepting }, text));
                announce(text);
            }}>{state.accepting ? 'Pause pickup' : 'Open pickup'}</button>
        </section>
        {draft && <form className="cn-panel cn-dish-form" onSubmit={saveDish} aria-label={draft.id ? 'Edit dish' : 'Add dish'}>
            <h3>{draft.id ? 'Edit dish' : 'New dish'}</h3>
            <div className="cn-form-fields">
                <label>Dish name <input required maxLength={70} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
                <label>Price (₹) <input required type="number" min="0.01" max="9999" step="0.01" value={draft.price} onChange={event => setDraft({ ...draft, price: event.target.value })} /></label>
                <label>Category <select value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })}>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
                <label className="cn-description-field">Description <textarea required maxLength={150} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label>
            </div>
            {error && <p role="alert">{error}</p>}
            <div className="cn-form-actions"><button className="cn-button cn-button-dark" type="submit">Save dish</button><button className="cn-button cn-button-outline" type="button" onClick={() => edit(null)}>Cancel</button></div>
        </form>}
        <div className="cn-panel cn-restaurant-list">
            {state.menu.map(dish => <article className="cn-menu-row" key={dish.id}>
                {dish.image ? <img src={dish.image} alt="" /> : <span className="cn-menu-placeholder"><ChefHat size={23} aria-hidden="true" /></span>}
                <div><h3>{dish.name}</h3><p>{dish.category} · {amount(dish.price)}</p></div>
                <span className={'cn-status ' + (dish.available ? 'cn-status-ready' : 'cn-status-collected')}><span aria-hidden="true" />{dish.available ? 'Available' : 'Hidden'}</span>
                <div className="cn-row-actions">
                    <button type="button" className="cn-button cn-button-outline" aria-label={(dish.available ? 'Hide ' : 'Show ') + dish.name} onClick={() => toggleDish(dish)}>{dish.available ? 'Hide' : 'Show'}</button>
                    <button type="button" className="cn-button cn-button-outline" aria-label={'Edit ' + dish.name} onClick={() => edit(dish)}><Pencil size={15} aria-hidden="true" /> Edit</button>
                </div>
            </article>)}
        </div>
    </section>;
}

export function Admin({ state, update, announce }) {
    const collected = state.orders.filter(order => order.status === 'collected');
    const metrics = [
        { label: 'Total tickets', value: state.orders.length, icon: ClipboardList },
        { label: 'Awaiting collection', value: state.orders.length - collected.length, icon: Clock3 },
        { label: 'Collected value', value: amount(collected.reduce((total, order) => total + totalFor(order.items), 0)), icon: ReceiptText },
    ];
    return <section aria-labelledby="admin-title">
        <div className="cn-content-head"><div><h2 id="admin-title">Operations overview</h2><p>Monitor the workspace and moderate campus chat.</p></div></div>
        <div className="cn-metrics">{metrics.map(({ label, value, icon }) => {
            const Icon = icon;
            return <div className="cn-panel cn-metric" key={label}>
            <span className="cn-panel-icon"><Icon size={19} aria-hidden="true" /></span><p>{label}</p><strong>{value}</strong>
            </div>;
        })}</div>
        <div className="cn-admin-grid">
            <section className="cn-panel cn-activity"><h3>Recent activity</h3><ol>{state.activity.map(({ text, time }, index) => <li key={time + '-' + index}>
                <span aria-hidden="true" /><p>{text}</p><time dateTime={time}>{new Date(time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
            </li>)}</ol></section>
            <section className="cn-panel cn-moderation">
                <div className="cn-panel-heading"><span className="cn-panel-icon"><Radio size={19} aria-hidden="true" /></span><h3>Chat moderation</h3></div>
                <button type="button" className="cn-button cn-button-outline" onClick={() => {
                    const text = state.chatOpen ? 'Campus chat was paused.' : 'Campus chat was reopened.';
                    update(current => logActivity({ ...current, chatOpen: !current.chatOpen }, text));
                    announce(text);
                }}>{state.chatOpen ? 'Pause chat' : 'Reopen chat'}</button>
                {state.messages.length ? <ul>{state.messages.map(message => <li key={message.id}>
                    <div><strong>{message.author}</strong><p>{message.text}</p></div>
                    <button type="button" className="cn-button cn-button-outline" aria-label={'Remove message: ' + message.text} onClick={() => {
                        const text = 'A campus chat message was removed.';
                        update(current => logActivity({ ...current, messages: current.messages.filter(item => item.id !== message.id) }, text));
                        announce(text);
                    }}><Trash2 size={16} aria-hidden="true" /></button>
                </li>)}</ul> : <p className="cn-empty">No chat messages.</p>}
            </section>
        </div>
    </section>;
}
