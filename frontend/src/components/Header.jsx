import React from 'react';
import { useConfig } from '../context/ConfigContext';
import { Bell, User, Search } from 'lucide-react';

export default function Header() {
  const { config } = useConfig();
  const theme = config.theme;

  return (
    <header className="h-16 flex items-center justify-between px-6 border-b border-slate-200 bg-white shadow-sm z-10">
      {/* Busca Global (Visual) */}
      <div className="flex items-center w-96 bg-slate-100 rounded-lg px-3 py-2 transition-colors focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
        <Search className="h-4 w-4 text-slate-400 mr-2" />
        <input 
          type="text" 
          placeholder="Pesquisar placa, motorista, rota..." 
          className="bg-transparent border-none outline-none text-sm w-full text-slate-600 placeholder-slate-400"
        />
      </div>
      
      <div className="flex items-center gap-4">
        <button className="relative p-2 text-slate-500 hover:bg-slate-50 rounded-full transition-colors">
          <Bell className="h-5 w-5" />
          <span className="absolute top-2 right-2 h-2 w-2 bg-red-500 rounded-full border border-white"></span>
        </button>
        
        <div className="flex items-center gap-3 border-l pl-4 ml-2 border-slate-200">
          <div className="text-right hidden md:block">
            <p className="text-sm font-bold text-slate-700">Admin</p>
            <p className="text-xs text-slate-400">Gestor de Frota</p>
          </div>
          <div 
            className="h-10 w-10 rounded-full flex items-center justify-center text-white font-bold shadow-md"
            style={{ backgroundColor: theme.primary }}
          >
            <User size={20} />
          </div>
        </div>
      </div>
    </header>
  );
}
