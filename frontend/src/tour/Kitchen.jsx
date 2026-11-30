import { useId, useState } from 'react';
import { ArrowRight, Clock3, ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TicketItems, TicketStatus, TicketTimeline } from './OrderDetails';
import { amount, closedStatuses, isActive, statuses, ticketNumber, timeLabel, totalFor } from './tourData';
import { declineReasons, delayReasons, pickupCancelReasons, staffCancelReasons } from './tourOrders';
import { nameFor, paymentLabels } from './marketData';
import { marketOrderAction, orderIntake, pickupDeadline } from './marketOrders';

const lanes = [
    { id: 'placed', title: 'Needs review', statuses: ['placed'] },
    { id: 'preparing', title: 'In the kitchen', statuses: ['accepted', 'preparing'] },
    { id: 'ready', title: 'Ready for pickup', statuses: ['ready'] },
];

const nextActions = {
    placed: ['accept', 'Accept order'],
    accepted: ['prepare', 'Start preparing'],
    preparing: ['ready', 'Mark ready'],
    ready: ['collect', 'Verify pickup'],
};

function TicketActionForm({ mode, order, error, submit, close, team, outlet }) {
    const id = useId();
    function onSubmit(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        submit(mode, {
            reason: fields.get('reason'), minutes: Number(fields.get('minutes')), code: fields.get('code'),
            paidAtCounter: fields.has('paid'), assignee: fields.get('assignee'),
        });
    }

    const cancel = mode === 'staffCancel';
    const reasons = cancel ? (order.status === 'ready' ? pickupCancelReasons : staffCancelReasons)
        : mode === 'decline' ? declineReasons : delayReasons;
    const reasonLabel = cancel ? 'Closure reason' : mode === 'decline' ? 'Decline reason' : 'Delay reason';
    const actionLabel = { assign: 'Save assignment', collect: 'Mark collected', decline: 'Decline ticket', delay: 'Save ETA', staffCancel: 'Close without pickup' }[mode];

    return <form className="cn-inline-form" onSubmit={onSubmit} aria-describedby={error ? id : undefined}>
        {mode === 'assign' ? <label>Assigned kitchen staff <select name="assignee" defaultValue={order.assignedTo} required>
            {team.map(person => <option value={person.id} key={person.id}>{person.name}</option>)}
        </select></label> : mode === 'collect' ? <>
            <label>Customer pickup code <input name="code" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="4-digit code" required /></label>
            {order.source === 'sample' && <p className="cn-help">Sample ticket code: <strong>{order.code}</strong></p>}
            {order.payment.status === 'due' && <label className="cn-checkbox cn-paid-check"><input name="paid" type="checkbox" required /> Counter payment received</label>}
        </> : <>
            {mode === 'delay' && <label>Add time <select name="minutes"><option value="5">5 min</option><option value="10">10 min</option><option value="15">15 min</option></select></label>}
            <label>{reasonLabel} <select name="reason" required defaultValue="">
                <option value="">Select a reason</option>
                {reasons.map(reason => <option key={reason}>{reason}</option>)}
            </select></label>
        </>}
        {cancel && <p className="cn-help">{order.status === 'accepted'
            ? 'Closing this ticket returns its reserved stock.'
            : order.status === 'ready' ? 'No-show eligible after ' + timeLabel(pickupDeadline(order, outlet)) + '. Used stock stays deducted.'
                : 'Prep has started, so closing this ticket keeps its stock used.'}</p>}
        {error && <p className="cn-inline-error" role="alert" id={id}>{error}</p>}
        <div className="cn-form-actions">
            <button type="submit" className={'cn-button ' + (cancel || mode === 'decline' ? 'cn-button-danger' : 'cn-button-dark')}>
                {actionLabel}
            </button>
            <button type="button" className="cn-button cn-button-outline" onClick={close}>Back</button>
        </div>
    </form>;
}

