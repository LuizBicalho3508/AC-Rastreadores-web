import React, { useState, useEffect, useMemo } from 'react';
import { getDevices, getDrivers, getRoute } from '../services/api';
import { startOfDay, endOfDay, startOfMonth, endOfMonth, formatISO, differenceInSeconds, parseISO, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Clock, Search, User, Truck, Calendar, Download, AlertTriangle, Key, Filter, ChevronRight } from 'lucide-react';
import * as XLSX from 'xlsx';

export default function Jornada() {
  const [devices, setDevices] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [rawData, setRawData] = useState([]); 
  const [filterTarget, setFilterTarget] = useState('vehicle');
  const [selectedId, setSelectedId] = useState('');
  const [viewMode, setViewMode] = useState('daily');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([getDevices(), getDrivers().catch(()=>[])]).then(([d, drv]) => {
      setDevices(d); setDrivers(drv);
    });
  }, []);

  // --- PROCESSADOR DE ROTA INTELIGENTE (STICKY DRIVER) ---
  const processRouteData = (route, deviceName) => {
    const shifts = [];
    let currentShift = null;
    let lastPoint = null;
    
    // Variável que persiste o último motorista conhecido
    // Ela não reseta até que um NOVO motorista seja identificado
    let persistentDriverId = null;

    const MIN_DISTANCE_METERS = 200;
    const MIN_DURATION_SECONDS = 60;

    route.forEach(point => {
      const ignition = point.attributes.ignition;
      const rawDriverId = point.attributes.driverUniqueId || point.attributes.rfid || point.attributes.ibutton;

      // 1. Atualiza Motorista Persistente se vier identificação
      if (rawDriverId) {
        persistentDriverId = rawDriverId;
        
        // SE JÁ TIVER JORNADA ABERTA COM 'UNKNOWN', ATUALIZA ELA!
        // Isso resolve o problema do RFID chegar 5 segundos depois da ignição
        if (currentShift && currentShift.driverId === 'unknown') {
           currentShift.driverId = rawDriverId;
           currentShift.driverName = resolveDriverName(rawDriverId);
        }
      }

      if (ignition) {
        // Se não tem jornada aberta, abre uma
        if (!currentShift) {
          currentShift = {
            driverId: persistentDriverId || 'unknown', // Usa o último conhecido ou unknown
            startTime: point.serverTime,
            startAddr: point.address || `${point.latitude.toFixed(4)}, ${point.longitude.toFixed(4)}`,
            distance: 0,
            deviceName: deviceName,
            driverName: resolveDriverName(persistentDriverId)
          };
        } else {
          // Se já tem jornada, continua somando
          if (lastPoint) {
            // Se o motorista mudou abruptamente durante a viagem (raro)
            if (persistentDriverId && persistentDriverId !== currentShift.driverId && currentShift.driverId !== 'unknown') {
               // Fecha anterior e abre nova
               finalizeShift(shifts, currentShift, lastPoint, MIN_DISTANCE_METERS, MIN_DURATION_SECONDS);
               currentShift = {
                 driverId: persistentDriverId,
                 startTime: point.serverTime,
                 startAddr: point.address,
                 distance: 0,
                 deviceName: deviceName,
                 driverName: resolveDriverName(persistentDriverId)
               };
            } else {
               currentShift.distance += (point.attributes.distance || 0);
            }
          }
        }
      } else {
        // Ignição OFF - Fecha jornada
        if (currentShift) {
          finalizeShift(shifts, currentShift, point, MIN_DISTANCE_METERS, MIN_DURATION_SECONDS);
          currentShift = null;
          // NOTA: Não resetamos persistentDriverId aqui.
          // Se ele ligar o carro de novo daqui 10 min, assumimos que é o mesmo motorista
          // até que outro passe o cartão.
        }
      }
      lastPoint = point;
    });

    if (currentShift && lastPoint) {
      finalizeShift(shifts, currentShift, lastPoint, MIN_DISTANCE_METERS, MIN_DURATION_SECONDS);
    }

    return shifts;
  };

  const finalizeShift = (list, shift, endPoint, minDist, minDur) => {
    shift.endTime = endPoint.serverTime;
    shift.endAddr = endPoint.address || `${endPoint.latitude.toFixed(4)}, ${endPoint.longitude.toFixed(4)}`;
    shift.duration = differenceInSeconds(new Date(shift.endTime), new Date(shift.startTime));
    
    // Ignora "piscadas" de ignição (menos de 60s ou 200m)
    if (shift.distance > minDist || shift.duration > minDur) {
      list.push(shift);
    }
  };

  const resolveDriverName = (id) => {
    if (!id) return 'Não Identificado';
    const found = drivers.find(d => d.uniqueId === id);
    return found ? found.name : `ID: ${id}`;
  };

  const handleSearch = async () => {
    if (!selectedId) return alert('Selecione um alvo.');
    setLoading(true); setRawData([]);
    try {
      let from, to;
      if (viewMode === 'daily') {
        from = formatISO(startOfDay(parseISO(date))); to = formatISO(endOfDay(parseISO(date)));
      } else {
        const [y, m] = month.split('-'); const md = new Date(parseInt(y), parseInt(m)-1, 1);
        from = formatISO(startOfMonth(md)); to = formatISO(endOfMonth(md));
      }

      let allShifts = [];
      if (filterTarget === 'vehicle') {
        const dev = devices.find(d => d.id === parseInt(selectedId));
        const route = await getRoute(selectedId, from, to);
        if (route.length) allShifts = processRouteData(route, dev.name);
      } else {
        const drvId = drivers.find(d => d.id === parseInt(selectedId))?.uniqueId;
        if (!drvId) return alert('Motorista sem ID.');
        const results = await Promise.all(devices.map(async (dev) => {
          try {
            const r = await getRoute(dev.id, from, to);
            return r.length ? processRouteData(r, dev.name).filter(s => s.driverId === drvId) : [];
          } catch { return []; }
        }));
        allShifts = results.flat();
      }
      allShifts.sort((a,b) => new Date(a.startTime) - new Date(b.startTime));
      setRawData(allShifts);
    } catch (e) { alert('Erro ao buscar dados.'); } finally { setLoading(false); }
  };

  const aggregatedData = useMemo(() => {
    if (viewMode === 'daily') return rawData;
    const days = {};
    rawData.forEach(shift => {
      const dayKey = shift.startTime.split('T')[0];
      if (!days[dayKey]) {
        days[dayKey] = { date: dayKey, startTime: shift.startTime, endTime: shift.endTime, totalDuration: 0, totalDistance: 0, vehicle: shift.deviceName, driver: shift.driverName };
      }
      if (new Date(shift.endTime) > new Date(days[dayKey].endTime)) days[dayKey].endTime = shift.endTime;
      days[dayKey].totalDuration += shift.duration;
      days[dayKey].totalDistance += shift.distance;
    });
    return Object.values(days).sort((a,b) => a.date.localeCompare(b.date));
  }, [rawData, viewMode]);

  const formatDur = (s) => { const h = Math.floor(s/3600); const m = Math.floor((s%3600)/60); return `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}`; };
  const getDayOfWeek = (d) => format(parseISO(d), 'EEEE', { locale: ptBR });
  const totalTime = aggregatedData.reduce((acc, cur) => acc + (cur.duration || cur.totalDuration), 0);
  const totalDist = aggregatedData.reduce((acc, cur) => acc + (cur.distance || cur.totalDistance), 0);

  const exportExcel = () => {
    const data = aggregatedData.map(r => viewMode==='daily'?{Data:new Date(r.startTime).toLocaleDateString(),Início:new Date(r.startTime).toLocaleTimeString(),Fim:new Date(r.endTime).toLocaleTimeString(),Veículo:r.deviceName,Motorista:r.driverName,'Duração':formatDur(r.duration),'Distância':(r.distance/1000).toFixed(2)}:{Data:new Date(r.date).toLocaleDateString(),Dia:getDayOfWeek(r.date),'Total Horas':formatDur(r.totalDuration),'Total Km':(r.totalDistance/1000).toFixed(2)});
    const ws = XLSX.utils.json_to_sheet(data); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Jornada"); XLSX.writeFile(wb, "jornada.xlsx");
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end"><h1 className="text-2xl font-bold text-slate-800">Controle de Jornada</h1></div>
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-2"><label className="text-xs font-bold text-slate-500 block mb-1">Filtrar Por</label><div className="flex bg-slate-100 rounded p-1"><button onClick={()=>setFilterTarget('vehicle')} className={`flex-1 py-1 rounded text-xs font-bold ${filterTarget==='vehicle'?'bg-white shadow text-blue-600':'text-slate-500'}`}>Veículo</button><button onClick={()=>setFilterTarget('driver')} className={`flex-1 py-1 rounded text-xs font-bold ${filterTarget==='driver'?'bg-white shadow text-blue-600':'text-slate-500'}`}>Motorista</button></div></div>
        <div className="md:col-span-3"><label className="text-xs font-bold text-slate-500 block mb-1">{filterTarget==='vehicle'?'Veículo':'Motorista'}</label><select className="w-full border p-2 rounded bg-white text-sm" value={selectedId} onChange={e=>setSelectedId(e.target.value)}><option value="">Selecione...</option>{filterTarget==='vehicle'?devices.map(d=><option key={d.id} value={d.id}>{d.name}</option>):drivers.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div className="md:col-span-2"><label className="text-xs font-bold text-slate-500 block mb-1">Visão</label><div className="flex bg-slate-100 rounded p-1"><button onClick={()=>setViewMode('daily')} className={`flex-1 py-1 rounded text-xs font-bold ${viewMode==='daily'?'bg-white shadow text-blue-600':'text-slate-500'}`}>Diária</button><button onClick={()=>setViewMode('monthly')} className={`flex-1 py-1 rounded text-xs font-bold ${viewMode==='monthly'?'bg-white shadow text-blue-600':'text-slate-500'}`}>Mensal</button></div></div>
        <div className="md:col-span-3"><label className="text-xs font-bold text-slate-500 block mb-1">{viewMode==='daily'?'Data':'Mês'}</label>{viewMode==='daily'?<input type="date" className="w-full border p-2 rounded bg-white text-sm" value={date} onChange={e=>setDate(e.target.value)}/>:<input type="month" className="w-full border p-2 rounded bg-white text-sm" value={month} onChange={e=>setMonth(e.target.value)}/>}</div>
        <div className="md:col-span-2"><button onClick={handleSearch} disabled={loading} className="w-full bg-blue-600 text-white py-2 rounded-lg font-bold flex justify-center items-center gap-2 hover:bg-blue-700 shadow-md">{loading?'...':<><Search size={16}/> Buscar</>}</button></div>
      </div>

      {aggregatedData.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <div className="bg-slate-800 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3"><Clock size={24} className="opacity-70"/><div><p className="text-xs opacity-70 uppercase font-bold">Tempo Total</p><p className="text-xl font-bold">{formatDur(totalTime)}</p></div></div>
            <div className="bg-blue-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3"><Truck size={24} className="opacity-70"/><div><p className="text-xs opacity-70 uppercase font-bold">Distância</p><p className="text-xl font-bold">{(totalDist/1000).toFixed(1)} km</p></div></div>
            <button onClick={exportExcel} className="ml-auto bg-green-100 text-green-700 px-4 py-2 rounded-lg font-bold hover:bg-green-200 flex items-center gap-2"><Download size={18}/> Excel</button>
          </div>
          <div className="bg-white rounded-xl shadow border border-slate-200 overflow-hidden"><table className="w-full text-sm text-left"><thead className="bg-slate-50 border-b text-slate-500 uppercase text-xs"><tr>
            {viewMode==='daily'?<><th className="px-4 py-3">Início</th><th className="px-4 py-3">Fim</th><th className="px-4 py-3">Duração</th><th className="px-4 py-3">Distância</th><th className="px-4 py-3">Veículo</th><th className="px-4 py-3">Motorista</th><th className="px-4 py-3">Origem / Destino</th></>
            :<><th className="px-4 py-3">Dia</th><th className="px-4 py-3">Semana</th><th className="px-4 py-3">Início</th><th className="px-4 py-3">Fim</th><th className="px-4 py-3">Total Tempo</th><th className="px-4 py-3">Total Km</th><th className="px-4 py-3 text-center">Status</th></>}
          </tr></thead><tbody className="divide-y divide-slate-100">{aggregatedData.map((row,idx)=>(<tr key={idx} className="hover:bg-slate-50">
            {viewMode==='daily'?<>
              <td className="px-4 py-3">{new Date(row.startTime).toLocaleTimeString()}</td><td className="px-4 py-3">{new Date(row.endTime).toLocaleTimeString()}</td><td className="px-4 py-3 font-bold text-blue-600">{formatDur(row.duration)}</td><td className="px-4 py-3">{(row.distance/1000).toFixed(1)} km</td><td className="px-4 py-3">{row.deviceName}</td><td className="px-4 py-3">{row.driverName}</td><td className="px-4 py-3 text-xs text-slate-400 max-w-[200px] truncate">{row.startAddr} <ChevronRight size={10} className="inline"/> {row.endAddr}</td>
            </>:<>
              <td className="px-4 py-3 font-bold">{new Date(row.date).getUTCDate().toString().padStart(2,'0')}</td><td className="px-4 py-3 text-slate-500 capitalize">{getDayOfWeek(row.date)}</td><td className="px-4 py-3">{new Date(row.startTime).toLocaleTimeString()}</td><td className="px-4 py-3">{new Date(row.endTime).toLocaleTimeString()}</td><td className="px-4 py-3 font-bold text-blue-600">{formatDur(row.totalDuration)}</td><td className="px-4 py-3">{(row.totalDistance/1000).toFixed(1)} km</td><td className="px-4 py-3 text-center"><span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold">COMPLETO</span></td>
            </>}
          </tr>))}</tbody></table></div>
        </div>
      )}
      {!loading && aggregatedData.length === 0 && <div className="text-center py-12 text-slate-400 border-2 border-dashed border-slate-200 rounded-xl"><Calendar size={48} className="mx-auto mb-3 opacity-30"/><p>Nenhuma jornada.</p></div>}
    </div>
  );
}
