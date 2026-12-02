import { useState } from 'react';
import Login from './pages/Login';
import { LogOut, ShieldCheck } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('user');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  if (!user) {
    return <Login onLoginSuccess={(userData) => setUser(userData)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shadow">
        <div className="flex items-center gap-2 font-bold text-lg">
          <ShieldCheck className="w-6 h-6 text-indigo-400" />
          <span>BLACWERA ERP</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-300">
            {user.name} <span className="bg-indigo-600 text-xs px-2 py-0.5 rounded ml-1">{user.role}</span>
          </span>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1 bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-lg text-sm transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto p-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
          <h2 className="text-2xl font-bold text-slate-800">Welcome back, {user.name}!</h2>
          <p className="text-slate-500 mt-2">
            Frontend connected successfully to BLACWERA Backend API. Next up: Dashboard, Inventory & POS UI!
          </p>
        </div>
      </main>
    </div>
  );
}

