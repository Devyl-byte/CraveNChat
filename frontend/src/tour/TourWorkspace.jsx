import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, FlaskConical, RotateCcw } from 'lucide-react';
import { Link, Navigate, NavLink, useParams, useSearchParams } from 'react-router-dom';
import Admin from './Admin';
import Customer from './Customer';
import Kitchen from './Kitchen';
import Restaurant from './Restaurant';
import ShopLayout from './ShopLayout';
import TourGuide from './TourGuide';
import { TourBrand } from './TourHome';
import { roles } from './tourData';
import { accountKinds, canAccessOutlet, campus, initialMarket, marketLog, outletState, readMarket, saveMarket, setOutlet } from './marketData';
import { expireOrders } from './marketOrders';
import { refreshConnections } from './marketConnections';
import { shopPath } from './shopNavigation';

const views = { customer: Customer, kitchen: Kitchen, restaurant: Restaurant, admin: Admin, guide: TourGuide };
const guide = { id: 'guide', name: 'Tour guide', icon: BookOpen, description: 'Follow an order, switch roles and see how the nearby restaurants operate.' };
const homeTitle = 'CraveNChat | Campus Pickup';

function sectionsFor(role, actor) {
    if (role.id !== 'admin') return role.sections;
    return role.sections.filter(([id]) => {
        if (id === 'access') return actor.kind === 'platform';
        if (['support', 'moderation'].includes(id)) return actor.kind !== 'operations';
        return actor.kind !== 'support';
    });
}

function actorLabel(person, outlets) {
    const detail = person.outletId && outlets.find(outlet => outlet.id === person.outletId)?.name;
    return [person.name, accountKinds[person.kind], detail].filter(Boolean).join(' · ');
}

function refresh(state) {
    const now = Date.now();
    return refreshConnections(expireOrders(state, now), now);
}

