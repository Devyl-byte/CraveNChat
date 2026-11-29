import { useState } from 'react';
import { Flag, MessageSquare } from 'lucide-react';
import { logActivity } from './tourData';

function createReport(message, reason) {
    return {
        id: crypto.randomUUID(),
        messageId: message.id,
        author: message.author,
        text: message.text,
        reason,
        status: 'open',
        at: Date.now(),
    };
}

export default function TourChat({ state, update, announce }) {
    const [draft, setDraft] = useState('');
    const [notice, setNotice] = useState('');
    const [reporting, setReporting] = useState(null);
    const [reason, setReason] = useState('');
    const messages = state.messages.filter(message => !message.hidden);
    const activeReports = new Set(state.reports.filter(report => report.status === 'open').map(report => report.messageId));

    function postMessage(event) {
        event.preventDefault();
        const text = draft.trim();
        if (!state.chatOpen || !text) return;
        const message = { id: crypto.randomUUID(), author: 'You', text, at: Date.now() };
        update(current => logActivity({ ...current, messages: [...current.messages, message] }, 'Customer', 'Posted in campus chat.'));
        setDraft('');
        setNotice('Message posted.');
        announce('Message posted.');
    }

    function reportMessage(event) {
        event.preventDefault();
        const message = messages.find(item => item.id === reporting);
        if (!message || !reason || activeReports.has(message.id)) return;
        const report = createReport(message, reason);
        update(current => logActivity({ ...current, reports: [report, ...current.reports] }, 'Customer', 'Reported a campus chat message.', report.at));
        setReporting(null);
        setReason('');
        setNotice('Report sent to Admin.');
        announce('Report sent to Admin.');
    }

    return <section aria-labelledby="campus-chat-title">
        <div className="cn-content-head"><div><h2 id="campus-chat-title">Campus chat</h2><p>Messages are shared across views in this tour session.</p></div></div>
        <div className="cn-panel cn-chat-room">
            <p className="cn-service-label"><MessageSquare size={17} aria-hidden="true" />{state.chatOpen ? 'Posting is open' : 'Posting is paused by Admin'}</p>
            <ul className="cn-demo-messages">
                {messages.map(message => <li key={message.id}>
                    <div>
                        <strong>{message.author}</strong><p>{message.text}</p>
                    </div>
                    {message.author !== 'You' && (activeReports.has(message.id)
                        ? <small className="cn-service-label">Reported</small>
                        : <button type="button" className="cn-button cn-button-outline" aria-label={'Report message from ' + message.author}
                            onClick={() => { setReporting(message.id); setReason(''); }}>
                            <Flag size={15} aria-hidden="true" /> Report
                        </button>)}
                    {reporting === message.id && <form className="cn-inline-form" onSubmit={reportMessage}>
                        <label>Report reason <select required value={reason} onChange={event => setReason(event.target.value)}>
                            <option value="">Select a reason</option><option>Spam</option><option>Harassment</option><option>Personal information</option><option>Other</option>
                        </select></label>
                        <div className="cn-form-actions">
                            <button type="submit" className="cn-button cn-button-dark">Send report</button>
                            <button type="button" className="cn-button cn-button-outline" onClick={() => setReporting(null)}>Cancel</button>
                        </div>
                    </form>}
                </li>)}
            </ul>
            {messages.length === 0 && <p className="cn-empty">No messages yet.</p>}
            <form className="cn-compose-form" onSubmit={postMessage}>
                <label htmlFor="tour-message">Your message</label>
                <div className="cn-input-row">
                    <input id="tour-message" value={draft} onChange={event => setDraft(event.target.value)} maxLength={280} disabled={!state.chatOpen} />
                    <button className="cn-button cn-button-dark" type="submit" disabled={!state.chatOpen || !draft.trim()}>Send</button>
                </div>
            </form>
            {notice && <p role="status" className="cn-inline-success">{notice}</p>}
        </div>
    </section>;
}
