import { useEffect, useState } from 'react';
import { getMenu, placeOrder } from '../services/api';
import { RefreshCw, ShoppingCart } from 'lucide-react';
import AiAssistant from '../components/features/AiAssistant';

const demoMenuItems = [
    {
        id: 'demo-samosa',
        name: 'Samosa (2pcs)',
        price: 20,
        description: 'Classic crispy potato samosas served with chutney.',
        aiTags: 'snack, spicy, potato, popular'
    },
    {
        id: 'demo-maggi',
        name: 'Cheese Maggi',
        price: 45,
        description: 'Instant noodles loaded with extra melted cheese.',
        aiTags: 'noodle, cheesy, quick, hot'
    },
    {
        id: 'demo-coffee',
        name: 'Cold Coffee',
        price: 40,
        description: 'Thick and creamy cold coffee with chocolate syrup.',
        aiTags: 'beverage, cold, caffeine, sweet'
    }
];

const retryDelays = [4000, 10000, 20000];

const Menu = () => {
    const [liveMenu, setLiveMenu] = useState(null);
    const [retry, setRetry] = useState(0);
    const [failed, setFailed] = useState(false);
    const [ordering, setOrdering] = useState(false);
    const [notice, setNotice] = useState(null);
    const menuItems = liveMenu ?? demoMenuItems;

    useEffect(() => {
        const controller = new AbortController();
        let timer;
        const fetchMenu = async (attempt) => {
            try {
                const { data } = await getMenu(controller.signal);
                if (!Array.isArray(data)) throw new Error('Invalid menu response');
                if (!controller.signal.aborted) setLiveMenu(data);
            } catch {
                if (controller.signal.aborted) return;
                setFailed(true);
                if (attempt < retryDelays.length) {
                    timer = setTimeout(() => fetchMenu(attempt + 1), retryDelays[attempt]);
                }
            }
        };
        fetchMenu(0);
        return () => {
            controller.abort();
            clearTimeout(timer);
        };
    }, [retry]);

    const handleOrder = async (item) => {
        if (liveMenu === null || ordering) return;
        setOrdering(true);
        setNotice(null);
        try {
            let clientId = sessionStorage.getItem('cravechat-client-id');
            if (!clientId) {
                clientId = crypto.randomUUID();
                sessionStorage.setItem('cravechat-client-id', clientId);
            }
            const { data } = await placeOrder({ menuItemId: item.id, clientId });
            setNotice({ text: 'Demo order #' + data.id + ' placed for ' + data.items + '.' });
        } catch (error) {
            const status = error.response?.status;
            const text = status === 429 ? 'Order limit reached. Try again in a minute.'
                : status === 404 ? 'This item is no longer available.'
                    : 'Could not confirm the order. Check the Demo Kitchen before trying again.';
            setNotice({ text, error: true });
        } finally {
            setOrdering(false);
        }
    };

    return (
        <div className="max-w-6xl mx-auto">
            <header className="mb-8 flex justify-between items-center">
                <h1 className="text-3xl font-bold text-gray-800">Canteen Menu</h1>
                <AiAssistant available={liveMenu !== null} />
            </header>

            {liveMenu === null && (
                <div className="mb-6 flex items-center justify-between gap-3 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
                    <span>{failed ? 'Sample menu. Live ordering is unavailable.' : 'Sample menu while connecting.'}</span>
                    <button type="button" aria-label="Retry live menu" title="Retry live menu"
                        disabled={!failed}
                        onClick={() => { setFailed(false); setRetry(value => value + 1); }}
                        className="shrink-0 p-2 hover:text-orange-700 disabled:opacity-40">
                        <RefreshCw size={18} />
                    </button>
                </div>
            )}

            <p className={notice?.error ? 'mb-4 text-red-700' : 'mb-4 text-green-800'} role="status">{notice?.text}</p>
            {menuItems.length === 0 && <p>No menu items are available right now.</p>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {menuItems.map(item => (
                    <div key={item.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-xl font-semibold">{item.name}</h3>
                            <span className="text-orange-600 font-bold">₹{item.price}</span>
                        </div>
                        <p className="text-gray-600 text-sm mb-4">{item.description}</p>
                        <div className="flex flex-wrap gap-2 mb-6">
                            {[...new Set((item.aiTags ?? '').split(',').map(tag => tag.trim()).filter(Boolean))].map(tag => (
                                <span key={tag} className="bg-gray-100 text-gray-500 text-xs px-2 py-1 rounded-full">#{tag.trim()}</span>
                            ))}
                        </div>
                        <button
                            onClick={() => handleOrder(item)}
                            disabled={liveMenu === null || ordering}
                            className="w-full bg-orange-600 text-white py-3 rounded-lg font-medium flex items-center justify-center gap-2 hover:bg-orange-700 disabled:bg-gray-200 disabled:text-gray-600"
                        >
                            <ShoppingCart size={18} /> Place demo order
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Menu;
