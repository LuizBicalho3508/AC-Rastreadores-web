import React, { useState, useCallback } from 'react';
import { login } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Mail, Truck, Loader2, AlertCircle } from 'lucide-react';
import { useConfig } from '../context/ConfigContext';
import Particles from "react-particles";
import { loadSlim } from "tsparticles-slim";

export default function Login() {
  const { config } = useConfig();
  const theme = config.theme || {};
  
  // Defaults de segurança caso a config esteja vazia
  const bgColor = theme.secondary || '#1e293b';
  const textColor = theme.loginText || '#ffffff';
  const primaryColor = theme.primary || '#dc2626';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const logoUrl = config.logo ? `${config.logo}?t=${Date.now()}` : null;

  const particlesInit = useCallback(async engine => { await loadSlim(engine); }, []);
  const particlesOptions = {
    background: { color: { value: bgColor } },
    fpsLimit: 60,
    particles: {
      color: { value: primaryColor },
      links: { color: primaryColor, distance: 150, enable: true, opacity: 0.4, width: 1 },
      move: { enable: true, speed: 2 },
      number: { density: { enable: true, area: 800 }, value: 80 },
      opacity: { value: 0.5 },
      size: { value: { min: 1, max: 3 } },
    },
    detectRetina: true,
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await login(email, password);
      localStorage.setItem('isAuthenticated', 'true');
      navigate('/dashboard');
    } catch (err) { setError('Credenciais inválidas.'); } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden" style={{backgroundColor: bgColor}}>
      <Particles id="tsparticles" init={particlesInit} options={particlesOptions} className="absolute inset-0 z-0" />

      <div className="relative z-10 p-8 rounded-2xl shadow-2xl w-full max-w-md backdrop-blur-md border border-white/10"
           style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}>
        
        <div className="text-center mb-8">
          <div className="flex justify-center mb-6">
            {logoUrl ? <img src={logoUrl} alt="Logo" className="h-20 object-contain drop-shadow-md" /> : 
              <div className="p-4 bg-white/10 rounded-full"><Truck className="w-12 h-12" style={{ color: primaryColor }} /></div>}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight" style={{ color: textColor }}>{config.appName}</h1>
          <p className="text-sm opacity-80 mt-1" style={{ color: textColor }}>Gestão de Frotas Inteligente</p>
        </div>
        
        {error && <div className="bg-red-500/20 border border-red-500 text-white p-3 rounded-lg mb-6 text-sm flex items-center gap-2"><AlertCircle size={16}/>{error}</div>}

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="relative group">
            <Mail className="absolute left-3 top-3.5 h-5 w-5" style={{ color: textColor, opacity: 0.7 }} />
            <input type="email" required placeholder="Seu e-mail" value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-white/10 border border-white/20 rounded-lg outline-none focus:ring-2 focus:border-transparent transition-all placeholder-white/30"
              style={{ color: textColor, '--tw-ring-color': primaryColor }}
            />
          </div>
          <div className="relative group">
            <KeyRound className="absolute left-3 top-3.5 h-5 w-5" style={{ color: textColor, opacity: 0.7 }} />
            <input type="password" required placeholder="Sua senha" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-white/10 border border-white/20 rounded-lg outline-none focus:ring-2 focus:border-transparent transition-all placeholder-white/30"
              style={{ color: textColor, '--tw-ring-color': primaryColor }}
            />
          </div>
          <button type="submit" disabled={loading} style={{ backgroundColor: primaryColor }} 
            className="w-full text-white py-3.5 rounded-lg hover:opacity-90 transition-all font-bold shadow-lg flex justify-center items-center gap-2 mt-2">
            {loading ? <Loader2 className="animate-spin"/> : 'Acessar Sistema'}
          </button>
        </form>
      </div>
    </div>
  );
}
