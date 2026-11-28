import { useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { askAi } from '../../services/api';

function matchMenu(preference, items) {
    const words = preference.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    const ranked = items.map(item => {
        const terms = new Set([item.name, item.aiTags].join(' ').toLowerCase().match(/[\p{L}\p{N}]+/gu));
        return { item, score: words.filter(word => terms.has(word)).length };
    }).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    return best?.score ? `Try ${best.item.name} (₹${best.item.price}).` : 'No match on this menu. Try another dish or flavour.';
}

export default function AiAssistant({ available, items }) {
    const dialog = useRef(null);
    const input = useRef(null);
    const [query, setQuery] = useState('');
    const [response, setResponse] = useState('');
    const [loading, setLoading] = useState(false);
    const suggestions = items.flatMap(item => {
        const tags = (item.aiTags ?? '').split(',').map(tag => tag.trim()).filter(Boolean);
        return tags.find(tag => ['spicy', 'cheesy', 'cold'].includes(tag)) ?? tags[0] ?? [];
    });

    async function recommend(preference) {
        const value = preference.trim();
        if (value.length < 2 || loading || !items.length) return;
        setQuery(value);
        if (!available) {
            setResponse(matchMenu(value, items));
            return;
        }
        setLoading(true);
        setResponse('');
        try {
            const { data } = await askAi(value);
            setResponse(typeof data === 'string' && data.trim() ? data : matchMenu(value, items));
        } catch {
            setResponse(matchMenu(value, items));
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <button type="button" className="cm-assistant-trigger" aria-haspopup="dialog"
                onClick={() => { dialog.current.showModal(); input.current.focus(); }}>
                <Sparkles size={17} /> Ask Crave-Bot
            </button>
            <dialog ref={dialog} className="cm-dialog" aria-labelledby="cm-bot-title">
                <div className="cm-dialog-head">
                    <Sparkles size={22} />
                    <h3 id="cm-bot-title">Crave-Bot</h3>
                    <button type="button" aria-label="Close recommender" onClick={() => dialog.current.close()}>
                        <X size={20} />
                    </button>
                </div>
                <div className="cm-dialog-body">
                    <form onSubmit={event => { event.preventDefault(); recommend(query); }}>
                        <label htmlFor="cm-preference">What are you craving?</label>
                        <div className="cm-prompt">
                            <input ref={input} id="cm-preference" value={query} maxLength={80} placeholder="A dish or flavour"
                                onChange={event => setQuery(event.target.value)} />
                            <button type="submit" aria-label="Get recommendation"
                                disabled={loading || query.trim().length < 2 || !items.length}>
                                <Send size={18} />
                            </button>
                        </div>
                    </form>
                    <div className="cm-suggestions">
                        {[...new Set(suggestions)].slice(0, 3).map(tag => (
                            <button key={tag} type="button" disabled={loading} onClick={() => recommend(tag)}>{tag}</button>
                        ))}
                    </div>
                    <p className="cm-reply" role="status">
                        {!items.length ? 'There are no dishes to recommend right now.' : loading ? 'Finding a dish…' : response}
                    </p>
                    {!available && <p className="cm-source">Recommendations use the sample menu.</p>}
                </div>
            </dialog>
        </>
    );
}
