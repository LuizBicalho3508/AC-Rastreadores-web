import React, { useEffect, useState } from 'react';
import { getDevices, getPositions, getSummary, getEvents, getCustomEvents } from '../services/api';
import { calculateScores } from '../utils/telemetry';
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, formatISO, isToday, parseISO } from 'date-fns';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend 
} from 'recharts';
import { 
  Activity, Zap, Gauge, CloudSun, CheckCircle, AlertTriangle, ArrowUp, MapPin, Loader2, SignalHigh 
} from 'lucide-react';
import axios from 'axios';

const Card = ({ title, value, subtext, icon: Icon, color, loading }) => (
  <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center justify-between h-32 transition-transform hover:scale-[1.02]">
    <div>
      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{title}</p>
      {loading ? <div className="h-8 w-24 bg-slate-100 animate-pulse rounded"/> : <h3 className="text-3xl font-bold text-slate-800">{value}</h3>}
      {!loading && subtext && <p className="text-xs text-slate-500 mt-1 truncate max-w-[150px]">{subtext}</p>}
    </div>
    <div className={`p-4 rounded-full ${color} text-white shadow-lg opacity-90`}>
      <Icon size={24} />
    </div>
  </div>
);

const WeatherCard = ({ weatherData, loading }) => (
  <div className="bg-gradient-to-br from-blue-600 to-cyan-500 p-6 rounded-xl shadow-lg text-white relative overflow-hidden h-32 flex flex-col justify-center">
    <CloudSun size={80} className="absolute -right-6 -top-6 opacity-20 rotate-12" />
    <p className="text-xs font-bold uppercase tracking-wider opacity-90 mb-1 z-10">Clima na Frota</p>
    {loading ? (
      <div className="animate-pulse flex gap-2"><div className="h-6 w-6 bg-white/30 rounded-full"/><div className="h-6 w-20 bg-white/30 rounded"/></div>
    ) : weatherData.length === 0 ? (
      <div className="text-sm opacity-80 z-10">Sem dados de localização.</div>
    ) : (
      <div className="z-10 space-y-1">
        {weatherData.slice(0, 1).map((w, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="text-3xl font-bold">{w.temp}°C</span>
            <div className="flex flex-col"><span className="text-xs font-medium flex items-center gap-1"><MapPin size={10}/> {w.name}</span><span className="text-[10px] opacity-80 capitalize">{w.desc}</span></div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ ignitionOn: 0, maxSpeed: 0, maxSpeedVehicle: '-', total: 0 });
  const [availabilityData, setAvailabilityData] = useState([]);
  const [distanceData, setDistanceData] = useState([]);
  const [scoreData, setScoreData] = useState([]);
  const [weatherData, setWeatherData] = useState([]);

  useEffect(() => { loadDashboardData(); }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const now = new Date();
      
      const [devices, positions] = await Promise.all([getDevices().catch(()=>[]), getPositions().catch(()=>[])]);
      
      const ignitionOnCount = positions.filter(p => p.attributes?.ignition === true).length;

      let onlineToday = 0, offline = 0;
      devices.forEach(d => {
        if (d.lastUpdate && isToday(parseISO(d.lastUpdate))) onlineToday++; else offline++;
      });
      setAvailabilityData([
        { name: 'Comunicando', value: onlineToday, color: '#22c55e' },
        { name: 'Sem Sinal', value: offline, color: '#ef4444' }
      ]);

      const monthStart = formatISO(startOfMonth(now));
      const monthEnd = formatISO(endOfMonth(now));
      const weekStart = formatISO(startOfWeek(now, { weekStartsOn: 1 }));
      const weekEnd = formatISO(endOfWeek(now, { weekStartsOn: 1 }));

      let summaryMonth = [], summaryWeek = [], eventsMonth = [], customEvents = [];

      if (devices.length > 0) {
        // Correção: Passamos um ARRAY de IDs. A API.js agora sabe serializar isso para ?deviceId=1&deviceId=2
        const deviceIds = devices.map(d => d.id);
        
        [summaryMonth, summaryWeek, eventsMonth, customEvents] = await Promise.all([
          getSummary(deviceIds, monthStart, monthEnd).catch(() => []),
          getSummary(deviceIds, weekStart, weekEnd).catch(() => []),
          getEvents(monthStart, monthEnd).catch(() => []), // Events pode precisar de filtro manual ou IDs dependendo da versão Traccar
          getCustomEvents(monthStart, monthEnd).catch(() => [])
        ]);
      }

      let maxSpd = 0, maxSpdName = 'Nenhum';
      if (Array.isArray(summaryMonth)) {
        summaryMonth.forEach(s => {
          if (s.maxSpeed > maxSpd) {
            maxSpd = s.maxSpeed;
            const dev = devices.find(d => d.id === s.deviceId);
            if(dev) maxSpdName = dev.name;
          }
        });
      }
      const maxSpeedKmh = Math.round(maxSpd * 1.852);

      const distMap = Array.isArray(summaryWeek) ? summaryWeek.map(s => ({
        name: devices.find(d => d.id === s.deviceId)?.name || 'ID '+s.deviceId,
        km: Math.round(s.distance / 1000)
      })).sort((a,b) => b.km - a.km).slice(0, 10) : [];
      setDistanceData(distMap);

      const scores = calculateScores(devices, eventsMonth, customEvents);
      setScoreData(scores.slice(0, 10).map(s => ({ name: s.name, score: s.score })));

      setStats({ ignitionOn: ignitionOnCount, maxSpeed: maxSpeedKmh, maxSpeedVehicle: maxSpdName, total: devices.length });

      const locations = [];
      positions.forEach(p => {
        if(p.latitude && p.longitude) {
           const lat = p.latitude.toFixed(1); const lon = p.longitude.toFixed(1);
           if(!locations.find(l => l.lat === lat)) locations.push({ lat, lon, realLat: p.latitude, realLon: p.longitude });
        }
      });

      const weatherPromises = locations.slice(0, 1).map(async (loc) => {
        try {
          const res = await axios.get(`https://api.open-meteo.com/v1/forecast?latitude=${loc.realLat}&longitude=${loc.realLon}&current_weather=true`);
          let cityName = "Região Monitorada";
          try { const geo = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${loc.realLat}&lon=${loc.realLon}&zoom=10`); cityName = geo.data.address.city || geo.data.address.town || "Local"; } catch(e){}
          return { name: cityName, temp: res.data.current_weather.temperature, desc: 'Atual' };
        } catch (e) { return null; }
      });
      const weatherRes = (await Promise.all(weatherPromises)).filter(w => w);
      setWeatherData(weatherRes);

    } catch (e) { console.error(e); } 
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div><h1 className="text-2xl font-bold text-slate-800">Dashboard Operacional</h1><p className="text-slate-500 text-sm">Visão geral da frota.</p></div>
        {loading && <Loader2 className="animate-spin text-blue-600"/>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card title="Em Operação" value={stats.ignitionOn} subtext="Veículos Ligados Agora" icon={Zap} color="bg-green-500" loading={loading} />
        <Card title="Velocidade Máx. (Mês)" value={`${stats.maxSpeed} km/h`} subtext={stats.maxSpeedVehicle} icon={Gauge} color="bg-red-500" loading={loading} />
        <Card title="Total Frota" value={stats.total} subtext="Dispositivos Cadastrados" icon={Activity} color="bg-blue-600" loading={loading} />
        <WeatherCard weatherData={weatherData} loading={loading} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col">
          <h3 className="font-bold text-slate-700 mb-6 flex items-center gap-2"><SignalHigh size={18} className="text-green-500"/> Disponibilidade (Hoje)</h3>
          <div className="h-64 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={availabilityData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                  {availabilityData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                </Pie>
                <RechartsTooltip />
                <Legend verticalAlign="bottom" height={36}/>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><div className="text-center mt-[-24px]"><span className="text-3xl font-bold text-slate-700">{availabilityData[0]?.value || 0}</span><p className="text-[10px] text-slate-400 uppercase">Online</p></div></div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col">
          <h3 className="font-bold text-slate-700 mb-6 flex items-center gap-2"><ArrowUp size={18} className="text-blue-500"/> Top Distância (Semana)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distanceData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={80} tick={{fontSize: 10}} />
                <RechartsTooltip cursor={{fill: 'transparent'}} contentStyle={{borderRadius:'8px'}} />
                <Bar dataKey="km" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={15} name="Km Percorridos" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 lg:col-span-2">
          <h3 className="font-bold text-slate-700 mb-6 flex items-center gap-2"><Activity size={18} className="text-purple-500"/> Score de Condução (Média Diária)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{fontSize: 12}} />
                <YAxis domain={[0, 100]} />
                <RechartsTooltip contentStyle={{borderRadius: '8px'}} />
                <Bar dataKey="score" radius={[4, 4, 0, 0]} barSize={40} name="Pontuação">
                  {scoreData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.score >= 90 ? '#22c55e' : entry.score >= 70 ? '#eab308' : '#ef4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
