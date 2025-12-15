import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { getDevices, getPositions, getDrivers, sendCommand, getRoute } from '../services/api';
import { useSocket } from '../hooks/useSocket';
import { Car, Navigation, Power, Search, Clock, Smartphone, User, Lock, LockOpen, Send, X, Layers, AlertTriangle, Map as LucideMap, CircleDot } from 'lucide-react';
import { subMinutes, formatISO } from 'date-fns';

// --- MARCADOR SUAVE SEGURO ---
const InterpolatedMarker = ({ position, icon, children, eventHandlers }) => {
  const [renderPos, setRenderPos] = useState(position);
  const requestRef = useRef();
  const previousPos = useRef(position);
  const targetPos = useRef(position);
  const startTime = useRef(null);
  
  useEffect(() => {
    // Safety check: Se a posição for inválida, não anima
    if (!position || isNaN(position[0]) || isNaN(position[1])) return;

    if (position[0] !== targetPos.current[0] || position[1] !== targetPos.current[1]) {
      previousPos.current = renderPos;
      targetPos.current = position;
      startTime.current = null;
      
      const animate = (time) => {
        if (!startTime.current) startTime.current = time;
        const progress = Math.min((time - startTime.current) / 1000, 1); // 1s duração

        const lat = previousPos.current[0] + (targetPos.current[0] - previousPos.current[0]) * progress;
        const lng = previousPos.current[1] + (targetPos.current[1] - previousPos.current[1]) * progress;

        if (!isNaN(lat) && !isNaN(lng)) {
            setRenderPos([lat, lng]);
        }

        if (progress < 1) {
          requestRef.current = requestAnimationFrame(animate);
        }
      };
      
      cancelAnimationFrame(requestRef.current);
      requestRef.current = requestAnimationFrame(animate);
    }
  }, [position]);

  useEffect(() => () => cancelAnimationFrame(requestRef.current), []);

  // Safety render: se renderPos for inválido, não renderiza nada para não quebrar o mapa
  if (!renderPos || isNaN(renderPos[0])) return null;

  return (
    <Marker position={renderPos} icon={icon} eventHandlers={eventHandlers}>
      {children}
    </Marker>
  );
};

