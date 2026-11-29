import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronRight, FlaskConical, RotateCcw } from 'lucide-react';
import { Link, Navigate, NavLink, useParams, useSearchParams } from 'react-router-dom';
import Admin from './Admin';
import Customer from './Customer';
import Kitchen from './Kitchen';
import Restaurant from './Restaurant';
import TourGuide from './TourGuide';
import { TourBrand } from './TourHome';
import { initialTour, readTour, roles, saveTour } from './tourData';

const views = { customer: Customer, kitchen: Kitchen, restaurant: Restaurant, admin: Admin, guide: TourGuide };
const guide = { id: 'guide', name: 'Tour guide', icon: BookOpen, description: 'See how the canteen works and what each role can change.' };
const homeTitle = 'CraveNChat | Campus Canteen';

export default function TourWorkspace() {
    const { role } = useParams();
    const [params] = useSearchParams();
    const [state, update] = useState(readTour);
    const [announcement, setAnnouncement] = useState(null);
    const [resetCount, setResetCount] = useState(0);
    const heading = useRef(null);
    const resetDialog = useRef(null);
    const active = role === 'guide' ? guide : roles.find(item => item.id === role);
    const requested = params.get('section') ?? (params.get('panel') === 'chat' ? 'chat' : null);
    const section = active?.sections?.find(([id]) => id === requested)?.[0] ?? active?.sections?.[0]?.[0];

    useEffect(() => saveTour(state), [state]);
    useEffect(() => {
        document.title = active ? active.name + ' | CraveNChat' : homeTitle;
        heading.current?.focus();
        return () => { document.title = homeTitle; };
    }, [active, section]);

    function announce(text) {
        setAnnouncement(current => ({ text, revision: (current?.revision ?? 0) + 1 }));
    }

    function reset() {
        update(initialTour());
        setResetCount(count => count + 1);
        resetDialog.current.close();
        announce('Tour reset.');
    }

    if (!active) return <Navigate to="/tour/guide" replace />;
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
                {active.sections && <nav className="cn-section-nav" aria-label={active.name + ' sections'}>
                    {active.sections.map(([id, label], index) => <Link key={id} aria-current={section === id ? 'page' : undefined}
                        to={'/tour/' + active.id + (index === 0 ? '' : '?section=' + id)}>{label}</Link>)}
                </nav>}
                <div className="cn-sr-only" role="status" aria-live="polite">{announcement && <span key={announcement.revision}>{announcement.text}</span>}</div>
                <View key={role + '-' + resetCount} section={section} state={state} update={update} announce={announce} />
            </main>
        </div>
        <dialog className="cn-reset-dialog" ref={resetDialog} aria-labelledby="tour-reset-title">
            <h2 id="tour-reset-title">Reset the tour?</h2><p>This clears your practice orders, messages and menu changes.</p>
            <div className="cn-form-actions">
                <button type="button" className="cn-button cn-button-outline" onClick={() => resetDialog.current.close()}>Cancel</button>
                <button type="button" className="cn-button cn-button-dark" onClick={reset}>Reset tour</button>
            </div>
        </dialog>
    </div>;
}
