import React, { useState, useEffect, useRef } from 'react';
import { getDevices, getRoute, getTrips } from '../services/api';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Play, Pause, Search, RotateCcw, Calendar, ChevronRight, Clock } from 'lucide-react';
import { startOfDay, endOfDay, formatISO } from 'date-fns';

const createIcon = (d, rot) => {
  const iconUrl = d?.attributes?.customIconUrl;
  const html = iconUrl 
    ? `<div style="transform:rotate(${rot}deg);width:100%;height:100%;display:flex;justify-content:center;align-items:center;"><img src="${iconUrl}" style="width:40px;height:40px;object-fit:contain;"/></div>`
    : `<svg viewBox="0 0 24 24" fill="#3b82f6" stroke="white" stroke-width="2" style="transform:rotate(${rot}deg);"><path d="M12 2L2 22L12 18L22 22L12 2Z"/></svg>`;
  return L.divIcon({ html, className: 'bg-transparent', iconSize:[40,40], iconAnchor:[20,20] });
};

const MapController = ({ pos }) => {
  const map = useMap();
  useEffect(() => {
    if(pos && pos.length > 0) {
      const bounds = L.latLngBounds(pos.map(p => [p.latitude, p.longitude]));
      if(bounds.isValid()) map.fitBounds(bounds, { padding: [50,50] });
    }
  }, [pos, map]);
  return null;
};

export default function Replay() {
  const [devices, setDevices] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Dados
  const [trips, setTrips] = useState([]); // Lista de viagens do dia
  const [route, setRoute] = useState([]); // Rota carregada para o player
  
  // Player
  const [isPlaying, setIsPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const [speed, setSpeed] = useState(200);
  const timerRef = useRef(null);

  useEffect(() => { getDevices().then(setDevices); }, []);

  // Busca Viagens (Trips) ao mudar data ou veículo
  const fetchTrips = async () => {
    if(!selectedId) return;
    setTrips([]); setRoute([]);
    const from = formatISO(startOfDay(new Date(date)));
    const to = formatISO(endOfDay(new Date(date)));
    try {
      const data = await getTrips(selectedId, from, to);
      setTrips(data);
    } catch(e) { alert('Erro ao buscar viagens.'); }
  };

  // Carrega uma viagem específica no Player
  const loadTrip = async (trip) => {
    setIsPlaying(false); setIndex(0);
    try {
      const data = await getRoute(selectedId, trip.startTime, trip.endTime);
      setRoute(data);
    } catch(e) { alert('Erro ao carregar trajeto.'); }
  };

  useEffect(() => {
    if(isPlaying && index < route.length - 1) {
      timerRef.current = setTimeout(() => setIndex(i => i + 1), speed);
    } else setIsPlaying(false);
    return () => clearTimeout(timerRef.current);
  }, [isPlaying, index, route, speed]);

  const currentPos = route[index];
  const device = devices.find(d => d.id === parseInt(selectedId));

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">
      {/* SIDEBAR DE CONTROLE E VIAGENS */}
      <div className="w-80 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col shrink-0">
        <div className="p-4 border-b bg-slate-50 rounded-t-xl">
          <h2 className="font-bold text-slate-800 mb-4">Configuração</h2>
          <div className="space-y-3">
            <div><label className="text-xs font-bold text-slate-500">Veículo</label><select className="w-full border p-2 rounded" value={selectedId} onChange={e=>setSelectedId(e.target.value)}><option value="">Selecione...</option>{devices.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
            <div><label className="text-xs font-bold text-slate-500">Data</label><input type="date" className="w-full border p-2 rounded" value={date} onChange={e=>setDate(e.target.value)}/></div>
            <button onClick={fetchTrips} className="w-full bg-blue-600 text-white py-2 rounded font-bold hover:bg-blue-700 flex justify-center gap-2"><Search size={16}/> Buscar Viagens</button>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
          {trips.length === 0 && <div className="text-center text-slate-400 py-8 text-xs">Nenhuma viagem encontrada.</div>}
          {trips.map((t, i) => (
            <div key={i} onClick={() => loadTrip(t)} className="p-3 border rounded-lg hover:bg-blue-50 cursor-pointer transition-colors group">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-slate-700 text-sm">Viagem #{i+1}</span>
                <ChevronRight size={16} className="text-slate-400 group-hover:text-blue-500"/>
              </div>
              <div className="flex gap-4 text-xs text-slate-500">
                <div className="flex items-center gap-1"><Clock size={12}/> {new Date(t.startTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})} - {new Date(t.endTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                <div>{(t.distance/1000).toFixed(1)} km</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MAPA E PLAYER */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 relative overflow-hidden flex flex-col">
        <MapContainer center={[-14.2350, -51.9253]} zoom={4} style={{ height: '100%', flex: 1 }} zoomControl={false}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />
          <MapController pos={route} />
          {route.length > 0 && <Polyline positions={route.map(p=>[p.latitude, p.longitude])} color="#3b82f6" weight={4} />}
          {currentPos && device && <Marker position={[currentPos.latitude, currentPos.longitude]} icon={createIcon(device, currentPos.course)}><Popup>{device.name}</Popup></Marker>}
        </MapContainer>

        {/* PLAYER CONTROL */}
        {route.length > 0 && (
          <div className="p-4 bg-slate-900 text-white flex items-center gap-4 shrink-0">
            <button onClick={() => {setIndex(0); setIsPlaying(true)}}><RotateCcw size={20}/></button>
            <button onClick={() => setIsPlaying(!isPlaying)} className="bg-blue-600 p-3 rounded-full hover:bg-blue-700">{isPlaying ? <Pause size={20} fill="white"/> : <Play size={20} fill="white" className="ml-1"/>}</button>
            <div className="flex-1">
              <input type="range" min="0" max={route.length-1} value={index} onChange={e=>setIndex(parseInt(e.target.value))} className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500"/>
              <div className="flex justify-between text-xs text-slate-400 mt-1">
                <span>{new Date(route[0].serverTime).toLocaleTimeString()}</span>
                <span className="text-white font-bold">{currentPos ? new Date(currentPos.serverTime).toLocaleTimeString() : '--:--'} | {(currentPos?.speed*1.852).toFixed(0)} km/h</span>
                <span>{new Date(route[route.length-1].serverTime).toLocaleTimeString()}</span>
              </div>
            </div>
            <div className="flex gap-1">
              {[200, 100, 50].map(s => (
                <button key={s} onClick={()=>setSpeed(s)} className={`px-2 py-1 rounded text-xs font-bold ${speed===s?'bg-blue-600':'bg-slate-700'}`}>{s===200?'1x':s===100?'2x':'4x'}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