// --- ÍCONES ---
const createIcon = (dev, color, rotation = 0) => {
  const rotStyle = `transform: rotate(${rotation || 0}deg); transition: transform 0.5s linear;`;
  
  if (dev.attributes?.customIconUrl) {
    const iconHtml = `<div style="${rotStyle} width:100%; height:100%; display:flex; align-items:center; justify-content:center;"><img src="${dev.attributes.customIconUrl}" style="width:40px;height:40px;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5));"/></div>`;
    return L.divIcon({ html: iconHtml, className: 'bg-transparent', iconSize: [40, 40], iconAnchor: [20, 20], popupAnchor: [0, -20] });
  }
  
  const paths = { car: 'M12 2L2 22L12 18L22 22L12 2Z' }; // Default simplificado
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="1.5" style="${rotStyle} filter:drop-shadow(0 3px 3px rgba(0,0,0,0.5));"><path d="${paths.car}" /></svg>`;
  return L.divIcon({ html: svg, className: 'bg-transparent', iconSize: [40, 40], iconAnchor: [20, 20], popupAnchor: [0, -10] });
};

// --- CONTROLADOR ZOOM ---
const MapController = ({ selectedPos, isFollowing }) => {
  const map = useMap();
  useEffect(() => { 
    if (isFollowing && selectedPos && selectedPos.latitude) {
        map.flyTo([selectedPos.latitude, selectedPos.longitude], 17, { duration: 0.5 }); 
    }
  }, [selectedPos, isFollowing, map]);
  return null;
};

export default function Mapa() {
  const [devices, setDevices] = useState({});
  const [positions, setPositions] = useState({});
  const [drivers, setDrivers] = useState({});
  const [driverSessions, setDriverSessions] = useState({});
  const [trails, setTrails] = useState({});
  
  const [activeLayer, setActiveLayer] = useState(() => localStorage.getItem('fleetMapLayer') || 'streets');
  const [selectedId, setSelectedId] = useState(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [filter, setFilter] = useState('');
  
  const [isCmdOpen, setIsCmdOpen] = useState(false);
  const [cmdType, setCmdType] = useState('positionSingle');
  const [customCmd, setCustomCmd] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    Promise.all([getDevices().catch(()=>[]), getPositions().catch(()=>[]), getDrivers().catch(()=>[])]).then(([devs, pos, drvs]) => {
      const devMap = {}; devs.forEach(d => devMap[d.id] = d); setDevices(devMap);
      const posMap = {}; 
      const initTrails = {};
      
      pos.forEach(p => { 
          posMap[p.deviceId] = p;
          if(p.latitude) initTrails[p.deviceId] = [[p.latitude, p.longitude]];
      });
      
      setPositions(posMap);
      setTrails(initTrails);
      
      const drvMap = {}; if(Array.isArray(drvs)) drvs.forEach(d => drvMap[d.uniqueId] = d.name); setDrivers(drvMap);
    });
  }, []);

  useSocket((data) => {
    if (data.positions) {
      setPositions(prev => {
        const n = { ...prev };
        const nTrails = { ...trails };
        const nSessions = { ...driverSessions };

        data.positions.forEach(p => {
          n[p.deviceId] = p;
          if (p.latitude && p.longitude) {
             const tr = nTrails[p.deviceId] ? [...nTrails[p.deviceId]] : [];
             tr.unshift([p.latitude, p.longitude]);
             if(tr.length > 20) tr.pop();
             nTrails[p.deviceId] = tr;
          }
          // Driver Logic
          const rawId = p.attributes?.driverUniqueId || p.attributes?.rfid || (p.attributes?.type==='UEX' && p.attributes?.serial?.split('|')[4]);
          if(rawId) nSessions[p.deviceId] = drivers[rawId] || `ID: ${rawId}`;
          else if(p.attributes?.ignition === false) delete nSessions[p.deviceId];
        });
        setTrails(nTrails);
        setDriverSessions(nSessions);
        return n;
      });
    }
    if (data.devices) setDevices(prev => { const n = { ...prev }; data.devices.forEach(d => n[d.id] = d); return n; });
  });

  const handleSelect = (id) => { setSelectedId(id); setIsFollowing(true); };
  
  const handleSendCommand = async () => {
    if (!selectedId) return;
    setSending(true);
    const payload = { deviceId: selectedId, type: cmdType, attributes: cmdType==='custom'?{data:customCmd}:{} };
    try { await sendCommand(payload); alert('Enviado!'); setIsCmdOpen(false); } catch (e) { alert('Erro: ' + (e.response?.data?.message||e.message)); } finally { setSending(false); }
  };

  const getDriverDisplay = (id) => driverSessions[id] || 'Sem Motorista';
  const getListIcon = (dev) => dev.attributes?.customIconUrl ? <img src={dev.attributes.customIconUrl} className="w-5 h-5 object-contain"/> : <Car size={20}/>;
  
  const deviceList = Object.values(devices).filter(d => d.name.toLowerCase().includes(filter.toLowerCase()));
  const selectedDevice = devices[selectedId];

  const layers = {
    'streets': { name: 'Mapa Claro', url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png' },
    'dark': { name: 'Mapa Escuro', url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png' },
    'satellite': { name: 'Satélite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
    'hybrid': { name: 'Híbrido', url: 'http://mt0.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}' }
  };

  return (
    <div className="flex h-[calc(100vh-2rem)] w-full relative bg-slate-100 overflow-hidden rounded-xl border border-slate-300">
      
      <div className="w-[350px] bg-white flex flex-col h-full border-r border-slate-300 shrink-0 z-20 shadow-xl">
        <div className="p-3 bg-slate-900 text-white"><h2 className="font-bold flex gap-2"><Navigation size={18}/> Frota ({deviceList.length})</h2><div className="mt-2 relative"><Search className="absolute left-2 top-2 h-4 w-4 text-slate-400"/><input className="w-full bg-slate-800 pl-8 p-1.5 rounded text-sm" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Buscar..."/></div></div>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {deviceList.map(dev => {
            const pos = positions[dev.id];
            const isSelected = selectedId === dev.id;
            return (
              <div key={dev.id} onClick={()=>handleSelect(dev.id)} className={`p-3 border-b cursor-pointer hover:bg-slate-50 ${isSelected?'bg-blue-50 border-l-4 border-l-blue-600':''}`}>
                <div className="flex justify-between mb-1">
                  <div className="flex gap-2 items-center font-bold text-sm text-slate-700">{getListIcon(dev)} {dev.name}</div>
                  <div className="flex flex-col items-end"><span className="text-[10px] bg-indigo-50 text-indigo-700 px-1 rounded flex gap-1"><User size={10}/> {getDriverDisplay(dev.id)}</span><span className="text-[10px] text-slate-400 mt-0.5">{pos ? new Date(pos.serverTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : '--:--'}</span></div>
                </div>
                <div className="flex justify-between text-xs text-slate-500 bg-slate-100 p-2 rounded">
                   <div className="flex flex-col items-center"><Power size={14} className={pos?.attributes?.ignition?"text-green-600":"text-red-500"}/><span className="text-[9px]">IGN</span></div>
                   <div className="flex flex-col items-center">{(pos?.attributes?.blocked||pos?.attributes?.out1)?<Lock size={14} className="text-red-600"/>:<LockOpen size={14} className="text-green-600"/>}<span className="text-[9px]">BLOQ</span></div>
                   <div className="flex flex-col items-center"><span className="font-bold text-slate-800">{pos ? (pos.speed*1.852).toFixed(0) : 0}</span><span className="text-[9px]">KM/H</span></div>
                </div>
                {isSelected && <button onClick={(e)=>{e.stopPropagation();setIsCmdOpen(true)}} className="mt-2 w-full bg-slate-800 text-white text-xs py-1.5 rounded font-bold hover:bg-black">COMANDOS</button>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex-1 h-full relative z-10 bg-slate-200">
        <MapContainer center={[-14.2350, -51.9253]} zoom={4} style={{ height: '100%', width: '100%' }}>
          <div className="leaflet-top leaflet-right"><div className="leaflet-control bg-white shadow rounded p-1 flex flex-col gap-1">{Object.keys(layers).map(k=><button key={k} onClick={()=>setActiveLayer(k)} className="p-1 hover:bg-slate-100 rounded" title={k}><Layers size={16}/></button>)}</div></div>
          <TileLayer url={layers[activeLayer].url} attribution="&copy; OpenStreetMap"/>
          <MapController selectedPos={positions[selectedId]} isFollowing={isFollowing}/>
          {Object.values(trails).map((t,i)=><Polyline key={i} positions={t} color="#3b82f6" weight={4} opacity={0.6}/>)}
          {Object.values(positions).map(pos => {
             const dev = devices[pos.deviceId];
             if(!dev || !pos.latitude) return null;
             let color = pos.attributes.ignition ? '#eab308' : '#ef4444';
             if(pos.speed > 1) color = '#22c55e';
             if(dev.status === 'offline') color = '#64748b';
             return <InterpolatedMarker key={pos.id} position={[pos.latitude, pos.longitude]} icon={createIcon(dev, color, pos.course)} eventHandlers={{click:()=>handleSelect(dev.id)}}><Popup><strong>{dev.name}</strong><br/>{getDriverDisplay(dev.id)}</Popup></InterpolatedMarker>;
          })}
        </MapContainer>
        {isFollowing && <button onClick={()=>setIsFollowing(false)} className="absolute top-4 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-4 py-1.5 rounded-full text-xs font-bold shadow-lg z-[1000] animate-pulse">PARAR SEGUIR</button>}
      </div>

      {isCmdOpen && selectedDevice && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white p-5 rounded-xl w-full max-w-sm shadow-2xl">
            <h3 className="font-bold text-lg mb-4 flex justify-between">Enviar Comando <button onClick={()=>setIsCmdOpen(false)}><X/></button></h3>
            <div className="space-y-3">
              <select className="w-full border p-2 rounded" value={cmdType} onChange={e=>setCmdType(e.target.value)}><option value="positionSingle">Pedir Posição</option><option value="engineStop">Bloquear</option><option value="engineResume">Desbloquear</option><option value="custom">Custom</option></select>
              {cmdType==='custom' && <input className="w-full border p-2 rounded font-mono" placeholder="Comando..." value={customCmd} onChange={e=>setCustomCmd(e.target.value)}/>}
              <button onClick={handleSendCommand} disabled={sending} className="w-full bg-slate-900 text-white py-2 rounded font-bold">{sending?'Enviando...':'Confirmar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
