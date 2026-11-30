import { useState } from 'react';
import { AlertOctagon, ArrowRight, ClipboardList, Flag, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { accountKinds, businesses, campus, marketLog, nameFor } from './marketData';
import { adminAccess, campusAction } from './marketAdmin';
import { orderIntake } from './marketOrders';
import { canSupport, moderationAction } from './marketSupport';
import OrderSupport from './OrderSupport';
import { amount, isActive, roles, timeLabel, totalFor } from './tourData';

function Feedback({ result }) {
    if (!result) return null;
    return <p role={result.error ? 'alert' : 'status'} className={result.error ? 'cn-inline-error' : 'cn-inline-success'}>{result.error ?? result.message}</p>;
}

function Overview({ market, actor, perform }) {
    const [feedback, setFeedback] = useState(null);
    const liveOrders = market.orders.filter(order => order.status !== 'paymentPending');
    const open = liveOrders.filter(isActive).length;
    const collected = liveOrders.filter(order => order.status === 'collected' && order.payment.status === 'paid');
    const outlets = market.outlets.filter(outlet => outlet.campusId === actor.campusId);
    const metrics = [
        ['Outlets listed', outlets.filter(outlet => outlet.listing === 'active').length, Store],
        ['Active tickets', open, ClipboardList],
        ['Collected sales', amount(collected.reduce((sum, order) => sum + totalFor(order.items), 0)), Flag],
    ];

    function action(name, reason = '') {
        setFeedback(perform(state => campusAction(state, actor.id, name, { reason })));
    }

    return <section aria-labelledby="admin-title">
        <div className="cn-content-head"><div><h2 id="admin-title">{campus.name} overview</h2><p>Monitor service across the college and nearby restaurants.</p></div></div>
        <div className="cn-metrics">{metrics.map(([label, value, icon]) => {
            const Icon = icon;
            return <div className="cn-panel cn-metric" key={label}>
                <span className="cn-panel-icon"><Icon size={19} aria-hidden="true" /></span><p>{label}</p><strong>{value}</strong>
            </div>;
        })}</div>
        <div className="cn-admin-grid">
            <section className="cn-panel cn-admin-control" aria-labelledby="hold-title">
                <div className="cn-panel-heading"><span className="cn-panel-icon"><AlertOctagon size={19} aria-hidden="true" /></span><h3 id="hold-title">Campus-wide hold</h3></div>
                <p>Pause new orders throughout the college network while kitchens finish open tickets.</p>
                <Feedback result={feedback} />
                {market.holdReason ? <>
                    <p className="cn-inline-warning"><strong>Hold active.</strong> {market.holdReason}</p>
                    <button type="button" className="cn-button cn-button-outline" onClick={() => action('campusResume')}>Lift campus hold</button>
                </> : <form className="cn-inline-form cn-hold-form" onSubmit={event => {
                    event.preventDefault();
                    action('campusHold', new FormData(event.currentTarget).get('reason'));
                }}>
                    <label>Public hold reason <input name="reason" required maxLength={120} placeholder="For example, campus closure" /></label>
                    <button type="submit" className="cn-button cn-button-danger">Place campus hold</button>
                </form>}
            </section>
            <section className="cn-panel cn-admin-control">
                <div className="cn-panel-heading"><span className="cn-panel-icon"><Store size={19} aria-hidden="true" /></span><h3>Outlet status</h3></div>
                <ul className="cn-health-list">{outlets.map(outlet => <li key={outlet.id}><strong>{outlet.name}</strong><span>{orderIntake(market, outlet) || 'Accepting pickup orders'}</span></li>)}</ul>
                <Link to="/tour/admin?section=outlets" className="cn-text-action">Manage listings <ArrowRight size={16} aria-hidden="true" /></Link>
            </section>
        </div>
    </section>;
}

function Outlets({ market, actor, perform }) {
    const [filter, setFilter] = useState('all');
    const outlets = market.outlets.filter(item => item.campusId === actor.campusId && (filter === 'all' || item.listing === filter));

    return <section aria-labelledby="listing-title">
        <div className="cn-content-head"><div><h2 id="listing-title">Outlet listings</h2><p>Approve applications and manage intake at individual outlets.</p></div></div>
        <div className="cn-filters cn-view-tools" role="group" aria-label="Listing status">
            {[['all', 'All'], ['pending', 'In review'], ['active', 'Listed'], ['suspended', 'Suspended']].map(([id, label]) =>
                <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
        {!outlets.length && <p className="cn-empty">No listings match this view.</p>}
        <div className="cn-receipts">{outlets.map(outlet => <ListingCard key={outlet.id} actor={actor} outlet={outlet} perform={perform} />)}</div>
    </section>;
}

function ListingCard({ actor, outlet, perform }) {
    const [mode, setMode] = useState('');
    const [feedback, setFeedback] = useState(null);
    const label = { pending: 'In review', active: 'Listed', suspended: 'Suspended' };
    function act(action, reason = '') {
        const result = perform(state => campusAction(state, actor.id, action, { outletId: outlet.id, reason }));
        setFeedback(result);
        if (!result.error) setMode('');
    }
    return <article className="cn-panel cn-receipt" aria-label={outlet.name}>
        <div className="cn-ticket-head"><h3>{outlet.name}</h3><span className="cn-status">{label[outlet.listing]}</span></div>
        <p className="cn-help">{businesses[outlet.restaurantId]} · {outlet.location}</p>
        {outlet.contact && <p className="cn-help">Listing contact: {outlet.contact}</p>}
        <p>{outlet.pickup}</p>
        {outlet.hold && <p className="cn-inline-warning">{outlet.hold}</p>}
        <Feedback result={feedback} />
        {mode ? <form className="cn-inline-form" onSubmit={event => {
            event.preventDefault();
            act(mode, new FormData(event.currentTarget).get('reason'));
        }}>
            <label>Reason <input name="reason" required maxLength={120} /></label>
            <div className="cn-form-actions"><button className="cn-button cn-button-danger" type="submit">Confirm {mode === 'suspend' ? 'suspension' : 'hold'}</button>
                <button type="button" className="cn-button cn-button-outline" onClick={() => setMode('')}>Back</button></div>
        </form> : <div className="cn-form-actions cn-separate-actions">
            {outlet.listing === 'pending' && <button type="button" className="cn-button cn-button-dark" onClick={() => act('approve')}>Approve listing</button>}
            {outlet.listing === 'active' && <>
                <button type="button" className="cn-button cn-button-outline" onClick={() => outlet.hold ? act('outletResume') : setMode('outletHold')}>{outlet.hold ? 'Lift outlet hold' : 'Hold new orders'}</button>
                <button type="button" className="cn-button cn-button-outline" onClick={() => setMode('suspend')}>Suspend listing</button>
            </>}
            {outlet.listing === 'suspended' && <button type="button" className="cn-button cn-button-dark" onClick={() => act('restore')}>Restore listing</button>}
        </div>}
    </article>;
}

function Moderation({ market, actor, update, perform }) {
    const [filter, setFilter] = useState('open');
    const [feedback, setFeedback] = useState(null);
    const reports = market.reports.filter(report => canSupport(actor, report.campusId) && ((report.status === 'open') === (filter === 'open')));
    function act(report, action) {
        setFeedback(perform(state => moderationAction(state, actor.id, report.id, action)));
    }
    function togglePosting() {
        const message = market.chatOpen ? 'Campus chat posting paused.' : 'Campus chat posting reopened.';
        update(state => marketLog({ ...state, chatOpen: !state.chatOpen }, actor, message));
        setFeedback({ message });
    }
    return <section aria-labelledby="moderation-title">
        <div className="cn-content-head"><div><h2 id="moderation-title">Moderation queue</h2><p>Review campus and lunch-buddy reports with a named owner.</p></div></div>
        <div className="cn-panel cn-switch-panel">
            <span className="cn-panel-icon"><Flag size={19} aria-hidden="true" /></span>
            <div><h3>Campus room</h3><p>{market.chatOpen ? 'Posting open' : 'Posting paused'}</p></div>
            <button type="button" className="cn-button cn-button-outline" onClick={togglePosting}>{market.chatOpen ? 'Pause campus posting' : 'Reopen campus posting'}</button>
        </div>
        <Feedback result={feedback} />
        <div className="cn-filters cn-view-tools" role="group" aria-label="Report status">
            <button type="button" aria-pressed={filter === 'open'} onClick={() => setFilter('open')}>Open</button>
            <button type="button" aria-pressed={filter === 'resolved'} onClick={() => setFilter('resolved')}>Resolved</button>
        </div>
        {!reports.length && <p className="cn-empty">{filter === 'open' ? 'No reports waiting in this campus.' : 'No resolved reports.'}</p>}
        <div className="cn-receipts">{reports.map(report => <article className="cn-panel cn-receipt cn-report" key={report.id}>
            <div className="cn-ticket-head"><h3>{report.reason}</h3><span className="cn-status">{report.source === 'connection' ? 'Lunch buddies' : 'Campus room'}</span></div>
            {report.assignedTo === actor.id ? <blockquote>{report.text}</blockquote> : <p className="cn-help">Claim an open report to view its message.</p>}
            <p className="cn-help">{report.assignedTo ? 'Assigned to ' + nameFor(market, report.assignedTo) : 'Unassigned'} · {report.status}</p>
            <div className="cn-form-actions cn-separate-actions">
                {report.status === 'open' && !report.assignedTo && <button type="button" className="cn-button cn-button-dark" onClick={() => act(report, 'claim')}>Claim report</button>}
                {report.status === 'open' && report.assignedTo === actor.id && <>
                    <button type="button" className="cn-button cn-button-danger" onClick={() => act(report, 'hidden')}>Hide message</button>
                    <button type="button" className="cn-button cn-button-outline" onClick={() => act(report, 'dismissed')}>Dismiss report</button>
                </>}
                {report.status === 'hidden' && report.assignedTo === actor.id && <button type="button" className="cn-button cn-button-outline" onClick={() => act(report, 'restored')}>Restore message</button>}
            </div>
        </article>)}</div>
    </section>;
}

function Audit({ market }) {
    const [role, setRole] = useState('all');
    const [outlet, setOutlet] = useState('all');
    const [query, setQuery] = useState('');
    const events = market.activity.filter(event => (role === 'all' || event.actor === role) && (outlet === 'all' || event.outletId === outlet) &&
        [event.text, event.by].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase()));
    return <section aria-labelledby="audit-title">
        <div className="cn-content-head"><div><h2 id="audit-title">Audit log</h2><p>Inspect the last 150 recorded actions across this campus.</p></div></div>
        <div className="cn-filter-fields cn-view-tools">
            <label>Role <select value={role} onChange={event => setRole(event.target.value)}><option value="all">All roles</option>
                {[...roles.map(item => item.name), 'System'].map(name => <option key={name}>{name}</option>)}</select></label>
            <label>Outlet <select value={outlet} onChange={event => setOutlet(event.target.value)}><option value="all">All outlets</option>
                {market.outlets.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            <label>Search action or name <input value={query} onChange={event => setQuery(event.target.value)} placeholder="For example, #103 or Priya" /></label>
        </div>
        {events.length ? <ol className="cn-panel cn-audit-list">{events.map((entry, index) =>
            <li key={entry.at + '-' + index}>
                <span className="cn-audit-actor">{entry.by ?? entry.actor}</span>
                <p>{entry.text}{entry.outletId && <small className="cn-message-time"> · {market.outlets.find(item => item.id === entry.outletId)?.name}</small>}</p>
                <time dateTime={new Date(entry.at).toISOString()}>{timeLabel(entry.at)}</time>
            </li>)}</ol> : <p className="cn-empty">No actions match your filters.</p>}
    </section>;
}

function Access({ market, actor, perform }) {
    const [feedback, setFeedback] = useState(null);
    function act(action, fields) {
        const result = perform(state => adminAccess(state, actor.id, action, fields));
        setFeedback(result);
        return !result.error;
    }
    return <section aria-labelledby="access-title">
        <div className="cn-content-head"><div><h2 id="access-title">Campus admin access</h2><p>Assign named administrators to operations or support at {campus.name}.</p></div></div>
        <Feedback result={feedback} />
        <div className="cn-market-split">
            <ul className="cn-panel cn-market-list">{market.accounts.filter(person => person.role === 'admin' && person.kind !== 'platform').map(person => <li key={person.id}>
                <div><strong>{person.name}</strong><p>{accountKinds[person.kind]} · {person.enabled ? 'Active' : 'Access removed'}</p></div>
                <button type="button" className="cn-button cn-button-outline" aria-label={(person.enabled ? 'Remove ' : 'Restore ') + person.name}
                    onClick={() => act('toggle', { personId: person.id })}>{person.enabled ? 'Remove access' : 'Restore access'}</button>
            </li>)}</ul>
            <form className="cn-panel cn-lunch-settings" onSubmit={event => {
                event.preventDefault();
                if (act('add', Object.fromEntries(new FormData(event.currentTarget)))) event.currentTarget.reset();
            }}>
                <h3>Add campus admin</h3>
                <label>Display name <input name="name" required maxLength={50} /></label>
                <label>Assignment <select name="kind"><option value="operations">Campus operations</option><option value="support">Campus support</option></select></label>
                <button type="submit" className="cn-button cn-button-dark">Grant sample access</button>
            </form>
        </div>
    </section>;
}

export default function Admin(props) {
    if (props.section === 'outlets') return <Outlets {...props} />;
    if (props.section === 'support') return <OrderSupport {...props} />;
    if (props.section === 'moderation') return <Moderation {...props} />;
    if (props.section === 'audit') return <Audit market={props.market} />;
    if (props.section === 'access') return <Access {...props} />;
    return <Overview {...props} />;
}
