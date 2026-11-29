import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { roles } from './tourData';

const pickupSteps = [
    { role: 'Customer', title: 'Place a pickup order', detail: 'Add a dish, choose a window and leave a note. Submitting reserves the stock.' },
    { role: 'Kitchen', title: 'Accept and prepare', detail: 'Review the ticket and the note. Accept it to start prep, or decline and return the stock.' },
    { role: 'Kitchen', title: 'Mark it ready', detail: 'Adjust the ETA if prep runs late. The customer sees updates in My orders.' },
    { role: 'Customer + Kitchen', title: 'Complete pickup', detail: 'Open My orders for the pickup code. Enter it in Kitchen to collect the order.' },
];

export default function TourGuide() {
    return <div className="cn-guide">
        <section aria-labelledby="guide-flow">
            <div className="cn-content-head">
                <div><h2 id="guide-flow">From menu to pickup</h2><p>Try the steps in one browser tab so each role sees the same ticket.</p></div>
            </div>
            <ol className="cn-guide-steps">{pickupSteps.map((step, index) => <li className="cn-panel" key={step.title}>
                <div><span className="cn-guide-number">{index + 1}</span><small>{step.role}</small></div>
                <h3>{step.title}</h3><p>{step.detail}</p>
            </li>)}</ol>
            <Link className="cn-button cn-button-primary" to="/tour/customer">Start with Customer <ArrowRight size={17} aria-hidden="true" /></Link>
        </section>
        <section aria-labelledby="guide-roles">
            <div className="cn-content-head"><div><h2 id="guide-roles">Who controls what</h2></div></div>
            <div className="cn-guide-roles">{roles.map(role => {
                const Icon = role.icon;
                return <article className={'cn-panel cn-role-' + role.id} key={role.id}>
                    <div className="cn-panel-heading"><span className="cn-role-icon"><Icon size={19} aria-hidden="true" /></span><h3>{role.name}</h3></div>
                    <ul>{role.controls.map(control => <li key={control}>{control}</li>)}</ul>
                    <Link className="cn-text-action" to={'/tour/' + role.id}>Open {role.name} <ArrowUpRight size={16} aria-hidden="true" /></Link>
                </article>;
            })}</div>
        </section>
        <section className="cn-panel cn-guide-cases" aria-labelledby="guide-cases">
            <h2 id="guide-cases">Try the exceptions</h2>
            <ul>
                <li><strong>Cancel or decline.</strong> Close a pending ticket and check the stock returns in Restaurant.</li>
                <li><strong>Close an unclaimed order.</strong> Once prep starts, closing the ticket frees a queue slot. Used stock stays deducted.</li>
                <li><strong>Sell out.</strong> Set a dish’s stock to zero and see what customers can still add to their bags.</li>
                <li><strong>Pause intake.</strong> Pause pickup in Restaurant or place a service hold in Admin. The kitchen can still finish open tickets.</li>
                <li><strong>Moderate chat.</strong> Report a message in Customer, then review and hide it in Admin.</li>
            </ul>
        </section>
        <p className="cn-guide-note">This prototype uses a shared practice session. A live rollout needs separate staff accounts, shared inventory and order tracking across devices.</p>
    </div>;
}
