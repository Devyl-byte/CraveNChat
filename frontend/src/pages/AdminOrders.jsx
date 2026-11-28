import { useState, useEffect } from 'react';
import { connectWebSocket } from '../services/socket';
import { Clock, ChefHat } from 'lucide-react';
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
        <div className="max-w-5xl mx-auto p-4">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-8">
                <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                    <ChefHat className="text-orange-600" size={32} /> Demo Kitchen
                </h1>
                <div className={status === 'connected' ? 'text-green-800 text-sm' : 'text-gray-600 text-sm'} role="status">
                    {status === 'connected' ? 'Live updates' : status === 'connecting' ? 'Connecting...' : 'Offline. Reconnecting...'}
                </div>
            </div>

            <div className="grid gap-6">
                {feed === 'loading' && <p>Loading demo orders...</p>}
                {feed === 'error' && <p role="status" className="text-amber-800">Order history is temporarily unavailable.</p>}
                {feed === 'ready' && orders.length === 0 && <p>No demo orders yet.</p>}
                {orders.map((order) => (
                    <div key={order.id} className="bg-white p-5 rounded-lg border border-gray-200 border-l-4 border-l-orange-600 flex flex-wrap gap-4 justify-between items-center">
                        <div>
                            <span className="text-xs font-bold text-gray-400 tracking-widest uppercase">Order #{order.id}</span>
                            <h2 className="text-2xl font-bold text-gray-800 mt-1">{order.items}</h2>
                            <p className="text-gray-600">{order.studentId}</p>
                        </div>
                        
                        <div className="flex items-center gap-6">
                            <div className="text-right">
                                <p className="text-sm font-bold text-orange-500 flex items-center gap-1 justify-end">
                                    <Clock size={14} /> {order.status}
                                </p>
                                <p className="text-2xl font-black text-gray-900">₹{order.totalAmount}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default AdminOrders;
