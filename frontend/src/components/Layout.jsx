import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useConfig } from '../context/ConfigContext';
import { getSession } from '../services/api';
import { Bell, User, Menu } from 'lucide-react';

export default function Layout() {
  const { config } = useConfig();
  const [user, setUser] = useState(null);

  useEffect(() => {
    getSession().then(setUser).catch(() => {});
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 font-sans">
      <Sidebar />
      
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* BARRA SUPERIOR (TOP BAR) */}
        <header className="h-16 bg-white border-b border-slate-200 flex justify-between items-center px-6 shadow-sm shrink-0 z-10">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-bold text-slate-700">{config.appName}</h2>
          </div>
          
          <div className="flex items-center gap-6">
            <button className="relative text-slate-500 hover:text-blue-600 transition-colors">
              <Bell size={20} />
              <span className="absolute -top-1 -right-1 h-2 w-2 bg-red-500 rounded-full"></span>
            </button>
            
            <div className="flex items-center gap-3 pl-6 border-l border-slate-200">
              <div className="text-right hidden md:block">
                <p className="text-sm font-bold text-slate-800">{user?.name || 'Usuário'}</p>
                <p className="text-xs text-slate-500">{user?.email || '...'}</p>
              </div>
              <div className="h-10 w-10 bg-slate-200 rounded-full overflow-hidden flex items-center justify-center border-2 border-white shadow-sm">
                {user?.attributes?.photo ? (
                  <img src={user.attributes.photo} alt="User" className="h-full w-full object-cover" />
                ) : (
                  <User size={20} className="text-slate-400" />
                )}
              </div>
            </div>
          </div>
        </header>

        {/* CONTEÚDO */}
        <div className="flex-1 overflow-y-auto p-6 relative">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
