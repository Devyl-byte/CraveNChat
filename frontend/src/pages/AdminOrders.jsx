import { useState, useEffect } from 'react';
import { connectWebSocket } from '../services/socket';
import { ChefHat, ReceiptText, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const AdminOrders = () => {
    const [orders, setOrders] = useState([]);
    const [status, setStatus] = useState('connecting');
    const [feed, setFeed] = useState('loading');

    useEffect(() => {
        const controller = new AbortController();
        const mergeOrders = incoming => setOrders(current => {
            const unique = new Map([...current, ...incoming].map(order => [order.id, order]));
            return Array.from(unique.values()).sort((a, b) => b.id - a.id).slice(0, 50);
        });

        const refresh = async () => {
            try {
                const { data } = await api.get('/orders', { signal: controller.signal });
                if (!controller.signal.aborted) {
                    mergeOrders(data);
                    setFeed('ready');
                }
            } catch {
                if (!controller.signal.aborted) setFeed('error');
            }
        };

        const unsubscribe = connectWebSocket(
            order => mergeOrders([order]),
            '/topic/orders',
            next => {
                setStatus(next);
                if (next === 'connected') void refresh();
            }
        );
        void refresh();
        return () => {
            controller.abort();
            unsubscribe();
        };
    }, []);

    return (
        <section className="workspace" aria-labelledby="kitchen-title">
            <header className="room-heading">
                <div className="room-mark"><ChefHat /></div>
                <div><h1 id="kitchen-title">Demo Kitchen</h1><p>The latest 50 demo orders from the canteen.</p></div>
                <span className={'connection ' + status} role="status"><Radio size={15} />{status === 'connected' ? 'Live updates' : status === 'connecting' ? 'Connecting...' : 'Offline. Reconnecting...'}</span>
            </header>
            <div className="feed-title"><h2>Order feed</h2>{feed === 'ready' && <span className="item-count">{orders.length}</span>}</div>
            {feed === 'loading' && <p role="status">Loading demo orders...</p>}
            {feed === 'error' && <p role="status">Order history is temporarily unavailable.</p>}
            {feed === 'ready' && orders.length === 0 && <div className="room-empty"><ReceiptText size={36} /><h3>No demo orders yet</h3><Link to="/">Browse the menu</Link></div>}
            {orders.length > 0 && <ol className="order-feed">
                {orders.map(order => <li key={order.id}>
                    <span className="ticket-symbol"><ReceiptText size={21}/></span>
                    <div className="ticket-detail"><small>Order #{order.id}</small><h3>{order.items}</h3><span>{order.studentId}</span></div>
                    <span className="ticket-status">{order.status}</span>
                    <strong className="ticket-price">₹{order.totalAmount}</strong>
                </li>)}
            </ol>}
        </section>
    );
};
export default AdminOrders;
