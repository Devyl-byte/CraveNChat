import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { roles } from './tourData';

const scenarios = [
    {
        title: 'Two customers, two restaurants', label: 'Try as Asha', path: '/tour/customer?account=asha&section=menu&outlet=noodle',
        text: 'Place a prepaid order at Noodle Corner as Asha and another at Campus Café as Kabir. Select Meet for lunch at both checkouts and use the same pickup window. Open Lunch buddies and accept from both profiles.',
    },
    {
        title: 'Follow an order to pickup', label: 'Open the canteen menu', path: '/tour/customer?section=menu&outlet=canteen',
        text: 'Order from the canteen, open its kitchen, accept the ticket and mark it ready. Get the code from the customer’s order and verify it in Kitchen. In Restaurant sales, check the receipt and reconcile the shift after the remaining tickets close.',
    },
    {
        title: 'Onboard or hold an outlet', label: 'Open outlet listings', path: '/tour/admin?account=priya&section=outlets',
        text: 'Approve the waiting Sports Gate listing. Or place a hold on one outlet and compare its checkout with another. An owner can submit a new listing and grant a sample team member access.',
    },
    {
        title: 'Escalate a private conversation', label: 'Open customer orders', path: '/tour/customer?section=orders',
        text: 'Start a conversation from an order. Reply from the same outlet’s Order inbox. Escalate the case, then switch to Leena or Om in Admin. The first support admin to claim it owns the case.',
    },
];

export default function TourGuide() {
    return <div className="cn-guide">
        <section aria-labelledby="guide-flow">
            <div className="cn-content-head"><div><h2 id="guide-flow">Try the marketplace</h2>
                <p>Use View as to switch sample profiles. Every role shares the same practice orders and conversations in this tab.</p></div></div>
            <div className="cn-guide-scenarios">{scenarios.map(scenario => <article className="cn-panel" key={scenario.title}>
                <h3>{scenario.title}</h3><p>{scenario.text}</p>
                <Link className="cn-text-action" to={scenario.path}>{scenario.label} <ArrowRight size={17} aria-hidden="true" /></Link>
            </article>)}</div>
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
                <li><strong>Decline a sample payment.</strong> The bag is saved and the temporary stock reservation is released.</li>
                <li><strong>Cancel or decline a prepaid ticket.</strong> Early cancellation releases stock and records a sample refund.</li>
                <li><strong>Review a chat report.</strong> Report a campus or lunch-buddy message, then claim the report as a campus support admin.</li>
                <li><strong>Close an unclaimed ticket.</strong> In Campus Canteen’s kitchen, ticket #101 has passed its pickup grace period. Close it to free the queue slot. Prepared stock stays used.</li>
            </ul>
        </section>
        <p className="cn-guide-note">All profiles, messages, and payments in this tour are sample data. Reset tour restores the starting workspace.</p>
    </div>;
}
