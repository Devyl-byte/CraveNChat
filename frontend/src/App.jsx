import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import TourHome from './tour/TourHome';
import TourWorkspace from './tour/TourWorkspace';
import './tour/tour.css';
import './tour/market.css';
import './tour/shop.css';

const LiveApp = lazy(() => import('./LiveApp'));

function App() {
    return <Router>
        {import.meta.env.VITE_SITE_MODE === 'live'
            ? <Suspense fallback={<p role="status">Loading the canteen…</p>}><LiveApp /></Suspense>
            : <Routes>
                <Route path="/" element={<TourWorkspace />} />
                <Route path="/preview" element={<TourHome />} />
                <Route path="/tour" element={<Navigate to="/tour/guide" replace />} />
                <Route path="/tour/:role" element={<TourWorkspace />} />
                <Route path="/menu" element={<Navigate to="/tour/customer?section=menu" replace />} />
                <Route path="/chat" element={<Navigate to="/tour/customer?section=chat" replace />} />
                <Route path="/kitchen" element={<Navigate to="/tour/kitchen" replace />} />
                <Route path="/restaurant" element={<Navigate to="/tour/restaurant" replace />} />
                <Route path="/admin" element={<Navigate to="/tour/admin" replace />} />
                <Route path="*" element={<main className="cn-width"><h1>Page not found</h1><Link to="/">Back to CraveNChat</Link></main>} />
            </Routes>}
    </Router>;
}

export default App;
