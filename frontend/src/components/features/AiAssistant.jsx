import React, { useState } from 'react';
import { Bot, X, Send, Sparkles } from 'lucide-react';
import { askAi } from '../../services/api';

const AiAssistant = ({ available }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [response, setResponse] = useState("");
    const [loading, setLoading] = useState(false);

    const handleAsk = async (e) => {
        e.preventDefault();
        if (!available || loading || query.trim().length < 2) return;

        setLoading(true);
        try {
            const res = await askAi(query.trim());
            setResponse(res.data);
        } catch {
            setResponse("Recommendations are temporarily unavailable.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed bottom-6 right-6 z-50">
            {/* Toggle Button */}
            <button 
                onClick={() => setIsOpen(!isOpen)}
                aria-expanded={isOpen}
                aria-label={isOpen ? 'Close menu recommender' : 'Open menu recommender'}
                className="bg-orange-500 text-white p-4 rounded-full shadow-2xl hover:bg-orange-600 transition-transform hover:scale-110 flex items-center gap-2"
            >
                {isOpen ? <X size={24} /> : <><Bot size={24} /> <span className="font-bold text-sm">Ask Crave-Bot</span></>}
            </button>

            {/* Chat Window */}
            {isOpen && (
                <div className="absolute bottom-20 right-0 w-80 max-w-[calc(100vw-3rem)] bg-white rounded-lg shadow-xl border border-gray-100 overflow-hidden flex flex-col">
                    <div className="bg-orange-500 p-4 text-white flex items-center gap-2">
                        <Sparkles size={18} />
                        <span className="font-bold">Menu Recommender</span>
                    </div>

                    <div className="p-4 h-48 overflow-y-auto text-sm text-gray-700 bg-gray-50" role="status">
                        {!available ? <p>Waiting for the live menu.</p> : response ? (
                            <div className="bg-white p-3 rounded-2xl border border-gray-100 italic">
                                "{response}"
                            </div>
                        ) : (
                            <p className="text-gray-600">Try spicy, cheesy, or cold.</p>
                        )}
                        {loading && <div className="mt-2 animate-pulse text-orange-500">Thinking...</div>}
                    </div>

                    <form onSubmit={handleAsk} className="p-3 border-t border-gray-100 flex gap-2">
                        <input 
                            type="text" 
                            value={query}
                            maxLength={80}
                            aria-label="Food preference"
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Type here..."
                            className="min-w-0 flex-1 text-sm p-2 bg-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                        <button type="submit" aria-label="Get recommendation" title="Get recommendation"
                            disabled={!available || loading || query.trim().length < 2}
                            className="text-orange-700 disabled:text-gray-400">
                            <Send size={20} />
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};

export default AiAssistant;
