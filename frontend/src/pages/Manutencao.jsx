import React, { useEffect, useState } from 'react';
import { getDevices, getPositions } from '../services/api';
import { Wrench, Calendar, AlertTriangle, CheckCircle } from 'lucide-react';
import { addDays, format } from 'date-fns';

export default function Manutencao() {
  const [maintenanceList, setMaintenanceList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Configuração (Poderia vir do banco no futuro)
  const INTERVALO_REVISAO = 10000; // Revisão a cada 10.000 km

  useEffect(() => {
    async function calculatePredictions() {
      try {
        const devices = await getDevices();
        const positions = await getPositions();
        
        // Mapa de posições para acesso rápido
        const posMap = {};
        positions.forEach(p => posMap[p.deviceId] = p);

        const data = devices.map(dev => {
          // Pega odômetro total (em metros, converte para KM)
          const currentPos = posMap[dev.id];
          const totalKm = currentPos && currentPos.attributes.totalDistance 
            ? currentPos.attributes.totalDistance / 1000 
            : 0;
          
          // Calcula próxima revisão (Múltiplo de 10.000)
          // Ex: 23.500km -> Próxima em 30.000km
          const nextServiceKm = Math.ceil((totalKm + 1) / INTERVALO_REVISAO) * INTERVALO_REVISAO;
          const remainingKm = nextServiceKm - totalKm;

          // Simula média diária (avg_km_day)
          // *Como não temos histórico longo no banco local, usamos uma heurística ou valor fixo para demo
          // Em produção, isso seria calculado lendo reports/summary do mês anterior
          const avgKmDay = 180; // Média fictícia de frota comercial

          const daysRemaining = remainingKm / avgKmDay;
          const predictedDate = addDays(new Date(), daysRemaining);

          return {
            id: dev.id,
            name: dev.name,
            totalKm: totalKm,
            nextServiceKm: nextServiceKm,
            remainingKm: remainingKm,
            avgKmDay: avgKmDay,
            predictedDate: predictedDate,
            status: remainingKm < 500 ? 'critical' : remainingKm < 2000 ? 'warning' : 'ok'
          };
        });

        setMaintenanceList(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    calculatePredictions();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Previsão de Manutenção</h1>
          <p className="text-slate-500">Cálculo preditivo baseado na rodagem média.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 border-l-4 border-l-red-500">
          <h3 className="text-sm font-bold text-slate-500 uppercase">Críticas (Imediatas)</h3>
          <p className="text-3xl font-bold text-red-600 mt-2">
            {maintenanceList.filter(m => m.status === 'critical').length}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 border-l-4 border-l-yellow-500">
          <h3 className="text-sm font-bold text-slate-500 uppercase">Próximos 30 dias</h3>
          <p className="text-3xl font-bold text-yellow-600 mt-2">
            {maintenanceList.filter(m => m.status === 'warning').length}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 border-l-4 border-l-green-500">
          <h3 className="text-sm font-bold text-slate-500 uppercase">Saudáveis</h3>
          <p className="text-3xl font-bold text-green-600 mt-2">
            {maintenanceList.filter(m => m.status === 'ok').length}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
            <tr>
              <th className="px-6 py-4">Veículo</th>
              <th className="px-6 py-4">Odômetro Atual</th>
              <th className="px-6 py-4">Próxima Revisão</th>
              <th className="px-6 py-4">Km Restante</th>
              <th className="px-6 py-4">Data Prevista</th>
              <th className="px-6 py-4 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {maintenanceList.map(item => (
              <tr key={item.id} className="hover:bg-slate-50">
                <td className="px-6 py-4 font-bold text-slate-700">{item.name}</td>
                <td className="px-6 py-4">{Math.floor(item.totalKm).toLocaleString()} km</td>
                <td className="px-6 py-4 font-medium">{item.nextServiceKm.toLocaleString()} km</td>
                <td className="px-6 py-4 text-slate-600">{Math.floor(item.remainingKm).toLocaleString()} km</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <Calendar size={14} className="text-slate-400"/>
                    {format(item.predictedDate, 'dd/MM/yyyy')}
                  </div>
                </td>
                <td className="px-6 py-4 text-center">
                  {item.status === 'critical' && <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-bold">VENCENDO</span>}
                  {item.status === 'warning' && <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs font-bold">EM BREVE</span>}
                  {item.status === 'ok' && <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-bold">OK</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
