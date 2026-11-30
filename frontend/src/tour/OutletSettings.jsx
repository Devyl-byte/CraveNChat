import { useState } from 'react';
import { Store } from 'lucide-react';
import { accountKinds, businesses, canAccessOutlet } from './marketData';
import { saveListing, staffAction } from './marketAdmin';

const listingNames = { pending: 'In review', active: 'Listed', suspended: 'Suspended' };

function OutletFields({ outlet }) {
    return <div className="cn-form-fields cn-form-fields-settings">
        <label>Outlet name <input name="name" defaultValue={outlet?.name} required maxLength={70} /></label>
        <label>Location <input name="location" defaultValue={outlet?.location} required maxLength={140} /></label>
        <label className="cn-form-wide">Pickup instructions <input name="pickup" defaultValue={outlet?.pickup} required maxLength={180} /></label>
        <label className="cn-form-wide">Listing contact name <input name="contact" defaultValue={outlet?.contact} required={!outlet} maxLength={80} /></label>
        {outlet && <>
            <label>Opens <input name="opens" type="time" defaultValue={outlet.hours.opens} required /></label>
            <label>Closes <input name="closes" type="time" defaultValue={outlet.hours.closes} required /></label>
            <label className="cn-form-wide">Temporary closure reason <input name="holiday" defaultValue={outlet.hours.holiday} maxLength={120} placeholder="Leave blank for regular hours" /></label>
        </>}
    </div>;
}

export default function OutletSettings({ market, actor, outlet, chooseOutlet, perform, section }) {
    const [adding, setAdding] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const owner = actor.kind === 'owner';

    function submit(event, operation) {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        const result = perform(state => operation(state, values));
        setFeedback({ text: result.error ?? result.message, error: Boolean(result.error) });
        return !result.error;
    }

    function toggle(person) {
        const result = perform(state => staffAction(state, actor.id, outlet.id, 'toggle', { personId: person.id }));
        setFeedback({ text: result.error ?? result.message, error: Boolean(result.error) });
    }

    const teams = market.accounts.filter(person => person.outletId === outlet.id && ['restaurant', 'kitchen'].includes(person.role));

    if (section === 'staff') return <section aria-labelledby="team-title">
        <div className="cn-content-head"><div><h2 id="team-title">Outlet team</h2><p>{outlet.name} · Access is assigned per outlet.</p></div></div>
        {feedback && <p className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        <div className="cn-market-split">
            <ul className="cn-panel cn-market-list">{teams.map(person => <li key={person.id}>
                <div><strong>{person.name}</strong><p>{accountKinds[person.kind] ?? 'Kitchen staff'} · {person.enabled ? 'Active' : 'Access removed'}</p></div>
                {person.id !== actor.id && (owner || person.role === 'kitchen') &&
                    <button type="button" className="cn-button cn-button-outline" aria-label={(person.enabled ? 'Remove ' : 'Restore ') + person.name}
                        onClick={() => toggle(person)}>{person.enabled ? 'Remove access' : 'Restore access'}</button>}
            </li>)}
            {!teams.length && <li>Add a kitchen or management profile for this outlet.</li>}</ul>
            <form className="cn-panel cn-lunch-settings" onSubmit={event => {
                const form = event.currentTarget;
                if (submit(event, (state, fields) => staffAction(state, actor.id, outlet.id, 'add', fields))) form.reset();
            }}>
                <h3>Add team member</h3>
                <label>Display name <input name="name" required maxLength={50} /></label>
                <label>Assignment <select name="kind"><option value="kitchen">Kitchen staff</option>{owner && <option value="manager">Outlet manager</option>}</select></label>
                <button type="submit" className="cn-button cn-button-dark">Grant sample access</button>
            </form>
        </div>
    </section>;

    return <section aria-labelledby="outlet-settings-title">
        <div className="cn-content-head"><div><h2 id="outlet-settings-title">Outlets and listing</h2><p>{owner ? businesses[actor.restaurantId] : outlet.name}</p></div>
            {owner && <button type="button" className="cn-button cn-button-dark" onClick={() => { setAdding(value => !value); setFeedback(null); }}>{adding ? 'Close form' : 'Request new outlet'}</button>}</div>
        {feedback && <p className={feedback.error ? 'cn-inline-error' : 'cn-inline-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        {adding && <form className="cn-panel cn-dish-form" onSubmit={event => {
            if (submit(event, (state, fields) => saveListing(state, actor.id, null, fields))) setAdding(false);
        }}>
            <h3>Request an outlet listing</h3><OutletFields />
            <button type="submit" className="cn-button cn-button-dark">Submit for approval</button>
        </form>}
        <div className="cn-market-split">
            <ul className="cn-panel cn-market-list">{market.outlets.filter(item => canAccessOutlet(actor, item)).map(item => <li key={item.id}>
                <div className="cn-panel-heading"><span className="cn-panel-icon"><Store size={18} aria-hidden="true" /></span>
                    <div><strong>{item.name}</strong><p>{listingNames[item.listing]}</p></div></div>
                <button type="button" className="cn-button cn-button-outline" aria-label={'Manage ' + item.name} disabled={item.id === outlet.id}
                    onClick={() => chooseOutlet(item.id)}>{item.id === outlet.id ? 'Selected' : 'Manage'}</button>
            </li>)}</ul>
            <form className="cn-panel cn-dish-form" key={outlet.id} onSubmit={event => submit(event, (state, fields) => saveListing(state, actor.id, outlet.id, fields))}>
                <h3>{outlet.name}</h3><OutletFields outlet={outlet} />
                <button type="submit" className="cn-button cn-button-dark">Save outlet details</button>
            </form>
        </div>
    </section>;
}
