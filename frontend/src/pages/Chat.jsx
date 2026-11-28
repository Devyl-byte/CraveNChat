import { useState, useEffect, useRef } from 'react';
import { connectWebSocket, sendChatMessage } from '../services/socket';
import { Send, MessagesSquare, Radio } from 'lucide-react';

const Chat = () => {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [status, setStatus] = useState('connecting');
    const [error, setError] = useState('');
    const messageId = useRef(0);
    const log = useRef(null);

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
        if (log.current) log.current.scrollTop = log.current.scrollHeight;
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
        <section className="workspace chat-room" aria-labelledby="chat-title">
            <header className="room-heading">
                <div className="room-mark"><MessagesSquare /></div>
                <div><h1 id="chat-title">Campus chat</h1><p>Public conversation around the canteen.</p></div>
                <span className={'connection ' + status} role="status"><Radio size={15} />{status === 'connected' ? 'Live public chat' : status === 'connecting' ? 'Connecting...' : 'Offline. Reconnecting...'}</span>
            </header>
            <div ref={log} className="chat-log" role="log" aria-label="Chat messages">
                {messages.length === 0 && <div className="room-empty"><MessagesSquare size={36} /><h2>No messages yet</h2><p>Keep personal details out of public chat.</p></div>}
                {messages.map(msg => <div className="message-row" key={msg.id}><span className="guest-mark" aria-hidden="true">{msg.sender.slice(-2)}</span><div><small>{msg.sender}</small><p>{msg.content}</p></div></div>)}
            </div>
            {error && <p role="alert" className="send-error">{error}</p>}
            <form className="composer" onSubmit={sendMessage}>
                <input type="text" aria-label="Chat message" placeholder="Write a message..." value={input} maxLength={280} onChange={e => setInput(e.target.value)} />
                <button type="submit" aria-label="Send message" title="Send message" disabled={status !== 'connected' || !input.trim()}><Send size={19} /></button>
            </form>
        </section>
    );
};
export default Chat;
