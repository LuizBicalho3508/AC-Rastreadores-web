import React, { useEffect, useState } from 'react';
import { getDevices, getEvents, getCustomEvents } from '../services/api';
import { calculateScores } from '../utils/telemetry';
import { startOfDay, endOfDay, formatISO } from 'date-fns';
import { Medal, Gauge, Activity, AlertTriangle, Clock } from 'lucide-react';
import jsPDF from 'jspdf'; import 'jspdf-autotable';

export default function Ranking() {
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const now = new Date();
        const from = formatISO(startOfDay(now));
        const to = formatISO(endOfDay(now));
        
        const [devices, events, customEvts] = await Promise.all([
          getDevices(),
          getEvents(from, to).catch(()=>[]),
          getCustomEvents(from, to).catch(()=>[])
        ]);
        
        setRanking(calculateScores(devices, events, customEvts));
      } catch (error) { console.error(error); } finally { setLoading(false); }
    }
    loadData();
  }, []);

  const getScoreColor = (s) => s >= 90 ? 'bg-green-100 text-green-700 border-green-200' : s >= 70 ? 'bg-yellow-100 text-yellow-700 border-yellow-200' : 'bg-red-100 text-red-700 border-red-200';

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Ranking de Motoristas", 14, 15);
    const rows = ranking.map((item, i) => [i + 1, item.name, item.score, item.violations.speeding, item.violations.braking, item.violations.late]);
    doc.autoTable({ head: [['Pos', 'Nome', 'Score', 'Velocidade', 'Freada', 'Atrasos']], body: rows, startY: 20 });
    doc.save("ranking.pdf");
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <h1 className="text-2xl font-bold text-slate-800">Ranking & Pontualidade</h1>
        <button onClick={exportPDF} className="bg-slate-800 text-white px-4 py-2 rounded">PDF</button>
      </div>
      <div className="bg-white rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm text-left"><thead className="bg-slate-50 border-b"><tr><th className="p-4">Pos</th><th className="p-4">Veículo</th><th className="p-4 text-center">Score</th><th className="p-4">Infrações</th></tr></thead><tbody>
          {ranking.map((r, i) => (
            <tr key={r.id} className="border-b hover:bg-slate-50">
              <td className="p-4 text-slate-400 font-bold">#{i+1}</td>
              <td className="p-4 font-bold text-slate-700">{r.name}</td>
              <td className="p-4 text-center"><span className={`px-3 py-1 rounded-full font-bold border ${getScoreColor(r.score)}`}>{r.score}</span></td>
              <td className="p-4 flex gap-4 text-slate-500">
                 <div className="flex items-center gap-1" title="Velocidade"><Gauge size={16}/> {r.violations.speeding}</div>
                 <div className="flex items-center gap-1" title="Freada"><AlertTriangle size={16}/> {r.violations.braking}</div>
                 <div className="flex items-center gap-1 text-red-600 font-bold bg-red-50 px-2 rounded" title="Atrasos na Saída"><Clock size={16}/> {r.violations.late}</div>
              </td>
            </tr>
          ))}
        </tbody></table>
      </div>
    </div>
  );
}
