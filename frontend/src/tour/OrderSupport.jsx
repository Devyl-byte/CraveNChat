import { useState } from 'react';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { canAccessOutlet, nameFor, paymentLabels } from './marketData';
import { canDiscuss, canSupport, caseAction, caseCategories, unreadCase } from './marketSupport';
import { MessageForm, MessageList } from './MarketMessages';
import { TicketStatus } from './OrderDetails';
import { amount, isActive, ticketNumber, timeLabel, totalFor } from './tourData';

const caseLabels = { open: 'With restaurant', escalated: 'With campus support', resolved: 'Resolved' };

export function OrderConversation({ market, actor, order, entry, perform }) {
    const [category, setCategory] = useState(caseCategories[0]);
    const [resolving, setResolving] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const allowed = canDiscuss(market, actor, order, entry);
    const support = canSupport(actor, order.campusId);
    const canClaim = support && entry?.status === 'escalated' && !entry.assignedTo;
    const canResolve = (actor.role === 'restaurant' && entry?.status === 'open') || (support && entry?.status === 'escalated' && allowed);

    function act(action, text) {
        const result = perform(state => caseAction(state, actor.id, order.id, action, { text, category }));
        setFeedback({ text: result.error ?? result.message, error: Boolean(result.error) });
        if (!result.error && action === 'resolve') setResolving(false);
        return !result.error;
    }

    return <div className="cn-order-conversation">
        {entry && <div className="cn-ticket-head">
            <strong>{entry.category}</strong><span className="cn-status">{caseLabels[entry.status]}</span>
        </div>}
        {entry?.assignedTo && <p className="cn-help">Assigned to {nameFor(market, entry.assignedTo)}</p>}
        {feedback && <p className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        {canClaim && <button type="button" className="cn-button cn-button-dark" onClick={() => act('claim')}>Claim case</button>}
        {allowed && <>
            {entry ? <MessageList market={market} actor={actor} messages={entry.messages} /> :
                <label className="cn-topic">Topic <select value={category} onChange={event => setCategory(event.target.value)}>
                    {caseCategories.map(topic => <option key={topic}>{topic}</option>)}
                </select></label>}
            {entry?.status !== 'resolved' && (resolving
                ? <MessageForm label="Resolution summary" button="Save resolution" send={text => act('resolve', text)} />
                : <MessageForm label={entry ? 'Write a reply' : 'Message to the restaurant'} button={entry ? 'Send reply' : 'Start conversation'} send={text => act('send', text)} />)}
            <div className="cn-form-actions cn-separate-actions">
                {entry?.status === 'open' && <button type="button" className="cn-button cn-button-outline" onClick={() => act('escalate')}>Escalate to support</button>}
                {canResolve && <button type="button" className="cn-button cn-button-outline" onClick={() => setResolving(value => !value)}>{resolving ? 'Keep case open' : 'Resolve case'}</button>}
                {entry?.status === 'resolved' && actor.role === 'customer' &&
                    <button type="button" className="cn-button cn-button-outline" onClick={() => act('reopen')}>Reopen conversation</button>}
                {support && entry?.status === 'escalated' && !isActive(order) && order.payment.method === 'prepaid' && order.payment.status === 'paid' &&
                    <button type="button" className="cn-button cn-button-outline" onClick={() => act('refund')}>Record sample refund</button>}
            </div>
        </>}
    </div>;
}

export default function OrderSupport({ market, actor, outlet, perform }) {
    const [filter, setFilter] = useState('open');
    const admin = actor.role === 'admin';
    const scoped = market.cases.filter(entry => admin
        ? canSupport(actor, entry.campusId) && (entry.status === 'escalated' || entry.status === 'resolved' && entry.assignedTo === actor.id)
        : entry.outletId === outlet.id && canAccessOutlet(actor, outlet));
    const cases = scoped.filter(entry => (entry.status === 'resolved') === (filter === 'resolved'));

    return <section aria-labelledby="case-title">
        <div className="cn-content-head"><div><h2 id="case-title">{admin ? 'Campus support queue' : 'Order inbox'}</h2>
            <p>{admin ? 'Claim an escalated case to join the order conversation.' : 'Reply to customers who have a question about this outlet’s orders.'}</p></div></div>
        <div className="cn-filters cn-view-tools" role="group" aria-label="Case status">
            <button type="button" aria-pressed={filter === 'open'} onClick={() => setFilter('open')}>Open ({scoped.filter(entry => entry.status !== 'resolved').length})</button>
            <button type="button" aria-pressed={filter === 'resolved'} onClick={() => setFilter('resolved')}>Resolved</button>
        </div>
        {!cases.length && <div className="cn-empty">{filter === 'resolved' ? <p>No resolved cases.</p> :
            <><p>There are no conversations waiting here.</p><Link className="cn-text-action" to="/tour/customer?section=orders">Open customer orders <ArrowRight size={16} aria-hidden="true" /></Link></>}</div>}
        <div className="cn-column">{cases.map(entry => {
            const order = market.orders.find(item => item.id === entry.orderId);
            if (!order) return null;
            const shop = market.outlets.find(item => item.id === order.outletId);
            return <article className="cn-panel cn-case" key={entry.orderId} aria-label={'Order ' + ticketNumber(order.id) + ' conversation'}>
                <div className="cn-ticket-head">
                    <div className="cn-panel-heading"><span className="cn-panel-icon"><MessageSquare size={18} aria-hidden="true" /></span>
                        <div><h3>Order {ticketNumber(order.id)}</h3><p>{shop.name} · {nameFor(market, entry.customerId)}</p></div></div><TicketStatus status={order.status} />
                </div>
                <p className="cn-help">{amount(totalFor(order.items))} · {paymentLabels[order.payment.status]}{entry.changedAt && ' · Updated ' + timeLabel(entry.changedAt)}</p>
                <details className="cn-order-details" onToggle={event => {
                    if (event.currentTarget.open && canDiscuss(market, actor, order, entry)) perform(state => caseAction(state, actor.id, order.id, 'read'));
                }}>
                    <summary>Order conversation{canDiscuss(market, actor, order, entry) && unreadCase(market, actor.id, entry) && ' · New reply'}</summary>
                    <OrderConversation key={actor.id} market={market} actor={actor} order={order} entry={entry} perform={perform} />
                </details>
            </article>;
        })}</div>
    </section>;
}
