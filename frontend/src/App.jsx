import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import Menu from './pages/Menu';
import Chat from './pages/Chat';
import AdminOrders from './pages/AdminOrders';

function App() {
  return (
    <Router>
      <div className="app-shell">
        <a href="#content" className="skip-link">Skip to content</a>
        <Navbar />
        <main className="app-main" id="content" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Menu />} />
            <Route path="/chat" element={<Chat />}/>
            <Route path="/kitchen" element={<AdminOrders />} />
            <Route path="/admin" element={<Navigate to="/kitchen" replace />} />
            <Route path="*" element={<p>Page not found. <Link to="/" className="underline">Back to menu</Link></p>} />
          </Routes>
        </main>
        <footer className="site-foot"><strong>CraveNChat</strong><span>Campus canteen demo</span></footer>
      </div>
    </Router>
  );
}

export default App;
