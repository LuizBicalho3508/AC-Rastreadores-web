import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Map, Truck, CircleDot, Settings, LogOut, Medal, DollarSign, Waypoints, History, Wrench, Clock, Bell, Users, Briefcase, FileBarChart, ChevronDown, ChevronRight, Shield, Activity, List } from 'lucide-react';
import { useConfig } from '../context/ConfigContext';
import { getSession, getProfileById } from '../services/api';

const MenuSection = ({ title, children, theme }) => {
  const [isOpen, setIsOpen] = useState(true);
  const validChildren = React.Children.toArray(children).filter(child => child);
  if (validChildren.length === 0) return null;
  return (
    <div className="mb-2">
      <button onClick={() => setIsOpen(!isOpen)} className="w-full flex items-center justify-between px-6 py-2 text-xs font-bold uppercase tracking-wider hover:opacity-100 transition-opacity" style={{ color: theme.sidebarText, opacity: 0.6 }}>
        {title} {isOpen ? <ChevronDown size={12}/> : <ChevronRight size={12}/>}
      </button>
      <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
        <nav className="space-y-1 pb-2">{validChildren}</nav>
      </div>
    </div>
  );
};

const MenuItem = ({ to, icon: Icon, label, theme }) => (
  <NavLink to={to} style={({ isActive }) => ({ backgroundColor: isActive ? 'rgba(255,255,255, 0.1)' : 'transparent', borderLeft: isActive ? `4px solid ${theme.primary}` : '4px solid transparent', color: theme.sidebarText, display: 'flex', alignItems: 'center' })} className="group px-6 py-3 text-sm font-medium transition-all hover:bg-white/5">
    <Icon size={18} className="mr-3 flex-shrink-0" style={{ color: theme.sidebarText }} /><span>{label}</span>
  </NavLink>
);

export default function Sidebar() {
  const { config } = useConfig();
  const t = config.theme || { sidebarBg: '#1e293b', sidebarText: '#ffffff', primary: '#dc2626' };
  const logoUrl = config.logo;
  
  const [permissions, setPermissions] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkAccess() {
      try {
        const currentUser = await getSession();
        if (currentUser) {
          if (currentUser.administrator) {
            setIsAdmin(true); setPermissions(['ALL']);
          } else {
            const profileId = currentUser.attributes?.profileId;
            if (profileId) {
              const profile = await getProfileById(profileId);
              if (profile && profile.permissions) setPermissions(profile.permissions);
            }
          }
        }
      } catch (e) { console.error(e); } finally { setLoading(false); }
    }
    checkAccess();
  }, []);

  const canAccess = (moduleId) => isAdmin || permissions.includes(moduleId);

  if (loading) return <div style={{backgroundColor: t.sidebarBg}} className="w-64 min-h-screen"></div>;

  return (
    <div style={{ backgroundColor: t.sidebarBg }} className="w-64 min-h-screen flex flex-col shadow-xl z-20 transition-colors duration-300">
      <div className="h-16 flex items-center px-6 border-b" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
        <img src={logoUrl} className="h-8 mr-2 object-contain" onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }} />
        <Truck className="h-8 w-8 mr-2 hidden" style={{ color: t.sidebarText }} />
        <span className="text-xl font-bold tracking-tight truncate" style={{ color: t.sidebarText }}>{config.appName}</span>
      </div>
      
      <div className="flex-1 overflow-y-auto py-6 custom-scrollbar">
        <MenuSection title="Monitoramento" theme={t}>
          {canAccess('dashboard') && <MenuItem to="/dashboard" icon={LayoutDashboard} label="Sumário" theme={t} />}
          {canAccess('mapa') && <MenuItem to="/mapa" icon={Map} label="Mapa Real" theme={t} />}
          {canAccess('alertas') && <MenuItem to="/alertas" icon={Bell} label="Alertas" theme={t} />}
        </MenuSection>

        <MenuSection title="Relatórios" theme={t}>
          {canAccess('rel_central') && <MenuItem to="/relatorios" icon={FileBarChart} label="Central" theme={t} />}
          {canAccess('ranking') && <MenuItem to="/ranking" icon={Medal} label="Ranking" theme={t} />}
          {canAccess('replay') && <MenuItem to="/replay" icon={History} label="Replay" theme={t} />}
        </MenuSection>

        <MenuSection title="Operação" theme={t}>
          {canAccess('jornada') && <MenuItem to="/jornada" icon={Clock} label="Jornada" theme={t} />}
          {canAccess('roteirizador') && <MenuItem to="/roteirizador" icon={Waypoints} label="Roteirizador" theme={t} />}
          {canAccess('rotas_gestao') && <MenuItem to="/rotas" icon={List} label="Gestão de Rotas" theme={t} />}
          {canAccess('manutencao') && <MenuItem to="/manutencao" icon={Wrench} label="Manutenções" theme={t} />}
          {canAccess('financeiro') && <MenuItem to="/financeiro" icon={DollarSign} label="Financeiro" theme={t} />}
        </MenuSection>

        <MenuSection title="Cadastros" theme={t}>
          {canAccess('frota') && <MenuItem to="/frota" icon={Truck} label="Veículos" theme={t} />}
          {canAccess('pneus') && <MenuItem to="/pneus" icon={CircleDot} label="Pneus" theme={t} />}
          {canAccess('clientes') && <MenuItem to="/clientes" icon={Briefcase} label="Clientes" theme={t} />}
          {canAccess('motoristas') && <MenuItem to="/motoristas" icon={Users} label="Motoristas" theme={t} />}
        </MenuSection>

        <div className="my-4 border-t" style={{ borderColor: 'rgba(255,255,255,0.1)' }}></div>
        
        {(canAccess('usuarios') || canAccess('perfis') || canAccess('config')) && (
          <MenuSection title="Administração" theme={t}>
            {canAccess('usuarios') && <MenuItem to="/usuarios" icon={Users} label="Usuários" theme={t} />}
            {canAccess('perfis') && <MenuItem to="/perfis" icon={Shield} label="Perfis de Acesso" theme={t} />}
            {canAccess('config') && <MenuItem to="/config" icon={Settings} label="Configurações" theme={t} />}
            {canAccess('testador') && <MenuItem to="/testador" icon={Activity} label="Laboratório" theme={t} />}
          </MenuSection>
        )}
      </div>

      <div className="p-4 border-t" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
        <button onClick={() => { localStorage.removeItem('isAuthenticated'); window.location.href = '/login'; }} className="flex items-center text-sm font-medium w-full px-2 transition-opacity hover:opacity-80" style={{ color: t.sidebarText }}>
          <LogOut className="mr-2 h-4 w-4" /> Sair
        </button>
      </div>
    </div>
  );
}
