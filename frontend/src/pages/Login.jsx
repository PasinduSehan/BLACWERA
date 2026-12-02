import { useState } from 'react';
import api from '../api/axios';
import BlacweraLogo from '../components/BlacweraLogo';
import {
  Lock,
  Mail,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  LogIn
} from 'lucide-react';

export default function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState('shewinandreew@gmail.com');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Uses local /images/login-hero.jpg if added, otherwise loads a clean corporate workspace photo
  const [heroImg, setHeroImg] = useState('/images/login-hero.jpg');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      onLoginSuccess(response.data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF2F6] flex items-center justify-center p-0 sm:p-6 lg:p-10 font-sans">
      {/* Main Split Card */}
      <div className="max-w-5xl w-full bg-white sm:rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,23,42,0.16)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
        
        {/* LEFT PANEL: Full-Bleed Real Photo + Deep Corporate Blue Overlay */}
        <div className="lg:col-span-6 relative flex flex-col justify-between p-8 sm:p-11 text-white overflow-hidden bg-[#0B1E3B]">
          {/* Background Image */}
          <img
            src={heroImg}
            onError={() =>
              setHeroImg(
                'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=85'
              )
            }
            alt="BLACWERA Enterprise Workspace"
            className="absolute inset-0 w-full h-full object-cover object-center scale-105"
          />

          {/* Rich Navy Gradient Overlay so text is super crisp */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#071326] via-[#0B1E3B]/80 to-[#0B1E3B]/75" />

          {/* Top Custom Brand Logo */}
          <div className="relative z-10">
            <BlacweraLogo size={42} lightText={true} />
          </div>

          {/* Center / Bottom Editorial Content */}
          <div className="relative z-10 my-auto pt-12 pb-6 space-y-6">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-white">
                Your Complete <br />
                Business Solution
              </h2>
              <p className="text-slate-200/90 text-sm sm:text-base mt-3 leading-relaxed max-w-md">
                Manage your inventory, point-of-sale billing, and business operations efficiently in one unified ERP system.
              </p>
            </div>

            <ul className="space-y-3 text-sm text-slate-100 pt-2">
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0" />
                <span>Real-time Analytics & Profit Tracking</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0" />
                <span>Integrated Inventory & POS Modules</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0" />
                <span>Role-Based Access Control</span>
              </li>
              <li className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0" />
                <span>Scalable Architecture for Growth</span>
              </li>
            </ul>
          </div>

          {/* Footer Copyright */}
          <div className="relative z-10 text-xs text-slate-300/80 border-t border-white/15 pt-4">
            © {new Date().getFullYear()} BLACWERA ERP. All rights reserved.
          </div>
        </div>

        {/* RIGHT PANEL: Clean Light Enterprise Login Form */}
        <div className="lg:col-span-6 bg-white p-8 sm:p-12 flex flex-col justify-center">
          <div className="max-w-sm w-full mx-auto">
            {/* Centered Custom Logo & Greeting */}
            <div className="flex flex-col items-center text-center mb-8">
              <BlacweraLogo size={44} lightText={false} />
              <h1 className="text-2xl font-bold text-slate-900 mt-6">Welcome Back!</h1>
              <p className="text-sm text-slate-500 mt-1">Sign in to your account to continue</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              {/* Email Address */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50/70 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition"
                    placeholder="Email Address"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50/70 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition"
                    placeholder="Password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me */}
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Remember me</span>
                </label>
                <span className="text-slate-400">Authorized Access</span>
              </div>

              {/* Sign In Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold py-2.5 rounded-xl shadow-md shadow-blue-600/20 transition-all duration-200 flex items-center justify-center gap-2 text-sm disabled:opacity-50 cursor-pointer mt-2"
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? 'Signing in...' : 'Sign in'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}