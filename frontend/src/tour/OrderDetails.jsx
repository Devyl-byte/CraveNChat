import { amount, statuses, timeLabel } from './tourData';

export function TicketStatus({ status }) {
    return <span className={'cn-status cn-status-' + status}><span aria-hidden="true" />{statuses[status]}</span>;
}

export function TicketItems({ items, prices = false }) {
    return <ul className="cn-ticket-items">{items.map(item => <li key={item.id}>
        <span>{item.quantity} × {item.name}{item.addOn && ' + ' + item.addOn}</span>
        {prices && <strong>{amount(item.quantity * item.price)}</strong>}
    </li>)}</ul>;
}

export function TicketTimeline({ events }) {
    return <ol className="cn-order-timeline">{events.map((event, index) => <li key={index}>
        <span aria-hidden="true" /><p>{event.text}</p><time dateTime={new Date(event.at).toISOString()}>{timeLabel(event.at)}</time>
    </li>)}</ol>;
}
