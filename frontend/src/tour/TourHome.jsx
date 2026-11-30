import { ArrowDown, ArrowRight, ArrowUpRight, ChefHat, CircleCheck, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import { roles } from './tourData';

export function TourBrand({ to = '/' }) {
    return <Link to={to} className="cn-brand" aria-label="CraveNChat home">
        <span className="cn-brand-mark"><Utensils size={19} aria-hidden="true" /></span>
        <span>crave<span className="cn-brand-accent">n</span>chat<span className="cn-brand-dot">.</span></span>
    </Link>;
}

export default function TourHome() {
    return <div className="cn-site">
        <a href="#content" className="skip-link">Skip to content</a>
        <header className="cn-home-header cn-width">
            <TourBrand />
            <nav aria-label="Main navigation" className="cn-home-nav">
                <Link to="/tour/guide">How it works</Link>
                <Link className="cn-button cn-button-dark" to="/tour/guide">Open demo <ArrowUpRight size={17} aria-hidden="true" /></Link>
            </nav>
        </header>
        <main className="cn-width" id="content" tabIndex={-1}>
            <section className="cn-hero" aria-labelledby="hero-title">
                <div className="cn-hero-copy">
                    <span className="cn-launch"><span aria-hidden="true" /> Business launch coming soon</span>
                    <h1 id="hero-title">Campus food.<br /><em>In good order.</em></h1>
                    <p>Explore the restaurants around college, try pickup and connect with another customer in the public preview.</p>
                    <div className="cn-hero-actions">
                        <Link className="cn-button cn-button-primary" to="/tour/guide">Start the demo tour <ArrowRight size={19} aria-hidden="true" /></Link>
                        <a className="cn-text-action" href="#explore">Choose a role <ArrowDown size={17} aria-hidden="true" /></a>
                    </div>
                </div>
                <figure className="cn-hero-visual">
                    <img src="/images/canteen.webp" alt="Samosas with chutney, spiced noodles and cold coffee on a canteen table" fetchPriority="high" />
                    <div className="cn-photo-ticket" aria-hidden="true">
                        <span className="cn-photo-ticket-icon"><ChefHat size={22} /></span>
                        <div><small>ORDER #103</small><strong>Ready for pickup</strong></div>
                        <CircleCheck size={20} />
                    </div>
                </figure>
            </section>
            <section className="cn-explore" id="explore" aria-labelledby="roles-title" tabIndex={-1}>
                <div className="cn-section-head">
                    <h2 id="roles-title">Explore every side.</h2>
                    <p>Switch roles any time. Try multiple accounts, outlets, and campus admin roles.</p>
                </div>
                <div className="cn-roles">
                    {roles.map(({ id, name, icon, description }) => {
                        const Icon = icon;
                        return <Link className={'cn-role-card cn-role-' + id} key={id} to={'/tour/' + id}>
                        <div className="cn-role-card-top"><span className="cn-role-icon"><Icon size={21} aria-hidden="true" /></span><ArrowUpRight size={20} aria-hidden="true" /></div>
                        <h3>{name}</h3><p>{description}</p>
                        </Link>;
                    })}
                </div>
            </section>
        </main>
        <footer className="cn-width cn-footer"><TourBrand /><span>Campus canteen ordering and operations</span></footer>
    </div>;
}