function KitchenTicket({ order, apply, market, team, outlet }) {
    const [mode, setMode] = useState('');
    const [error, setError] = useState('');
    const [action, label] = nextActions[order.status];
    const alternative = order.status === 'placed' ? ['decline', 'Decline…']
        : ['accepted', 'preparing'].includes(order.status) ? ['delay', 'Update ETA'] : null;

    function begin(next) {
        setError('');
        if (['assign', 'decline', 'delay', 'collect', 'staffCancel'].includes(next)) setMode(next);
        else submit(next);
    }

    function submit(next, details) {
        const message = apply(order.id, next, details);
        if (message) setError(message);
        else {
            setError('');
            setMode('');
        }
    }

    return <article className="cn-ticket" aria-label={'Ticket ' + ticketNumber(order.id)}>
        <div className="cn-ticket-head"><strong>{ticketNumber(order.id)}</strong><TicketStatus status={order.status} /></div>
        <p className="cn-ticket-eta"><Clock3 size={15} aria-hidden="true" /> {order.status === 'ready' ? 'At the pickup counter' : 'ETA ' + timeLabel(order.pickupAt)}</p>
        <p className="cn-help">{paymentLabels[order.payment.status]}{order.assignedTo && ' · Assigned to ' + nameFor(market, order.assignedTo)}</p>
        <TicketItems items={order.items} />
        {order.note && <p className="cn-ticket-note"><strong>Customer note:</strong> {order.note}</p>}
        {mode
            ? <TicketActionForm key={mode} mode={mode} order={order} error={error} submit={submit} team={team} outlet={outlet} close={() => { setMode(''); setError(''); }} />
            : <>
                {error && <p className="cn-inline-error" role="alert">{error}</p>}
                <div className="cn-ticket-foot">
                    <button type="button" className="cn-button cn-button-dark" onClick={() => begin(action)}>{label}</button>
                    {alternative && <button type="button" className="cn-button cn-button-outline" onClick={() => begin(alternative[0])}>{alternative[1]}</button>}
                    {order.status !== 'placed' && <button type="button" className="cn-button cn-button-outline" onClick={() => begin('staffCancel')}>Close ticket…</button>}
                    {team.length > 1 && <button type="button" className="cn-button cn-button-outline" onClick={() => begin('assign')}>Assign…</button>}
                </div>
            </>}
    </article>;
}

function TicketHistory({ orders }) {
    const [filter, setFilter] = useState('all');
    const [query, setQuery] = useState('');
    const closed = orders.filter(order => !isActive(order));
    const results = closed.filter(order => (filter === 'all' || order.status === filter) &&
        [ticketNumber(order.id), ...order.items.map(item => item.name)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));

    return <section aria-labelledby="ticket-history-title">
        <div className="cn-content-head"><div><h2 id="ticket-history-title">Ticket history</h2><p>Find collected tickets, cancellations and declines.</p></div></div>
        <div className="cn-filter-fields cn-view-tools">
            <label>Status <select value={filter} onChange={event => setFilter(event.target.value)}>
                <option value="all">All closed tickets</option>
                {closedStatuses.map(status => <option key={status} value={status}>{statuses[status]}</option>)}
            </select></label>
            <label>Search tickets <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Order # or dish" /></label>
        </div>
        {results.length === 0 && <p className="cn-empty">No closed tickets match this view.</p>}
        <div className="cn-receipts">{results.map(order => <article className="cn-panel cn-receipt" key={order.id}>
            <div className="cn-ticket-head"><h3>Order {ticketNumber(order.id)}</h3><TicketStatus status={order.status} /></div>
            <TicketItems items={order.items} prices />
            <div className="cn-total"><span>{paymentLabels[order.payment.status]}</span><strong>{amount(totalFor(order.items))}</strong></div>
            <details className="cn-order-details"><summary>Ticket timeline</summary><TicketTimeline events={order.history} /></details>
        </article>)}</div>
    </section>;
}

export default function Kitchen({ state, market, outlet, actor, perform, announce, section }) {
    const [feedback, setFeedback] = useState('');
    const team = market.accounts.filter(person => person.enabled && person.role === 'kitchen' && person.outletId === outlet.id);
    if (section === 'history') return <TicketHistory orders={state.orders} />;

    function apply(id, action, details) {
        const result = perform(current => marketOrderAction(current, actor.id, id, action, details));
        if (result.error) return result.error;
        setFeedback(result.message);
        announce(result.message);
        return '';
    }

    const open = state.orders.filter(order => order.status !== 'paymentPending' && isActive(order)).length;
    const blocked = orderIntake(market, outlet);
    return <section aria-labelledby="queue-title">
        <div className="cn-content-head">
            <div><h2 id="queue-title">Kitchen board</h2><p><ReceiptText size={16} aria-hidden="true" /> {outlet.name} · {open} open {open === 1 ? 'ticket' : 'tickets'} · {state.service.capacity} capacity</p></div>
            <Link className="cn-button cn-button-outline" to="/tour/customer?section=orders">Customer view <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        {blocked && <p className="cn-inline-warning">{blocked} Open tickets can still be prepared and collected.</p>}
        {feedback && <p className="cn-inline-success" role="status">{feedback}</p>}
        <div className="cn-board cn-mvp-board">
            {lanes.map(lane => {
                const tickets = state.orders.filter(order => lane.statuses.includes(order.status)).sort((a, b) => a.pickupAt - b.pickupAt);
                return <section className={'cn-lane cn-lane-' + lane.id} key={lane.id} aria-label={lane.title}>
                    <h3><span aria-hidden="true" />{lane.title}<small>{tickets.length}</small></h3>
                    {!tickets.length && <p className="cn-lane-empty">No tickets here</p>}
                    {tickets.map(order => <KitchenTicket key={order.id} order={order} apply={apply} market={market} team={team} outlet={outlet} />)}
                </section>;
            })}
        </div>
    </section>;
}
