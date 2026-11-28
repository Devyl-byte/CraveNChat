import { useCallback, useEffect, useState } from 'react';
import { ChefHat, ReceiptText } from 'lucide-react';
import api from '../services/api';

function KitchenQueue({ accessKey, signOut }) {
    const [orders, setOrders] = useState(null);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(null);
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        let timer;
        async function refresh() {
            try {
                const { data } = await api.get('/orders', {
                    headers: { Authorization: 'Bearer ' + accessKey }, signal: controller.signal
                });
                if (controller.signal.aborted) return;
                if (!Array.isArray(data)) throw new Error('Invalid order list');
                setOrders(data);
                setMessage('');
            } catch (error) {
                if (controller.signal.aborted) return;
                if (error.response?.status === 401) {
                    signOut('Access key was rejected.');
                    return;
                }
                setMessage('Kitchen connection lost. Reconnecting…');
            }
            timer = setTimeout(refresh, 5000);
        }
        refresh();
        return () => { controller.abort(); clearTimeout(timer); };
    }, [accessKey, revision, signOut]);

    async function complete(id) {
        setBusy(id);
        try {
            await api.post('/orders/' + id + '/complete', null, { headers: { Authorization: 'Bearer ' + accessKey } });
            setRevision(value => value + 1);
        } catch (error) {
            if (error.response?.status === 401) signOut('Sign in again to continue.');
            else setMessage('Could not confirm completion. Check the refreshed queue.');
        } finally {
            setBusy(null);
        }
    }

    return <>
        <div className="feed-title"><h2>Pickup queue</h2><button onClick={() => signOut('')}>Sign out</button></div>
        <p role="status">{message || (orders === null ? 'Connecting to the kitchen…' : orders.length === 0 ? 'All caught up. New orders will appear here.' : '')}</p>
        <ol className="order-feed">{orders?.map(order => <li key={order.id}>
            <ReceiptText aria-hidden="true" />
            <div className="ticket-detail"><small>Pickup #{order.id}</small><h3>{order.items}</h3></div>
            <strong>₹{order.totalAmount}</strong>
            <button disabled={busy !== null} onClick={() => complete(order.id)}>Mark collected</button>
        </li>)}</ol>
    </>;
}

export default function AdminOrders() {
    const [accessKey, setAccessKey] = useState('');
    const [message, setMessage] = useState('');
    const signOut = useCallback(reason => { setAccessKey(''); setMessage(reason); }, []);
    return <section className="workspace kitchen" aria-labelledby="kitchen-title">
        <header className="room-heading"><div className="room-mark"><ChefHat /></div>
            <div><h1 id="kitchen-title">Kitchen</h1><p>Staff pickup counter</p></div></header>
        {accessKey ? <KitchenQueue accessKey={accessKey} signOut={signOut} /> :
            <form className="staff-login" onSubmit={event => {
                event.preventDefault();
                setAccessKey(event.currentTarget.elements.staffKey.value.trim());
            }}>
                <label htmlFor="staffKey">Kitchen access key</label>
                <input name="staffKey" id="staffKey" type="password" autoComplete="current-password" required />
                <button type="submit">Open kitchen</button><p role="status">{message}</p>
            </form>}
    </section>;
}
