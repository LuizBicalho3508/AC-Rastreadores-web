import React, { useEffect, useState } from 'react';
import { getDevices, getEvents } from '../services/api';
import { startOfDay, endOfDay, formatISO } from 'date-fns';
import { AlertOctagon, BatteryWarning, Gauge, MapPin, Bell } from 'lucide-react';

export default function Alertas() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Mapeamento de Tipos para Português e Ícones
  const EVENT_TYPES = {
    deviceOverspeed: { label: 'Excesso de Velocidade', icon: Gauge, color: 'text-red-600 bg-red-50' },
    hardBraking: { label: 'Freada Brusca', icon: AlertOctagon, color: 'text-orange-600 bg-orange-50' },
    geofenceEnter: { label: 'Entrou na Cerca', icon: MapPin, color: 'text-blue-600 bg-blue-50' },
    geofenceExit: { label: 'Saiu da Cerca', icon: MapPin, color: 'text-purple-600 bg-purple-50' },
    lowBattery: { label: 'Bateria Fraca', icon: BatteryWarning, color: 'text-yellow-600 bg-yellow-50' },
    default: { label: 'Evento', icon: Bell, color: 'text-slate-600 bg-slate-50' }
  };

  useEffect(() => {
    async function loadAlerts() {
      try {
        // Busca alertas de hoje
        const now = new Date();
        const from = formatISO(startOfDay(now));
        const to = formatISO(endOfDay(now));
        
        const [eventsList, devicesList] = await Promise.all([
          getEvents(from, to),
          getDevices()
        ]);

        const devMap = {};
        devicesList.forEach(d => devMap[d.id] = d);

        // Enriquece o evento com o nome do veículo
        const enriched = eventsList.map(ev => ({
          ...ev,
          deviceName: devMap[ev.deviceId]?.name || 'Desconhecido',
          config: EVENT_TYPES[ev.type] || EVENT_TYPES['default']
        }));

        // Ordena do mais recente para o mais antigo
        setAlerts(enriched.reverse());
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadAlerts();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Central de Alertas</h1>
          <p className="text-slate-500">Notificações e infrações registradas hoje.</p>
        </div>
        <div className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-2">
          <Bell size={12} /> {alerts.length} Novos
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-400">Carregando alertas...</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {alerts.length === 0 && (
               <div className="p-8 text-center text-slate-400">Nenhum alerta registrado hoje.</div>
            )}

            {alerts.map(alert => {
              const Icon = alert.config.icon;
              return (
                <div key={alert.id} className="p-4 flex items-center hover:bg-slate-50 transition-colors">
                  <div className={`p-3 rounded-lg mr-4 ${alert.config.color}`}>
                    <Icon size={20} />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-slate-800">{alert.config.label}</h4>
                    <p className="text-sm text-slate-500">
                      Veículo: <span className="font-semibold text-slate-700">{alert.deviceName}</span>
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-400">
                    <p>{new Date(alert.serverTime).toLocaleTimeString()}</p>
                    <p>{new Date(alert.serverTime).toLocaleDateString()}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
