import { Link, NavLink } from 'react-router-dom';
import { BookOpen, ChefHat, MessagesSquare, Soup, FlaskConical } from 'lucide-react';

const routes = [
    { path: '/', name: 'Menu', Icon: BookOpen },
    { path: '/chat', name: 'Campus chat', Icon: MessagesSquare },
    { path: '/kitchen', name: 'Kitchen', Icon: ChefHat }
];

export default function Navbar() {
    return <header className="masthead">
        <div className="mast-inner">
            <Link to="/" className="wordmark" aria-label="CraveNChat home"><span className="brand-tile"><Soup /></span>Crave<span className="brand-n">N</span>Chat</Link>
            <nav aria-label="Primary navigation" className="main-nav">
                {routes.map(route => <NavLink key={route.path} to={route.path} end={route.path === '/'}><route.Icon size={17} />{route.name}</NavLink>)}
            </nav>
            <span className="demo-label"><FlaskConical size={15} /> Portfolio demo</span>
        </div>
    </header>;
}
