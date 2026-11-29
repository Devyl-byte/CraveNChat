import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, FlaskConical, RotateCcw } from 'lucide-react';
import { Link, Navigate, NavLink, useParams } from 'react-router-dom';
import Customer from './Customer';
import { Admin, Kitchen, Restaurant } from './Operations';
import { TourBrand } from './TourHome';
import { initialTour, readTour, roles, saveTour } from './tourData';

const views = { customer: Customer, kitchen: Kitchen, restaurant: Restaurant, admin: Admin };

export default function TourWorkspace() {
    const { role } = useParams();
    const [state, update] = useState(readTour);
    const [announcement, setAnnouncement] = useState('');
    const heading = useRef(null);
    const resetDialog = useRef(null);
    const active = roles.find(item => item.id === role);

    useEffect(() => saveTour(state), [state]);
    useEffect(() => {
        const title = active ? active.name + ' tour | CraveNChat' : 'CraveNChat | Campus Canteen';
        document.title = title;
        heading.current?.focus();
        return () => { document.title = 'CraveNChat | Campus Canteen'; };
    }, [active]);

    function announce(text) {
        setAnnouncement(current => ({ text, revision: (current.revision ?? 0) + 1 }));
    }

    if (!active) return <Navigate to="/tour/customer" replace />;
    const View = views[active.id];
    const Icon = active.icon;

    return <div className="cn-site cn-tour">
        <a href="#content" className="skip-link">Skip to content</a>
        <header className="cn-tour-header">
            <div className="cn-width cn-tour-header-inner">
                <TourBrand />
                <Link to="/" className="cn-text-action"><ArrowLeft size={17} aria-hidden="true" /> Back to home</Link>
            </div>
        </header>
        <div className="cn-width cn-tour-frame">
            <aside className="cn-tour-sidebar">
                <div className="cn-sidebar-title"><FlaskConical size={18} aria-hidden="true" /><strong>Demo tour</strong></div>
                <nav aria-label="Tour roles">
                    {roles.map(({ id, name, icon }) => {
                        const RoleIcon = icon;
                        return <NavLink key={id} to={'/tour/' + id}>
                        <RoleIcon size={19} aria-hidden="true" /><span>{name}</span><ChevronRight size={15} aria-hidden="true" />
                        </NavLink>;
                    })}
                </nav>
                <div className="cn-sidebar-note">
                    <p>Orders and changes stay in this browser session.</p>
                    <button type="button" className="cn-text-action" onClick={() => resetDialog.current.showModal()}><RotateCcw size={16} aria-hidden="true" /> Reset tour</button>
                </div>
            </aside>
            <main id="content" tabIndex={-1} className="cn-tour-main">
                <header className={'cn-workspace-head cn-role-' + active.id}>
                    <div>
                        <p className="cn-label">Canteen workspace</p>
                        <h1 ref={heading} tabIndex={-1}>{active.name}</h1>
                        <p>{active.description}</p>
                    </div>
                    <span className="cn-workspace-icon"><Icon size={31} strokeWidth={1.6} aria-hidden="true" /></span>
                </header>
                <div className="cn-sr-only" role="status" aria-live="polite">{announcement && <span key={announcement.revision}>{announcement.text}</span>}</div>
                <View key={role} state={state} update={update} announce={announce} />
            </main>
        </div>
        <dialog className="cn-reset-dialog" ref={resetDialog} aria-labelledby="tour-reset-title">
            <h2 id="tour-reset-title">Reset the tour?</h2><p>This clears your practice orders, messages and menu changes.</p>
            <div className="cn-form-actions">
                <button type="button" className="cn-button cn-button-outline" onClick={() => resetDialog.current.close()}>Cancel</button>
                <button type="button" className="cn-button cn-button-dark" onClick={() => {
                    update(initialTour());
                    resetDialog.current.close();
                    announce('Tour reset.');
                }}>Reset tour</button>
            </div>
        </dialog>
    </div>;
}