export default function TourWorkspace() {
    const { role = 'customer' } = useParams();
    const [params, setParams] = useSearchParams();
    const [market, setMarket] = useState(() => refresh(readMarket()));
    const latest = useRef(market);
    const [selectedAccounts, setSelectedAccounts] = useState({});
    const [selectedOutlets, setSelectedOutlets] = useState({});
    const [announcement, setAnnouncement] = useState(null);
    const [resetCount, setResetCount] = useState(0);
    const heading = useRef(null);
    const resetDialog = useRef(null);

    const active = role === 'guide' ? guide : roles.find(item => item.id === role);
    const accounts = market.accounts.filter(item => item.role === role && item.enabled);
    const requestedActor = params.get('account') ?? selectedAccounts[role];
    const actor = accounts.find(item => item.id === requestedActor) ?? accounts[0];
    const outlets = actor && ['customer', 'kitchen', 'restaurant'].includes(role)
        ? market.outlets.filter(item => canAccessOutlet(actor, item)) : [];
    const sections = active && actor ? sectionsFor(active, actor) : null;
    const requested = params.get('section') ?? (params.get('panel') === 'chat' ? 'chat' : null);
    const section = sections?.find(([id]) => id === requested)?.[0] ?? sections?.[0]?.[0];
    const reservation = role === 'customer' && section === 'checkout'
        ? market.orders.find(order => order.customerId === actor?.id && order.status === 'paymentPending') : null;
    const outlet = reservation
        ? market.outlets.find(item => item.id === reservation.outletId)
        : outlets.find(item => item.id === (params.get('outlet') ?? selectedOutlets[actor?.id])) ?? outlets[0];

    const update = useCallback(change => {
        const result = refresh(typeof change === 'function' ? change(latest.current) : change);
        latest.current = result;
        setMarket(result);
    }, []);

    useEffect(() => saveMarket(market), [market]);
    useEffect(() => {
        const timer = setInterval(() => update(current => current), 5000);
        return () => clearInterval(timer);
    }, [update]);
    useEffect(() => {
        document.title = active?.id === 'customer' && section === 'directory' ? homeTitle : active ? active.name + ' | CraveNChat' : homeTitle;
        heading.current?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
        return () => { document.title = homeTitle; };
    }, [active, section]);

    function perform(operation) {
        const current = refresh(latest.current);
        const result = operation(current);
        update(result.state ?? current);
        return result;
    }

    function editOutlet(change) {
        update(current => {
            const shop = current.outlets.find(item => item.id === outlet?.id);
            const staff = current.accounts.find(item => item.id === actor.id && item.enabled);
            if (!canAccessOutlet(staff, shop) || staff.role !== 'restaurant') return current;
            const snapshot = outletState(current, shop, staff);
            const changed = change(snapshot);
            const next = setOutlet(current, { ...shop, menu: changed.menu, service: changed.service });
            return changed.activity === snapshot.activity ? next : marketLog(next, staff, changed.activity[0].text, changed.activity[0].at, shop.id);
        });
    }

    function announce(text) {
        setAnnouncement(current => ({ text, revision: (current?.revision ?? 0) + 1 }));
    }

    function chooseAccount(id) {
        setSelectedAccounts(current => ({ ...current, [role]: id }));
        const next = new URLSearchParams(params);
        next.set('account', id);
        next.delete('outlet');
        setParams(next, { replace: true });
    }

    function chooseOutlet(id) {
        setSelectedOutlets(current => ({ ...current, [actor.id]: id }));
        if (params.has('outlet')) {
            const next = new URLSearchParams(params);
            next.delete('outlet');
            setParams(next, { replace: true });
        }
    }

    function sectionLink(id) {
        const query = new URLSearchParams({ account: actor.id });
        if (id !== sections[0][0]) query.set('section', id);
        if (outlet) query.set('outlet', outlet.id);
        return '/tour/' + role + '?' + query;
    }

    function reset() {
        update(initialMarket());
        setSelectedAccounts({});
        setSelectedOutlets({});
        setParams({}, { replace: true });
        setResetCount(count => count + 1);
        resetDialog.current.close();
        announce('Sample marketplace reset.');
    }

    if (!active) return <Navigate to="/tour/guide" replace />;
    const View = views[active.id];
    const Icon = active.icon;
    const scoped = outlet ? outletState(market, outlet, actor) : null;
    const needsOutlet = ['restaurant', 'kitchen'].includes(role);
    const canRender = role === 'guide' || (actor && (!needsOutlet || outlet));
    const buddyCount = role === 'customer' && market.connections.filter(item => item.status === 'offered' && item.people.includes(actor?.id) && !item.accepted.includes(actor?.id)).length;
    const startReset = () => resetDialog.current.showModal();
    const resetPrompt = <dialog className="cn-reset-dialog" ref={resetDialog} aria-labelledby="tour-reset-title">
        <h2 id="tour-reset-title">Reset the tour?</h2><p>This restores the sample customers, outlets, orders and conversations.</p>
        <div className="cn-form-actions">
            <button type="button" className="cn-button cn-button-outline" onClick={() => resetDialog.current.close()}>Cancel</button>
            <button type="button" className="cn-button cn-button-dark" onClick={reset}>Reset tour</button>
        </div>
    </dialog>;
    const content = <>
        <div className="cn-sr-only" role="status" aria-live="polite">{announcement && <span key={announcement.revision}>{announcement.text}</span>}</div>
        {canRender ? <View key={[role, actor?.id, outlet?.id, resetCount].join('-')} section={section} state={scoped} market={market} actor={actor}
            outlet={outlet} chooseOutlet={chooseOutlet} update={update} editOutlet={editOutlet} perform={perform} announce={announce} />
            : <p className="cn-empty">This role has no assigned profile. Grant sample access from Restaurant or Admin.</p>}
    </>;

    if (role === 'customer' && actor) {
        return <ShopLayout market={market} actor={actor} accounts={accounts} section={section} outlet={outlet}
            chooseAccount={chooseAccount} buddyCount={buddyCount} startReset={startReset} contentRef={heading}>
            {content}
            {resetPrompt}
        </ShopLayout>;
    }

    return <div className="cn-site cn-tour cn-operations">
        <a href="#content" className="skip-link">Skip to content</a>
        <header className="cn-tour-header">
            <div className="cn-width cn-tour-header-inner">
                <TourBrand />
                <Link to={shopPath(selectedAccounts.customer)} className="cn-text-action"><ArrowLeft size={17} aria-hidden="true" /> Customer app</Link>
            </div>
        </header>
        <div className="cn-width cn-tour-frame">
            <aside className="cn-tour-sidebar">
                <div className="cn-sidebar-title"><FlaskConical size={18} aria-hidden="true" /><strong>Workspaces</strong></div>
                <Link to="/tour/guide" className="cn-guide-link" aria-current={role === 'guide' ? 'page' : undefined}><BookOpen size={18} aria-hidden="true" /> Tour guide</Link>
                <nav aria-label="Tour roles">
                    {roles.map(item => {
                        const RoleIcon = item.icon;
                        return <NavLink key={item.id} to={'/tour/' + item.id}>
                            <RoleIcon size={19} aria-hidden="true" /><span>{item.name}</span><ChevronRight size={15} aria-hidden="true" />
                        </NavLink>;
                    })}
                </nav>
                <div className="cn-sidebar-note">
                    <p>Sample data stays in this browser tab.</p>
                    <button type="button" className="cn-text-action" onClick={startReset}><RotateCcw size={16} aria-hidden="true" /> Reset tour</button>
                </div>
            </aside>
            <main id="content" tabIndex={-1} className="cn-tour-main">
                <header className={'cn-workspace-head cn-role-' + active.id}>
                    <div>
                        <p className="cn-label">{campus.name} · Sample marketplace</p>
                        <h1 ref={heading} tabIndex={-1}>{active.name}</h1>
                        <p>{active.description}</p>
                    </div>
                    <span className="cn-workspace-icon"><Icon size={31} strokeWidth={1.6} aria-hidden="true" /></span>
                </header>
                {actor && <div className="cn-workspace-identity" aria-label="Preview profile">
                    <label>View as <select value={actor.id} onChange={event => chooseAccount(event.target.value)}>
                        {accounts.map(person => <option key={person.id} value={person.id}>{actorLabel(person, market.outlets)}</option>)}
                    </select></label>
                    {outlet && (needsOutlet || (role === 'customer' && section === 'menu')) && <label>Outlet
                        <select value={outlet.id} disabled={outlets.length < 2} onChange={event => chooseOutlet(event.target.value)}>
                            {outlets.map(shop => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
                        </select></label>}
                </div>}
                {sections && <nav className="cn-section-nav" aria-label={active.name + ' sections'}>
                    {sections.map(([id, label]) => <Link key={id} aria-current={section === id ? 'page' : undefined} to={sectionLink(id)}>
                        {label}{id === 'buddies' && buddyCount > 0 && <span className="cn-count">{buddyCount}</span>}
                    </Link>)}
                </nav>}
                {content}
            </main>
        </div>
        {resetPrompt}
    </div>;
}
