import { useRef } from 'react';
import { ArrowUpRight, BookOpen, Compass, LayoutGrid, MapPin, MessageCircle, ReceiptText, RotateCcw, ShoppingBag, UserRound, Users, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { canAccessOutlet, campus } from './marketData';
import { shopPath } from './shopNavigation';
import { isActive, roles } from './tourData';
import { TourBrand } from './TourHome';

const navigation = [
    ['directory', 'Explore', Compass],
    ['orders', 'My orders', ReceiptText],
    ['chat', 'Campus chat', MessageCircle],
    ['buddies', 'Lunch buddies', Users],
];

export default function ShopLayout({ market, actor, accounts, section, outlet, chooseAccount, buddyCount, startReset, contentRef, children }) {
    const workspaceDialog = useRef(null);
    const carts = market.carts[actor.id] ?? {};
    const liveCarts = market.outlets.filter(item => canAccessOutlet(actor, item) && Object.values(carts[item.id] ?? {}).some(qty => qty > 0));
    const reservation = market.orders.find(order => order.customerId === actor.id && order.status === 'paymentPending');
    const activeOrders = market.orders.filter(order => order.customerId === actor.id && order.status !== 'paymentPending' && isActive(order)).length;
    const currentCart = liveCarts.find(item => item.id === outlet?.id);
    const checkoutOutlet = reservation?.outletId ?? currentCart?.id ?? liveCarts[0]?.id ?? outlet?.id;
    const bagCount = reservation ? reservation.items.reduce((sum, item) => sum + item.quantity, 0)
        : Object.values(carts[checkoutOutlet] ?? {}).reduce((sum, quantity) => sum + quantity, 0);
    const closeWorkspaces = () => workspaceDialog.current.close();

    return <div className="cn-site cn-shop">
        <a href="#content" className="skip-link">Skip to content</a>
        <div className="cn-shop-preview">
            <div className="cn-shop-width cn-shop-preview-inner">
                <span><i aria-hidden="true" /> Business launch coming soon <span className="cn-shop-preview-note">· Sample orders and payments</span></span>
                <button type="button" onClick={() => workspaceDialog.current.showModal()}><LayoutGrid size={15} aria-hidden="true" /> <span>Workspaces</span></button>
            </div>
        </div>
        <header className="cn-shop-header">
            <div className="cn-shop-width cn-shop-header-inner">
                <div className="cn-shop-identity">
                    <TourBrand to={shopPath(actor.id)} />
                    <span className="cn-shop-location"><MapPin size={17} aria-hidden="true" /> <span>{campus.name}</span></span>
                </div>
                <nav className="cn-shop-nav" aria-label="Customer navigation">
                    {navigation.map(([id, label, icon]) => {
                        const NavIcon = icon;
                        const count = id === 'orders' ? activeOrders : id === 'buddies' ? buddyCount : 0;
                        const current = section === id || (id === 'directory' && section === 'menu');
                        return <Link to={shopPath(actor.id, id)} aria-current={current ? 'page' : undefined} key={id}>
                            <NavIcon size={17} aria-hidden="true" /><span>{label}</span>{count > 0 && <small>{count}</small>}
                        </Link>;
                    })}
                </nav>
                <div className="cn-shop-actions">
                    <Link to={shopPath(actor.id, 'checkout', checkoutOutlet)} className="cn-shop-bag-button" aria-current={section === 'checkout' ? 'page' : undefined}>
                        <ShoppingBag size={17} aria-hidden="true" /> <span>Bag</span>{bagCount > 0 && <small>{bagCount}</small>}
                    </Link>
                    <button type="button" className="cn-shop-avatar" aria-label={'Preview profile: ' + actor.name} onClick={() => workspaceDialog.current.showModal()}>
                        <UserRound size={17} aria-hidden="true" /><span>{actor.name}</span>
                    </button>
                </div>
            </div>
        </header>
        <main id="content" className="cn-shop-width cn-shop-main" ref={contentRef} tabIndex={-1}>
            {children}
        </main>
        <footer className="cn-shop-width cn-shop-footer">
            <span>CraveNChat · Campus pickup</span>
            <Link to="/tour/guide">Tour guide</Link>
            <button type="button" onClick={() => workspaceDialog.current.showModal()}>Staff and admin workspaces</button>
            {import.meta.env.VITE_FFT_REVIEW === '1' && <a href="/discovery.html">Swiggy Food discovery</a>}
        </footer>
        <dialog ref={workspaceDialog} className="cn-reset-dialog cn-shop-dialog" aria-labelledby="shop-workspaces-title">
            <div className="cn-shop-dialog-head">
                <div><h2 id="shop-workspaces-title">Preview workspaces</h2><p>Explore the same campus marketplace from another role.</p></div>
                <button type="button" className="cn-button cn-button-outline cn-shop-close" aria-label="Close workspaces" onClick={closeWorkspaces}><X size={20} aria-hidden="true" /></button>
            </div>
            <label className="cn-shop-profile">View as <select value={actor.id} onChange={event => { chooseAccount(event.target.value); closeWorkspaces(); }}>
                {accounts.map(person => <option value={person.id} key={person.id}>{person.name}</option>)}
            </select></label>
            <nav className="cn-shop-workspaces" aria-label="Tour roles">
                {roles.filter(role => role.id !== 'customer').map(role => {
                    const Icon = role.icon;
                    return <Link className={'cn-role-' + role.id} to={'/tour/' + role.id} key={role.id} onClick={closeWorkspaces}>
                        <span className="cn-role-icon"><Icon size={19} aria-hidden="true" /></span>
                        <span><strong>{role.name}</strong><small>{role.description}</small></span><ArrowUpRight size={18} aria-hidden="true" />
                    </Link>;
                })}
            </nav>
            <div className="cn-shop-dialog-actions">
                <Link to="/tour/guide" className="cn-text-action" onClick={closeWorkspaces}><BookOpen size={17} aria-hidden="true" /> Tour guide</Link>
                <button type="button" className="cn-text-action" onClick={() => { closeWorkspaces(); startReset(); }}><RotateCcw size={17} aria-hidden="true" /> Reset tour</button>
            </div>
        </dialog>
    </div>;
}
