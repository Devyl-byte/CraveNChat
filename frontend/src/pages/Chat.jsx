import { useState, useEffect, useRef } from 'react';
import { connectWebSocket, sendChatMessage } from '../services/socket';
import { Send } from 'lucide-react';

const Chat = () => {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [status, setStatus] = useState('connecting');
    const [error, setError] = useState('');
    const messageId = useRef(0);
    const bottom = useRef(null);

    useEffect(() => {
        const unsubscribe = connectWebSocket((message) => {
            const id = ++messageId.current;
            setMessages(previous => [...previous.slice(-99), { ...message, id }]);
        }, '/topic/campus-chat', setStatus);
        const unsubscribeErrors = connectWebSocket(
            message => setError(message.message), '/user/queue/chat-errors'
        );
        return () => {
            unsubscribe();
            unsubscribeErrors();
        };
    }, []);

    useEffect(() => {
        bottom.current?.scrollIntoView({ block: 'nearest' });
    }, [messages]);

    const sendMessage = (e) => {
        e.preventDefault();
        const content = input.trim();
        if (!content) return;
        setError('');
        if (sendChatMessage({ content })) setInput('');
        else setError('The connection dropped. Your message is still in the input.');
    };

    return (
        <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-lg h-[80vh] flex flex-col overflow-hidden border border-gray-100">
            <div className="bg-orange-500 p-6 text-white">
                <h2 className="text-xl font-bold">Campus Whispers</h2>
                <p className="text-white text-sm" role="status">
                    {status === 'connected' ? 'Live public chat' : status === 'connecting' ? 'Connecting...' : 'Offline. Reconnecting...'}
                </p>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50" role="log" aria-label="Chat messages">
                {messages.length === 0 && <p className="text-sm text-gray-600">No messages yet. Keep personal details out of public chat.</p>}
                {messages.map(msg => (
                    <div key={msg.id} className="flex flex-col items-start">
                        <span className="text-xs text-gray-600 ml-1 mb-1">{msg.sender}</span>
                        <div className="bg-white p-3 rounded-lg shadow-sm border border-gray-100 max-w-[80%] wrap-anywhere">
                            {msg.content}
                        </div>
                    </div>
                ))}
                <div ref={bottom} />
            </div>

            {error && <p className="px-4 pt-2 text-sm text-red-700" role="alert">{error}</p>}
            <form onSubmit={sendMessage} className="p-4 border-t border-gray-100 flex gap-2">
                <input 
                    type="text" 
                    value={input}
                    maxLength={280}
                    aria-label="Chat message"
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type anonymously..."
                    className="min-w-0 flex-1 p-3 bg-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <button type="submit" aria-label="Send message" title="Send message"
                    disabled={status !== 'connected' || !input.trim()}
                    className="bg-orange-600 text-white p-3 rounded-lg hover:bg-orange-700 disabled:bg-gray-300">
                    <Send size={20} />
                </button>
            </form>
        </div>
    );
};

export default Chat;
