import { useState } from 'react';
import { nameFor } from './marketData';
import { timeLabel } from './tourData';

export function MessageForm({ label = 'Your message', send, button = 'Send', disabled = false }) {
    const [text, setText] = useState('');
    return <form className="cn-compose-form" onSubmit={event => {
        event.preventDefault();
        if (text.trim() && send(text)) setText('');
    }}>
        <label>{label}
            <textarea rows={2} value={text} maxLength={500} onChange={event => setText(event.target.value)} disabled={disabled} />
        </label>
        <button type="submit" className="cn-button cn-button-dark" disabled={disabled || !text.trim()}>{button}</button>
    </form>;
}

export function MessageList({ market, actor, messages, extraAction }) {
    return <ul className="cn-demo-messages" aria-label="Conversation">
        {messages.filter(message => !message.hidden).map(message => <li key={message.id}>
            <div>
                <strong>{message.authorId === actor.id ? 'You' : nameFor(market, message.authorId)}</strong>
                <small className="cn-message-time"> {timeLabel(message.at)}</small>
                <p>{message.text ?? message.body}</p>
            </div>
            {extraAction?.(message)}
        </li>)}
    </ul>;
}
