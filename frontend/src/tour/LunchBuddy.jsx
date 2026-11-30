import { useState } from 'react';
import { Flag, MessageSquare, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buddyIntents, marketLog, nameFor } from './marketData';
import { connectionAction, reportConnection, stopMatching } from './marketConnections';
import { MessageForm, MessageList } from './MarketMessages';
import { isActive, timeLabel } from './tourData';

const reportReasons = ['Spam', 'Harassment', 'Personal information', 'Other'];

function IntentSelect({ value, onChange, name, initial }) {
    return <select value={value} defaultValue={initial} onChange={onChange} name={name}>
        <option value="">Off</option>
        {Object.entries(buddyIntents).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
    </select>;
}

export function BuddyOptions({ value, onChange, description }) {
    return <label>{description}<IntentSelect value={value} onChange={event => onChange(event.target.value)} /></label>;
}

function ReportMessage({ market, actor, connection, message, perform, notify }) {
    const [open, setOpen] = useState(false);
    if (message.authorId === actor.id) return null;
    const reported = market.reports.some(report => report.messageId === message.id && report.reporterId === actor.id);
    if (!open) return <button type="button" className="cn-button cn-button-outline" disabled={reported} aria-label="Report lunch-buddy message"
        onClick={() => setOpen(true)}><Flag size={15} aria-hidden="true" /> {reported ? 'Reported' : 'Report'}</button>;
    return <form className="cn-inline-form" onSubmit={event => {
        event.preventDefault();
        const reason = new FormData(event.currentTarget).get('reason');
        notify(perform(state => reportConnection(state, actor.id, connection.id, message.id, reason)));
        setOpen(false);
    }}>
        <label>Report reason <select name="reason" required defaultValue=""><option value="">Choose a reason</option>
            {reportReasons.map(reason => <option key={reason}>{reason}</option>)}</select></label>
        <div className="cn-form-actions"><button type="submit" className="cn-button cn-button-dark">Send report</button>
            <button type="button" className="cn-button cn-button-outline" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>;
}

export default function LunchBuddy({ market, actor, update, perform }) {
    const [feedback, setFeedback] = useState(null);
    const current = market.connections.find(item => item.people.includes(actor.id) && ['offered', 'connected'].includes(item.status));
    const hasEligibleOrder = market.orders.some(order => order.customerId === actor.id && order.intent && order.payment.method === 'prepaid' &&
        order.payment.status === 'paid' && isActive(order));
    const peer = current && nameFor(market, current.people.find(person => person !== actor.id));
    const accepted = current?.accepted.includes(actor.id);
    const notify = result => setFeedback({ text: result.error ?? result.message, error: Boolean(result.error) });

    function act(action, text = '') {
        const result = perform(state => connectionAction(state, actor.id, current.id, action, text));
        if (action === 'send' && !result.error) setFeedback(null);
        else notify(result);
        return !result.error;
    }

    function savePreference(event) {
        event.preventDefault();
        const preference = new FormData(event.currentTarget).get('intent');
        update(state => marketLog({ ...state, preferences: { ...state.preferences, [actor.id]: preference } }, actor, 'Updated lunch-buddy preference.'));
        setFeedback({ text: 'Preference saved for future checkouts.' });
    }

    return <section aria-labelledby="buddies-title">
        <div className="cn-content-head"><div><h2 id="buddies-title">Lunch buddies</h2><p>Connect privately with another customer after prepaid checkout in the same college hub.</p></div></div>
        <div className="cn-market-split">
            <div className="cn-column">
                {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'}>{feedback.text}</p>}
                {current ? <section className="cn-panel cn-connection-card" aria-label={current.status === 'connected' ? 'Private lunch-buddy chat' : 'Lunch-buddy invitation'}>
                    <div className="cn-panel-heading"><span className="cn-panel-icon"><Users size={19} aria-hidden="true" /></span>
                        <div><h3>{peer}</h3><p>{buddyIntents[current.intent]}{current.intent === 'meet' && ' · Around ' + timeLabel(current.eta)}</p></div></div>
                    {current.status === 'offered' ? <>
                        <p className="cn-help">{accepted ? 'You accepted. Waiting for the other customer.' : 'Accept to open a private chat when the other customer accepts.'}</p>
                        <div className="cn-form-actions">
                            <button type="button" className="cn-button cn-button-dark" disabled={accepted} onClick={() => act('accept')}>{accepted ? 'Accepted' : 'Connect'}</button>
                            <button type="button" className="cn-button cn-button-outline" onClick={() => act('skip')}>Skip invite</button>
                        </div>
                    </> : <>
                        {!current.messages.length && <p className="cn-help">Say hello or agree on a place to meet.</p>}
                        <MessageList actor={actor} market={market} messages={current.messages} extraAction={message =>
                            <ReportMessage market={market} actor={actor} connection={current} message={message} perform={perform} notify={notify} />} />
                        <MessageForm label="Private message" send={text => act('send', text)} />
                        <div className="cn-form-actions cn-separate-actions">
                            <button type="button" className="cn-button cn-button-outline" onClick={() => act('leave')}>End connection</button>
                            <button type="button" className="cn-button cn-button-outline" onClick={() => act('block')}>Block customer</button>
                        </div>
                    </>}
                </section> : <div className="cn-panel cn-connection-card">
                    <div className="cn-panel-heading"><span className="cn-panel-icon"><MessageSquare size={19} aria-hidden="true" /></span>
                        <h3>{hasEligibleOrder ? 'Looking for a lunch buddy' : 'No active invitation'}</h3></div>
                    <p>{hasEligibleOrder ? 'Another opted-in prepaid customer with a compatible preference can join from any campus outlet.' : 'Choose a preference at prepaid checkout to join the pool.'}</p>
                    {hasEligibleOrder ? <button className="cn-button cn-button-outline" type="button" onClick={() => notify(perform(state => stopMatching(state, actor.id)))}>Leave matching pool</button>
                        : <Link className="cn-text-action" to={'/tour/customer?account=' + actor.id}>Browse restaurants</Link>}
                </div>}
            </div>
            <form className="cn-panel cn-lunch-settings" onSubmit={savePreference}>
                <h3>Matching preferences</h3>
                <label>Default for new orders <IntentSelect name="intent" initial={market.preferences[actor.id] ?? ''} /></label>
                <p className="cn-help">Both customers choose the same activity. Lunch meetups also need nearby pickup times.</p>
                <button type="submit" className="cn-button cn-button-dark">Save preference</button>
            </form>
        </div>
    </section>;
}
