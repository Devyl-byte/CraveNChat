import { useState } from 'react';
import { Flag, MessageSquare, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { campus, marketLog } from './marketData';
import { MessageForm } from './MarketMessages';

const reasons = ['Spam', 'Harassment', 'Personal information', 'Other'];

function createReport(message, actor, reason) {
    return {
        id: crypto.randomUUID(), messageId: message.id, authorId: message.authorId, author: message.author, text: message.text,
        source: 'campus', campusId: actor.campusId, reporterId: actor.id, reason, status: 'open', at: Date.now(),
    };
}

export default function TourChat({ market, actor, update }) {
    const [notice, setNotice] = useState('');
    const [reporting, setReporting] = useState(null);
    const [sharing, setSharing] = useState(false);
    const muted = market.mutes?.[actor.id] ?? [];
    const messages = market.messages.filter(message => message.campusId === actor.campusId && !message.hidden && !muted.includes(message.authorId ?? message.author));
    const openReports = new Set(market.reports.filter(report => report.status === 'open' && report.reporterId === actor.id).map(report => report.messageId));

    function post(text, outletId) {
        if (!market.chatOpen) return false;
        const body = text.trim();
        if (!body) return false;
        const message = { id: crypto.randomUUID(), campusId: actor.campusId, authorId: actor.id, author: actor.name, text: body, outletId };
        update(current => marketLog({ ...current, messages: [...current.messages, message] }, actor, 'Posted in campus chat.'));
        setNotice(outletId ? 'Outlet shared.' : 'Message posted.');
        return true;
    }

    function report(event) {
        event.preventDefault();
        const message = messages.find(item => item.id === reporting);
        const reason = new FormData(event.currentTarget).get('reason');
        if (!message || !reasons.includes(reason) || openReports.has(message.id)) return;
        const report = createReport(message, actor, reason);
        update(current => marketLog({ ...current, reports: [report, ...current.reports] }, actor, 'Reported a campus message.', report.at));
        setReporting(null);
        setNotice('Report sent to campus support.');
    }

    function mute(author) {
        update(current => ({
            ...current, mutes: { ...current.mutes, [actor.id]: [...(current.mutes?.[actor.id] ?? []), author] },
        }));
        setNotice('Messages from this profile are muted.');
    }

    return <section aria-labelledby="campus-chat-title">
        <div className="cn-content-head"><div><h2 id="campus-chat-title">{campus.name} chat</h2><p>Share menu links and talk about places to eat around college.</p></div></div>
        <div className="cn-panel cn-chat-room">
            <p className="cn-service-label"><MessageSquare size={17} aria-hidden="true" />{market.chatOpen ? 'Posting is open' : 'Posting paused by campus support'}</p>
            {muted.length > 0 && <button type="button" className="cn-button cn-button-outline cn-unmute" onClick={() => {
                update(current => ({ ...current, mutes: { ...current.mutes, [actor.id]: [] } }));
                setNotice('Muted profiles restored.');
            }}>Restore muted profiles</button>}
            <ul className="cn-demo-messages">{messages.map(message => {
                const outlet = market.outlets.find(item => item.id === message.outletId && item.listing === 'active');
                return <li key={message.id}>
                    <div><strong>{message.authorId === actor.id ? 'You' : message.author}</strong><p>{message.text}</p>
                        {outlet && <Link to={'/tour/customer?section=menu&account=' + actor.id + '&outlet=' + outlet.id} className="cn-text-action"><Store size={16} aria-hidden="true" /> {outlet.name} menu</Link>}
                    </div>
                    {message.authorId !== actor.id && <div className="cn-form-actions cn-message-actions">
                        <button type="button" className="cn-button cn-button-outline" aria-label={'Report message from ' + message.author} disabled={openReports.has(message.id)}
                            onClick={() => setReporting(message.id)}><Flag size={15} aria-hidden="true" /> {openReports.has(message.id) ? 'Reported' : 'Report'}</button>
                        <button type="button" className="cn-button cn-button-outline" aria-label={'Mute ' + message.author} onClick={() => mute(message.authorId ?? message.author)}>Mute</button>
                    </div>}
                    {reporting === message.id && <form className="cn-inline-form" onSubmit={report}>
                        <label>Report reason <select name="reason" required defaultValue=""><option value="">Select a reason</option>
                            {reasons.map(reason => <option key={reason}>{reason}</option>)}</select></label>
                        <div className="cn-form-actions"><button type="submit" className="cn-button cn-button-dark">Send report</button>
                            <button type="button" className="cn-button cn-button-outline" onClick={() => setReporting(null)}>Cancel</button></div>
                    </form>}
                </li>;
            })}</ul>
            {!messages.length && <p className="cn-empty">No messages yet.</p>}
            <MessageForm send={post} disabled={!market.chatOpen} />
            {market.chatOpen && <button type="button" className="cn-text-action" aria-expanded={sharing} onClick={() => setSharing(value => !value)}>
                <Store size={16} aria-hidden="true" /> Share an outlet
            </button>}
            {sharing && market.chatOpen && <form className="cn-inline-form" onSubmit={event => {
                event.preventDefault();
                if (post('Take a look at this menu.', new FormData(event.currentTarget).get('outlet'))) setSharing(false);
            }}>
                <label>Outlet to share <select name="outlet" required>
                    {market.outlets.filter(outlet => outlet.listing === 'active' && outlet.campusId === actor.campusId).map(outlet => <option key={outlet.id} value={outlet.id}>{outlet.name}</option>)}
                </select></label>
                <button type="submit" className="cn-button cn-button-dark">Share menu</button>
            </form>}
            {notice && <p role="status" className="cn-inline-success">{notice}</p>}
        </div>
    </section>;
}
