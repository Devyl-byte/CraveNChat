import { useState } from 'react';
import { AlertOctagon, ArrowRight, CircleCheck, ClipboardList, Flag, Radio, ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { amount, isActive, logActivity, roles, timeLabel, totalFor } from './tourData';
import { intakeIssue } from './tourOrders';

function ServiceHold({ state, update, announce }) {
    const [reason, setReason] = useState('');
    const [error, setError] = useState('');

    function pause(event) {
        event.preventDefault();
        const text = reason.trim();
        if (!text) {
            setError('Enter a reason customers can see.');
            return;
        }
        update(current => logActivity({ ...current, holdReason: text }, 'Admin', 'Placed a service hold: ' + text));
        setReason('');
        setError('');
        announce('Service hold active. New orders are paused.');
    }

    function liftHold() {
        update(current => logActivity({ ...current, holdReason: '' }, 'Admin', 'Lifted the service hold.'));
        setError('');
        announce('Service hold lifted.');
    }

    return <section className="cn-panel cn-admin-control" aria-labelledby="hold-title">
        <div className="cn-panel-heading"><span className="cn-panel-icon"><AlertOctagon size={19} aria-hidden="true" /></span><h3 id="hold-title">Service hold</h3></div>
        <p>Pause new orders across the tour. Kitchen can still finish open tickets.</p>
        {state.holdReason ? <>
            <p className="cn-inline-warning" role="status"><strong>Hold active.</strong> {state.holdReason}</p>
            <button type="button" className="cn-button cn-button-outline" onClick={liftHold}>Lift service hold</button>
        </> : <form className="cn-inline-form cn-hold-form" onSubmit={pause}>
            <label>Public hold reason <input required maxLength={120} value={reason} onChange={event => { setReason(event.target.value); setError(''); }}
                placeholder="For example, kitchen maintenance" /></label>
            {error && <p className="cn-inline-error" role="alert">{error}</p>}
            <button type="submit" className="cn-button cn-button-danger">Place service hold</button>
        </form>}
    </section>;
}

function Overview({ state, update, announce }) {
    const active = state.orders.filter(isActive).length;
    const collected = state.orders.filter(order => order.status === 'collected');
    const reports = state.reports.filter(report => report.status === 'open').length;
    const issue = intakeIssue(state);
    const metrics = [
        { label: 'Active tickets', value: active + ' / ' + state.service.capacity, icon: ClipboardList },
        { label: 'Collected value', value: amount(collected.reduce((sum, order) => sum + totalFor(order.items), 0)), icon: ReceiptText },
        { label: 'Open chat reports', value: reports, icon: Flag },
    ];

    return <section aria-labelledby="admin-title">
        <div className="cn-content-head"><div><h2 id="admin-title">Operations overview</h2><p>Review service health and intervene when the canteen needs a pause.</p></div></div>
        <div className="cn-metrics">{metrics.map(metric => {
            const Icon = metric.icon;
            return <div className="cn-panel cn-metric" key={metric.label}>
                <span className="cn-panel-icon"><Icon size={19} aria-hidden="true" /></span><p>{metric.label}</p><strong>{metric.value}</strong>
            </div>;
        })}</div>
        <div className="cn-admin-grid">
            <ServiceHold state={state} update={update} announce={announce} />
            <section className="cn-panel cn-admin-control" aria-labelledby="health-title">
                <div className="cn-panel-heading"><span className="cn-panel-icon"><CircleCheck size={19} aria-hidden="true" /></span><h3 id="health-title">Service status</h3></div>
                <ul className="cn-health-list">
                    <li><strong>Pickup intake</strong><span>{issue || 'Accepting orders'}</span></li>
                    <li><strong>Campus chat</strong><span>{state.chatOpen ? 'Posting open' : 'Posting paused'}</span></li>
                    <li><strong>Closed tickets</strong><span>{collected.length} collected · {state.orders.length - active - collected.length} cancelled or declined</span></li>
                </ul>
                <Link to="/tour/admin?section=audit" className="cn-text-action">Open audit log <ArrowRight size={16} aria-hidden="true" /></Link>
            </section>
        </div>
    </section>;
}

const outcomes = {
    dismissed: 'Dismissed',
    hidden: 'Message hidden',
    restored: 'Message restored',
};

function Moderation({ state, update, announce }) {
    const [view, setView] = useState('open');
    const [feedback, setFeedback] = useState('');
    const open = state.reports.filter(report => report.status === 'open');
    const reports = view === 'open' ? open : state.reports.filter(report => report.status !== 'open');

    function notify(text) {
        setFeedback(text);
        announce(text);
    }

    function togglePosting() {
        const text = state.chatOpen ? 'Campus chat posting paused.' : 'Campus chat posting reopened.';
        update(current => logActivity({ ...current, chatOpen: !current.chatOpen }, 'Admin', text));
        notify(text);
    }

    function resolve(report, status) {
        const text = {
            dismissed: 'Dismissed a chat report.',
            hidden: 'Hid a reported chat message.',
            restored: 'Restored a chat message.',
        }[status];
        update(current => {
            const eligibleStatus = status === 'restored' ? 'hidden' : 'open';
            if (!current.reports.some(item => item.id === report.id && item.status === eligibleStatus)) return current;
            const resolvedAt = Date.now();
            return logActivity({
                ...current,
                reports: current.reports.map(item => item.id === report.id ? { ...item, status, resolvedAt } : item),
                messages: status === 'dismissed' ? current.messages : current.messages.map(message =>
                    message.id === report.messageId ? { ...message, hidden: status === 'hidden' } : message),
            }, 'Admin', text + ' Report reason: ' + report.reason + '.', resolvedAt);
        });
        notify(text);
    }

    return <section aria-labelledby="moderation-title">
        <div className="cn-content-head"><div><h2 id="moderation-title">Chat moderation</h2><p>Review a report, hide its message or dismiss the report.</p></div>
            <Link className="cn-button cn-button-outline" to="/tour/customer?section=chat">Open chat <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className="cn-panel cn-switch-panel">
            <span className="cn-panel-icon"><Radio size={19} aria-hidden="true" /></span>
            <div><h3>Campus chat</h3><p>{state.chatOpen ? 'Customers can post messages.' : 'Posting is paused. Customers can still read and report messages.'}</p></div>
            <button type="button" className="cn-button cn-button-outline" onClick={togglePosting}>{state.chatOpen ? 'Pause posting' : 'Reopen posting'}</button>
        </div>
        {feedback && <p role="status" className="cn-inline-success">{feedback}</p>}
        <div className="cn-filters cn-view-tools" aria-label="Filter reports" role="group">
            <button type="button" aria-pressed={view === 'open'} onClick={() => setView('open')}>Open ({open.length})</button>
            <button type="button" aria-pressed={view === 'resolved'} onClick={() => setView('resolved')}>Resolved</button>
        </div>
        {reports.length === 0 && <div className="cn-empty"><p>{view === 'open' ? 'No reports waiting for review.' : 'No resolved reports.'}</p>
            {view === 'open' && <Link to="/tour/customer?section=chat" className="cn-text-action">Try reporting a message in Customer <ArrowRight size={16} aria-hidden="true" /></Link>}</div>}
        <div className="cn-receipts">{reports.map(report => <article className="cn-panel cn-receipt cn-report" key={report.id} aria-label={'Report from ' + report.author}>
            <div className="cn-ticket-head">
                <h3>{report.reason}</h3><span className={'cn-status ' + (report.status === 'open' ? 'cn-status-placed' : 'cn-status-collected')}>{outcomes[report.status] ?? 'Awaiting review'}</span>
            </div>
            <blockquote>{report.text}</blockquote>
            <p className="cn-help">{report.author} · reported at {timeLabel(report.at)}</p>
            {report.status === 'open' && <div className="cn-form-actions">
                <button type="button" className="cn-button cn-button-danger" onClick={() => resolve(report, 'hidden')}>Hide message</button>
                <button type="button" className="cn-button cn-button-outline" onClick={() => resolve(report, 'dismissed')}>Dismiss report</button>
            </div>}
            {report.status === 'hidden' && <button type="button" className="cn-button cn-button-outline" onClick={() => resolve(report, 'restored')}>Restore message</button>}
            {report.resolvedAt && <p className="cn-help">Last updated at {timeLabel(report.resolvedAt)}</p>}
        </article>)}</div>
    </section>;
}

function Audit({ activity }) {
    const [actor, setActor] = useState('all');
    const [query, setQuery] = useState('');
    const events = activity.filter(event => (actor === 'all' || event.actor === actor) &&
        event.text.toLowerCase().includes(query.trim().toLowerCase()));

    return <section aria-labelledby="audit-title">
        <div className="cn-content-head"><div><h2 id="audit-title">Audit log</h2><p>Search the last 100 actions recorded in this tour session.</p></div></div>
        <div className="cn-filter-fields cn-view-tools">
            <label>Role <select value={actor} onChange={event => setActor(event.target.value)}>
                <option value="all">All roles</option>
                {[...roles.map(role => role.name), 'System'].map(name => <option key={name}>{name}</option>)}
            </select></label>
            <label>Find an action <input value={query} onChange={event => setQuery(event.target.value)} placeholder="For example, #103 or pickup" /></label>
        </div>
        {events.length ? <ol className="cn-panel cn-audit-list">{events.map(({ actor, text, at }, index) =>
            <li key={at + '-' + index}><span className="cn-audit-actor">{actor}</span><p>{text}</p><time dateTime={new Date(at).toISOString()}>{timeLabel(at)}</time></li>
        )}</ol> : <p className="cn-empty">No actions match your filters.</p>}
    </section>;
}

export default function Admin(props) {
    if (props.section === 'moderation') return <Moderation {...props} />;
    if (props.section === 'audit') return <Audit activity={props.state.activity} />;
    return <Overview {...props} />;
}
