import { useEffect, useRef, useState } from 'react';
import { ChevronRight, ChefHat, Pencil, Plus, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TicketStatus } from './OrderDetails';
import { amount, categories, isActive, logActivity, ticketNumber, timeLabel, totalFor } from './tourData';
import { intakeIssue, pickupWindows } from './tourOrders';

const newDish = { name: '', price: '', category: 'Snacks', description: '', stock: 0, vegetarian: false, allergens: '', available: true };

function MenuEditor({ state, update, announce }) {
    const [draft, setDraft] = useState(null);
    const [filter, setFilter] = useState('all');
    const [feedback, setFeedback] = useState(null);
    const nameInput = useRef(null);
    const editingId = draft ? draft.id ?? 'new' : null;
    useEffect(() => { if (editingId) nameInput.current?.focus(); }, [editingId]);
    const dishes = state.menu.filter(dish => filter === 'all' ||
        (filter === 'published' && dish.available && dish.stock > 0) ||
        (filter === 'sold-out' && dish.available && dish.stock === 0) ||
        (filter === 'hidden' && !dish.available));

    function edit(dish) {
        setFeedback(null);
        setDraft(dish);
    }

    function change(field, value) {
        setDraft(current => ({ ...current, [field]: value }));
    }

    function saveDish(event) {
        event.preventDefault();
        const name = draft.name.trim();
        const description = draft.description.trim();
        const price = Number(draft.price);
        const stock = Number(draft.stock);
        if (!name || !description || !Number.isFinite(price) || price < 0.01 || price > 9999 ||
            draft.stock === '' || !Number.isInteger(stock) || stock < 0 || stock > 999) {
            setFeedback({ error: true, text: 'Enter a name, description, valid price and whole-number stock from 0 to 999.' });
            return;
        }
        const dish = { ...draft, id: draft.id ?? crypto.randomUUID(), name, description, price, stock, allergens: draft.allergens.trim() };
        const text = name + (draft.id ? ' updated' : ' added') + ' · ' + amount(price) + ' · ' + stock + ' available' + (dish.available ? '.' : ' · hidden.');
        update(current => logActivity({
            ...current,
            menu: draft.id ? current.menu.map(item => item.id === dish.id ? dish : item) : [...current.menu, dish],
        }, 'Restaurant', text));
        setDraft(null);
        setFeedback({ text });
        announce(text);
    }

    function toggleDish(dish) {
        const published = !dish.available;
        const text = dish.name + (published ? ' is published on the menu.' : ' was hidden from the menu.');
        update(current => logActivity({ ...current, menu: current.menu.map(item => item.id === dish.id ? { ...item, available: published } : item) }, 'Restaurant', text));
        if (draft?.id === dish.id) change('available', published);
        setFeedback({ text });
        announce(text);
    }

    return <section aria-labelledby="restaurant-menu-title">
        <div className="cn-content-head">
            <div><h2 id="restaurant-menu-title">Menu and inventory</h2><p>Set the quantities available for new orders.</p></div>
            <button type="button" className="cn-button cn-button-dark" onClick={() => edit(newDish)}><Plus size={17} aria-hidden="true" /> Add dish</button>
        </div>
        {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'}>{feedback.text}</p>}
        {draft && <form className="cn-panel cn-dish-form" onSubmit={saveDish} aria-label={draft.id ? 'Edit dish' : 'Add dish'}>
            <h3>{draft.id ? 'Edit ' + draft.name : 'New dish'}</h3>
            <div className="cn-form-fields cn-form-fields-wide">
                <label>Dish name <input ref={nameInput} required maxLength={70} value={draft.name} onChange={event => change('name', event.target.value)} /></label>
                <label>Price (₹) <input required type="number" min="0.01" max="9999" step="0.01" value={draft.price} onChange={event => change('price', event.target.value)} /></label>
                <label>Stock available <input required type="number" min="0" max="999" step="1" value={draft.stock} onChange={event => change('stock', event.target.value)} /></label>
                <label>Category <select value={draft.category} onChange={event => change('category', event.target.value)}>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
                <label className="cn-description-field">Description <textarea required maxLength={150} value={draft.description} onChange={event => change('description', event.target.value)} /></label>
                <label className="cn-form-wide">Allergens <input maxLength={100} value={draft.allergens} onChange={event => change('allergens', event.target.value)} placeholder="For example, wheat, milk" /></label>
                <label className="cn-checkbox"><input type="checkbox" checked={draft.vegetarian} onChange={event => change('vegetarian', event.target.checked)} /> Vegetarian</label>
                <label className="cn-checkbox"><input type="checkbox" checked={draft.available} onChange={event => change('available', event.target.checked)} /> Publish on menu</label>
            </div>
            <div className="cn-form-actions"><button className="cn-button cn-button-dark" type="submit">Save dish</button><button className="cn-button cn-button-outline" type="button" onClick={() => edit(null)}>Cancel</button></div>
        </form>}
        <div className="cn-filters cn-view-tools" aria-label="Filter restaurant dishes" role="group">
            {[['all', 'All'], ['published', 'In stock'], ['sold-out', 'Sold out'], ['hidden', 'Hidden']].map(([value, label]) =>
                <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        <div className="cn-panel cn-restaurant-list">
            {dishes.length === 0 && <p className="cn-empty">No dishes match this view.</p>}
            {dishes.map(dish => <article className="cn-menu-row" key={dish.id} aria-label={dish.name}>
                {dish.image ? <img src={dish.image} alt="" /> : <span className="cn-menu-placeholder"><ChefHat size={23} aria-hidden="true" /></span>}
                <div><h3>{dish.name}</h3><p>{dish.category} · {amount(dish.price)} · {dish.stock} in stock</p></div>
                <span className={'cn-status ' + (!dish.available ? 'cn-status-collected' : dish.stock ? 'cn-status-ready' : 'cn-status-declined')}>
                    <span aria-hidden="true" />{!dish.available ? 'Hidden' : dish.stock ? 'Published' : 'Sold out'}
                </span>
                <div className="cn-row-actions">
                    <button type="button" className="cn-button cn-button-outline" aria-label={(dish.available ? 'Hide ' : 'Publish ') + dish.name} onClick={() => toggleDish(dish)}>{dish.available ? 'Hide' : 'Publish'}</button>
                    <button type="button" className="cn-button cn-button-outline" aria-label={'Edit ' + dish.name} onClick={() => edit(dish)}><Pencil size={15} aria-hidden="true" /> Edit</button>
                </div>
            </article>)}
        </div>
    </section>;
}

function ServiceSettings({ state, update, announce }) {
    const [draft, setDraft] = useState(state.service);
    const [feedback, setFeedback] = useState(null);
    const open = state.orders.filter(isActive).length;
    const blocked = intakeIssue(state);

    function save(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const prepMinutes = Number(fields.get('prepMinutes'));
        const intervalMinutes = Number(fields.get('intervalMinutes'));
        const windows = Number(fields.get('windows'));
        const capacity = Number(fields.get('capacity'));
        if (!Number.isInteger(prepMinutes) || prepMinutes < 5 || prepMinutes > 60 ||
            ![10, 15, 20, 30].includes(intervalMinutes) || ![0, 1, 2, 3].includes(windows) ||
            !Number.isInteger(capacity) || capacity < 1 || capacity > 40) {
            setFeedback({ error: true, text: 'Use a 5–60 minute lead time and a capacity of 1–40 tickets.' });
            return;
        }
        const text = 'Updated pickup settings: ' + prepMinutes + ' min lead time, ' + windows + ' extra windows at ' + intervalMinutes + ' min intervals, capacity ' + capacity + '.';
        update(current => logActivity({ ...current, service: { ...current.service, prepMinutes, intervalMinutes, windows, capacity } }, 'Restaurant', text));
        setFeedback({ text: 'Service settings saved.' });
        announce(text);
    }

    function toggleIntake() {
        const next = !state.service.accepting;
        const text = next ? 'Restaurant reopened intake.' : 'Restaurant paused intake.';
        update(current => logActivity({ ...current, service: { ...current.service, accepting: next } }, 'Restaurant', text));
        announce(text);
    }

    function setField(field, value) {
        setDraft(current => ({ ...current, [field]: value }));
    }

    return <section aria-labelledby="service-title">
        <div className="cn-content-head"><div><h2 id="service-title">Pickup service</h2><p>Changes apply to orders placed after you save.</p></div></div>
        <div className="cn-panel cn-switch-panel">
            <span className="cn-panel-icon"><Store size={20} aria-hidden="true" /></span>
            <div><h3>{state.service.accepting ? 'Restaurant intake is open' : 'Restaurant intake is paused'}</h3>
                <p>{open} of {state.service.capacity} active tickets</p></div>
            <button type="button" className="cn-button cn-button-outline" onClick={toggleIntake}>{state.service.accepting ? 'Pause pickup' : 'Open pickup'}</button>
        </div>
        {blocked && <p role="status" className="cn-inline-warning">{blocked}</p>}
        <form className="cn-panel cn-service-form" onSubmit={save}>
            <h3>Timing and capacity</h3>
            <div className="cn-form-fields cn-form-fields-settings">
                <label>Lead time (minutes) <input name="prepMinutes" type="number" min="5" max="60" step="1" required value={draft.prepMinutes} onChange={event => setField('prepMinutes', event.target.value)} /><small>Earliest time customers can choose.</small></label>
                <label>Extra pickup windows <select name="windows" value={draft.windows} onChange={event => setField('windows', event.target.value)}>
                    <option value="0">ASAP only</option><option value="1">1 more window</option><option value="2">2 more windows</option><option value="3">3 more windows</option>
                </select></label>
                <label>Time between windows <select name="intervalMinutes" value={draft.intervalMinutes} onChange={event => setField('intervalMinutes', event.target.value)}>{[10, 15, 20, 30].map(minutes => <option key={minutes} value={minutes}>{minutes} minutes</option>)}</select></label>
                <label>Active ticket limit <input name="capacity" type="number" min="1" max="40" step="1" required value={draft.capacity} onChange={event => setField('capacity', event.target.value)} /><small>Intake pauses while the queue is full.</small></label>
            </div>
            <button type="submit" className="cn-button cn-button-dark">Save service settings</button>
            {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'}>{feedback.text}</p>}
        </form>
        <p className="cn-help cn-settings-preview">Current customer windows: {pickupWindows(state.service).join(', ')} minutes from order time.</p>
    </section>;
}

function Sales({ state }) {
    const collected = state.orders.filter(order => order.status === 'collected');
    const count = collected.reduce((sum, order) => sum + order.items.reduce((quantity, item) => quantity + item.quantity, 0), 0);
    const revenue = collected.reduce((sum, order) => sum + totalFor(order.items), 0);

    return <section aria-labelledby="sales-title">
        <div className="cn-content-head"><div><h2 id="sales-title">Pickup sales</h2><p>Totals for collected tickets in this tour session.</p></div>
            <Link className="cn-button cn-button-outline" to="/tour/kitchen?section=history">Ticket history <ChevronRight size={17} aria-hidden="true" /></Link>
        </div>
        <div className="cn-metrics">
            {[[amount(revenue), 'Collected value'], [collected.length, 'Collected orders'], [count, 'Items handed off']].map(([value, label]) =>
                <div className="cn-panel cn-metric" key={label}><p>{label}</p><strong>{value}</strong></div>)}
        </div>
        {collected.length ? <ul className="cn-panel cn-sales-list">{collected.map(order => <li key={order.id}>
            <div><strong>Order {ticketNumber(order.id)}</strong><small>{timeLabel(order.history.at(-1).at)}</small></div>
            <TicketStatus status={order.status} /><strong>{amount(totalFor(order.items))}</strong>
        </li>)}</ul> : <p className="cn-empty">Collect a ticket in Kitchen to see a sale here.</p>}
    </section>;
}

export default function Restaurant(props) {
    if (props.section === 'service') return <ServiceSettings {...props} />;
    if (props.section === 'sales') return <Sales state={props.state} />;
    return <MenuEditor {...props} />;
}
