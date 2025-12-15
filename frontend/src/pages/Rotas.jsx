import React, { useState, useEffect } from 'react';
import { getSchedules, getDevices, deleteSchedule } from '../services/api';
import { Calendar, Truck, Clock, CheckCircle, AlertTriangle, Trash2, ArrowRight, Route, XCircle, Timer } from 'lucide-react';

export default function Rotas() {
  const [schedules, setSchedules] = useState([]);
  const [devices, setDevices] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [scheds, devs] = await Promise.all([ getSchedules(), getDevices() ]);
      setSchedules(scheds);
      const devMap = {}; devs.forEach(d => devMap[d.id] = d.name); setDevices(devMap);
    } catch (e) {} finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if(confirm('Excluir este agendamento?')) {
      try { await deleteSchedule(id); loadData(); } catch(e) { alert('Erro ao excluir.'); }
    }
  };

  const getStatusBadge = (status) => {
    const map = {
      'pending': { color: 'bg-slate-100 text-slate-600', icon: <Clock size={14}/>, label: 'AGENDADO' },
      'active': { color: 'bg-blue-100 text-blue-700 animate-pulse', icon: <Truck size={14}/>, label: 'EM ROTA' },
      'completed': { color: 'bg-green-100 text-green-700', icon: <CheckCircle size={14}/>, label: 'CONCLUÍDO' },
      'late_start': { color: 'bg-red-100 text-red-700', icon: <AlertTriangle size={14}/>, label: 'ATRASO SAÍDA' },
      'late_arrival': { color: 'bg-orange-100 text-orange-700', icon: <Timer size={14}/>, label: 'ATRASO CHEGADA' }
    };
    const s = map[status] || map['pending'];
    return <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border border-transparent ${s.color}`}>{s.icon} {s.label}</span>;
  };

  const formatDate = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute:'2-digit' });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div><h1 className="text-2xl font-bold text-slate-800">Gestão de Rotas</h1><p className="text-slate-500">Acompanhe o status e pontualidade das entregas.</p></div>
      </div>

      <div className="bg-white rounded-xl shadow border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b"><tr><th className="px-6 py-4">Rota / Veículo</th><th className="px-6 py-4">Horários Previstos</th><th className="px-6 py-4 text-center">Status</th><th className="px-6 py-4 text-right">Ações</th></tr></thead>
          <tbody className="divide-y">
            {schedules.map(s => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-6 py-4">
                  <div className="font-bold text-slate-800 text-base flex items-center gap-2"><Route size={16} className="text-blue-500"/> {s.routeName}</div>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1 bg-slate-100 w-fit px-2 py-0.5 rounded"><Truck size={12}/> {devices[s.deviceId] || 'Veículo Desc.'}</div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2 text-slate-600"><span className="font-mono text-xs bg-green-50 text-green-700 px-1 rounded">S</span> {formatDate(s.scheduledStart)}</div>
                  <div className="flex items-center gap-2 text-slate-600 mt-1"><span className="font-mono text-xs bg-red-50 text-red-700 px-1 rounded">C</span> {formatDate(s.scheduledEnd)}</div>
                </td>
                <td className="px-6 py-4 flex justify-center">{getStatusBadge(s.status)}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={()=>handleDelete(s.id)} className="text-red-400 hover:text-red-600 hover:bg-red-50 p-2 rounded transition-colors"><Trash2 size={18}/></button>
                </td>
              </tr>
            ))}
            {schedules.length === 0 && !loading && <tr><td colSpan="4" className="p-10 text-center text-slate-400"><div className="flex flex-col items-center gap-2"><XCircle size={32} className="opacity-20"/><p>Nenhuma rota agendada.</p></div></td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
