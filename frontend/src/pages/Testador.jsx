import React, { useState, useEffect, useRef } from 'react';
import { getDevices, sendCommand, getPositions, getRoute, getEvents } from '../services/api';
import { useSocket } from '../hooks/useSocket';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { Search, Activity, Wifi, WifiOff, Battery, Power, Send, Terminal, MapPin, RefreshCw, Lock, LockOpen, Key, CreditCard, Radio, FileText, CheckCircle, AlertTriangle, X, History, Clock, Download, Calendar } from 'lucide-react';
import { startOfDay, endOfDay, formatISO, parseISO } from 'date-fns';
import * as XLSX from 'xlsx';

const Toast = ({ message, type, onClose }) => {
  useEffect(() => { const t = setTimeout(onClose, 5000); return () => clearTimeout(t); }, [onClose]);
  const bg = type === 'success' ? 'bg-green-600' : type === 'error' ? 'bg-red-600' : 'bg-blue-600';
  const icon = type === 'success' ? <CheckCircle size={20}/> : type === 'error' ? <AlertTriangle size={20}/> : <Activity size={20}/>;
  return (
    <div className={`fixed top-4 right-4 z-[9999] ${bg} text-white px-6 py-4 rounded-lg shadow-2xl flex items-center gap-3 transition-all animate-in slide-in-from-right duration-500`}>
      {icon}<div><p className="font-bold text-sm">{type==='error'?'Atenção':'Sucesso'}</p><p className="text-xs opacity-90">{message}</p></div><button onClick={onClose} className="ml-4 hover:bg-white/20 p-1 rounded"><X size={16}/></button>
    </div>
  );
};

const pulsingIcon = L.divIcon({
  html: `<div class="relative flex h-6 w-6"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span><span class="relative inline-flex rounded-full h-6 w-6 bg-blue-500 border-2 border-white shadow-sm"></span></div>`,
  className: 'bg-transparent', iconSize: [24, 24], iconAnchor: [12, 12]
});

const MapRecenter = ({ position }) => {
  const map = useMap();
  useEffect(() => { if (position && position.latitude) map.flyTo([position.latitude, position.longitude], 16, { animate: true }); }, [position, map]);
  return null;
};

const formatLogDetails = (data) => {
  if (!data || typeof data !== 'object') return String(data);
  let details = '';
  const attrs = data.attributes || {};
  if (data.latitude) details += `Lat:${data.latitude.toFixed(5)} Lon:${data.longitude.toFixed(5)} ${(data.speed * 1.852).toFixed(0)}km/h. `;
  if (attrs.ignition !== undefined) details += `Ign:${attrs.ignition?'ON':'OFF'} `;
  if (attrs.power) details += `Ext:${attrs.power.toFixed(1)}V `;
  
  let packageType = attrs.type || (data.type ? 'EVENTO' : 'GPS');
  if(data.type && !attrs.type) packageType = data.type.toUpperCase();
  let extraInfo = '';
  let foundId = attrs.driverUniqueId || attrs.rfid || attrs.ibutton;
  if (packageType === 'STT') packageType = 'STATUS PERIÓDICO';
  if (packageType === 'ALT') packageType = 'ALERTA';
  if (!foundId && attrs.type === 'UEX' && attrs.serial) foundId = attrs.serial.split('|')[4];
  if (foundId) { packageType = 'IDENTIFICAÇÃO MOTORISTA'; extraInfo = `ID: ${foundId}`; }
  if (packageType === 'CMD') {
      packageType = 'RESPOSTA COMANDO';
      if (attrs.result?.includes('Enable1')) extraInfo = 'BLOQUEIO EFETUADO';
      else if (attrs.result?.includes('Disable1')) extraInfo = 'DESBLOQUEIO EFETUADO';
      else extraInfo = attrs.result;
  }
  details += `| ${packageType} ${extraInfo ? `[${extraInfo}]` : ''} `;
  const ignoredKeys = ['ignition', 'blocked', 'power', 'battery', 'distance', 'totalDistance', 'motion', 'hours', 'driverUniqueId', 'io1', 'index', 'status', 'sat', 'odometer', 'priority', 'event', 'rssi', 'pdop', 'hdop']; 
  const rawKeys = Object.entries(attrs).filter(([k]) => !ignoredKeys.includes(k)).map(([k, v]) => `${k}:${v}`);
  if (rawKeys.length > 0) details += `\n   ↳ RAW: {${rawKeys.join(', ')}}`;
  return details;
};

export default function Testador() {
  const [activeTab, setActiveTab] = useState('live');
  const [notification, setNotification] = useState(null);
  const showToast = (msg, type = 'success') => setNotification({ msg, type, id: Date.now() });

  const [imeiInput, setImeiInput] = useState('');
  const [testingDevice, setTestingDevice] = useState(null);
  const [latestPosition, setLatestPosition] = useState(null);
  const [lastDriverId, setLastDriverId] = useState(null);
  const [logs, setLogs] = useState([]);
  const [commandType, setCommandType] = useState('positionSingle');
  const [sendingCmd, setSendingCmd] = useState(false);
  const [lastCommandStatus, setLastCommandStatus] = useState(null);
  const logsEndRef = useRef(null);
  const pollingRef = useRef(null);

  const [histDate, setHistDate] = useState(new Date().toISOString().split('T')[0]);
  const [histLogs, setHistLogs] = useState([]);
  const [histLoading, setHistLoading] = useState(false);
  const [histDevice, setHistDevice] = useState(null);

  const scrollToBottom = () => { logsEndRef.current?.scrollIntoView({ behavior: "smooth" }); };
  useEffect(() => { if(activeTab === 'live') scrollToBottom(); }, [logs, activeTab]);

  useSocket((data) => {
    if (!testingDevice || activeTab !== 'live') return;
    if (data.positions) {
      const pos = data.positions.find(p => p.deviceId === testingDevice.id);
      if (pos) updateLivePosition(pos, 'SOCKET (LIVE)');
    }
    if (data.devices) {
      const dev = data.devices.find(d => d.id === testingDevice.id);
      if (dev) {
        setTestingDevice(prev => ({ ...prev, ...dev }));
        if(dev.status && dev.status !== testingDevice.status) addLog('STATUS', `Novo Estado: ${dev.status.toUpperCase()}`);
      }
    }
    if (data.events) {
       data.events.filter(e => e.deviceId === testingDevice.id).forEach(e => addLog(`EVENTO: ${e.type}`, e));
    }
  });

  useEffect(() => {
    if (testingDevice && activeTab === 'live') {
      addLog('SISTEMA', 'Monitoramento ativo (Polling 3s)...');
      pollingRef.current = setInterval(async () => {
        try {
          const positions = await getPositions();
          const pos = positions.find(p => p.deviceId === testingDevice.id);
          if (pos) {
            setLatestPosition(prev => {
              if (!prev || pos.serverTime !== prev.serverTime || JSON.stringify(pos.attributes) !== JSON.stringify(prev.attributes)) {
                updateLivePosition(pos, 'ATUALIZAÇÃO');
                return pos;
              }
              return prev;
            });
          }
        } catch (e) {}
      }, 3000);
    }
    return () => clearInterval(pollingRef.current);
  }, [testingDevice, activeTab]);

  const updateLivePosition = (pos, source) => {
    setLatestPosition(pos);
    const attrs = pos.attributes || {};
    let foundId = attrs.driverUniqueId || attrs.rfid || attrs.ibutton;
    if (!foundId && attrs.type === 'UEX' && attrs.serial) foundId = attrs.serial.split('|')[4];
    if (foundId && foundId !== lastDriverId) { showToast(`Motorista: ${foundId}`, 'success'); setLastDriverId(foundId); }
    if (attrs.result) {
        if (attrs.result.includes('Enable1')) setLastCommandStatus(true);
        if (attrs.result.includes('Disable1')) setLastCommandStatus(false);
    }
    if (attrs.out1 === true || attrs.io50 == 1 || attrs.blocked === true) setLastCommandStatus(true);
    if (attrs.out1 === false || attrs.io50 == 0 || attrs.blocked === false) setLastCommandStatus(false);
    addLog(source, pos);
  };

  const addLog = (type, data) => {
    const time = new Date().toLocaleTimeString();
    const details = formatLogDetails(data);
    setLogs(prev => [...prev, { id: Date.now(), time, type, details }].slice(-100));
  };

  const handleStartTest = async () => {
    if (!imeiInput) return showToast('Informe o IMEI.', 'error');
    setLogs([]); setTestingDevice(null); setLatestPosition(null); setLastDriverId(null); setLastCommandStatus(null);
    clearInterval(pollingRef.current);
    try {
      const allDevs = await getDevices();
      const found = allDevs.find(d => d.uniqueId === imeiInput);
      if (found) {
        setTestingDevice(found); setHistDevice(found);
        addLog('SUCESSO', `Conectado a: ${found.name}`); showToast('Dispositivo conectado.', 'success');
      } else { showToast('Dispositivo não encontrado.', 'error'); }
    } catch (e) { showToast('Erro API.', 'error'); }
  };

  const handleSendCommand = async () => {
    if (!testingDevice) return;
    setSendingCmd(true);
    addLog('COMANDO', `Enviando: ${commandType}...`);
    try {
      await sendCommand({ deviceId: testingDevice.id, type: commandType });
      addLog('COMANDO', 'Enviado!'); showToast('Comando enviado!', 'success');
    } catch (e) {
      if (e.response?.status === 400) addLog('ERRO 400', 'Comando não suportado.');
      else addLog('ERRO', e.message);
      showToast('Erro ao enviar.', 'error');
    } finally { setSendingCmd(false); }
  };

  const handleFetchHistory = async () => {
    if (!imeiInput) return showToast('Informe o IMEI na aba monitoramento.', 'error');
    setHistLoading(true); setHistLogs([]);
    try {
      let targetId = histDevice?.id;
      if (!targetId) {
         const allDevs = await getDevices();
         const found = allDevs.find(d => d.uniqueId === imeiInput);
         if(found) { setHistDevice(found); targetId = found.id; } else throw new Error('Não encontrado.');
      }
      const from = formatISO(startOfDay(parseISO(histDate))); const to = formatISO(endOfDay(parseISO(histDate)));
      const [routeData, eventsData] = await Promise.all([ getRoute(targetId, from, to).catch(()=>[]), getEvents(from, to).catch(()=>[]) ]);
      const myEvents = eventsData.filter(e => e.deviceId === targetId);
      const combined = [ ...routeData.map(r => ({ ...r, _source: 'GPS' })), ...myEvents.map(e => ({ ...e, _source: 'EVENTO', serverTime: e.eventTime })) ].sort((a,b) => new Date(a.serverTime) - new Date(b.serverTime));
      setHistLogs(combined); showToast(`${combined.length} registros.`, 'success');
    } catch (e) { showToast('Erro ao buscar histórico.', 'error'); } finally { setHistLoading(false); }
  };

  const exportHistoryExcel = () => {
    if (histLogs.length === 0) return;
    const rows = histLogs.map(l => ({ Data: new Date(l.serverTime).toLocaleString(), Tipo: l._source, Detalhes: formatLogDetails(l).replace(/\n/g, ' ').replace(/   ↳/g, '') }));
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Logs"); XLSX.writeFile(wb, `Logs_${imeiInput}.xlsx`);
  };

  const isOnline = testingDevice?.status === 'online';
  const attrs = latestPosition?.attributes || {};
  const isBlocked = attrs.blocked === true || attrs.out1 === true || attrs.io50 == 1 || lastCommandStatus === true;

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col gap-4 relative">
      {notification && <Toast message={notification.msg} type={notification.type} onClose={() => setNotification(null)} />}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden shrink-0">
        <div className="flex border-b border-slate-200">
          <button onClick={() => setActiveTab('live')} className={`flex-1 py-4 text-sm font-bold flex justify-center items-center gap-2 transition-colors ${activeTab === 'live' ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:bg-slate-50'}`}><Activity size={18}/> Monitoramento em Tempo Real</button>
          <button onClick={() => setActiveTab('history')} className={`flex-1 py-4 text-sm font-bold flex justify-center items-center gap-2 transition-colors ${activeTab === 'history' ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:bg-slate-50'}`}><History size={18}/> Histórico de Logs (Dias Anteriores)</button>
        </div>
        <div className="p-4 flex gap-4 items-center bg-slate-50">
          <div className="relative w-96"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"/><input className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm font-mono bg-white" placeholder="Serial / IMEI do Equipamento" value={imeiInput} onChange={e=>setImeiInput(e.target.value)} /></div>
          {activeTab === 'live' ? <button onClick={handleStartTest} className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-blue-700 shadow-sm"><Activity size={18}/> Iniciar Teste</button> : <><input type="date" className="border p-2 rounded-lg text-sm bg-white" value={histDate} onChange={e=>setHistDate(e.target.value)} /><button onClick={handleFetchHistory} disabled={histLoading} className="bg-slate-800 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-slate-900 shadow-sm">{histLoading ? <RefreshCw className="animate-spin"/> : <Search size={18}/>} Buscar Logs</button>{histLogs.length > 0 && <button onClick={exportHistoryExcel} className="bg-green-600 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-green-700 shadow-sm ml-auto"><Download size={18}/> Excel</button>}</>}
        </div>
      </div>
      {activeTab === 'live' ? (
        <div className="flex-1 flex flex-col md:flex-row gap-4 overflow-hidden">
          <div className="w-full md:w-1/2 flex flex-col gap-4 h-full overflow-hidden">
            {testingDevice && (
              <div className="grid grid-cols-4 gap-2 text-center p-2 bg-white rounded-lg border shadow-sm shrink-0">
                 <div className="flex flex-col items-center justify-center border-r">{isOnline ? <Wifi size={20} className="text-green-500"/> : <WifiOff size={20} className="text-red-400"/>}<span className="text-[10px] font-bold mt-1 uppercase">{isOnline ? 'Online' : 'Offline'}</span></div>
                 <div className="flex flex-col items-center justify-center border-r"><Power size={20} className={attrs.ignition ? "text-green-500" : "text-slate-400"}/><span className="text-[10px] font-bold mt-1 uppercase">{attrs.ignition ? 'Ligado' : 'Desligado'}</span></div>
                 <div className="flex flex-col items-center justify-center border-r"><Battery size={20} className={(attrs.power||0) > 12 ? "text-green-500" : "text-slate-400"}/><span className="text-[10px] font-bold mt-1">{attrs.power ? `${attrs.power.toFixed(1)}V` : '-'}</span></div>
                 <div className="flex flex-col items-center justify-center">{isBlocked ? <Lock size={20} className="text-red-500"/> : <LockOpen size={20} className="text-green-500"/>}<span className={`text-[10px] font-bold mt-1 uppercase ${isBlocked ? 'text-red-600' : 'text-green-600'}`}>{isBlocked ? 'Bloqueado' : 'Livre'}</span></div>
              </div>
            )}
            {lastDriverId && <div className="bg-blue-600 text-white rounded-lg p-3 flex items-center justify-between shadow-lg shrink-0 animate-in slide-in-from-top"><div className="flex items-center gap-2"><Key size={24} className="text-blue-200"/><div><p className="text-[10px] font-bold uppercase opacity-80">Motorista Identificado</p><p className="font-mono text-xl font-bold leading-none">{lastDriverId}</p></div></div><CreditCard size={32} className="opacity-30"/></div>}
            <div className="bg-white p-3 rounded-xl border border-slate-200 flex gap-2 shrink-0"><select className="flex-1 border p-2 rounded text-sm bg-slate-50 outline-none" value={commandType} onChange={e=>setCommandType(e.target.value)} disabled={!testingDevice}><option value="positionSingle">Pedir Posição</option><option value="engineStop">Bloquear Motor</option><option value="engineResume">Desbloquear Motor</option><option value="deviceStatus">Status Geral</option><option value="rebootDevice">Reiniciar</option></select><button onClick={handleSendCommand} disabled={!testingDevice || sendingCmd} className="bg-slate-900 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-black disabled:opacity-50">{sendingCmd ? <RefreshCw size={16} className="animate-spin"/> : <><Send size={16}/> Enviar</>}</button></div>
            <div className="flex-1 bg-slate-900 p-4 rounded-xl shadow-sm border border-slate-700 flex flex-col overflow-hidden text-xs font-mono">
              <div className="flex items-center justify-between text-slate-400 mb-2 pb-2 border-b border-slate-700 font-bold uppercase"><div className="flex gap-2 items-center"><Terminal size={14}/> Logs Ao Vivo</div>{testingDevice && <div className="flex items-center gap-1 text-[10px]"><Radio size={10} className="text-green-400 animate-pulse"/> Monitorando</div>}</div>
              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1 pr-2">
                {logs.length === 0 && <p className="text-slate-600 italic">Aguardando transmissão...</p>}
                {logs.map(log => (
                  <div key={log.id} className="flex flex-col border-b border-slate-800 hover:bg-slate-800/50 p-1.5 rounded">
                    <div className="flex gap-2"><span className="text-blue-400 shrink-0">[{log.time}]</span><span className="text-yellow-400 font-bold shrink-0">{log.type}&gt;</span><span className="text-slate-300">{log.details.split('\n')[0]}</span></div>
                    {log.details.includes('RAW:') && <div className="text-[10px] text-slate-500 mt-1 pl-20 break-all">{log.details.split('\n')[1]}</div>}
                  </div>
                ))}
                <div ref={logsEndRef} />
              </div>
            </div>
          </div>
          <div className="w-full md:w-1/2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative h-full">
            {!latestPosition && <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50/80 z-[1000] text-slate-400"><MapPin size={48} className="mb-2 opacity-50"/><p className="font-bold">Sem Localização</p></div>}
            <MapContainer center={[-14.2350, -51.9253]} zoom={4} style={{ height: '100%', width: '100%' }} zoomControl={false}><TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />{latestPosition && <MapRecenter position={latestPosition}/>}{latestPosition && <Marker position={[latestPosition.latitude, latestPosition.longitude]} icon={pulsingIcon}><Popup><strong>{testingDevice?.name}</strong><br/>{new Date(latestPosition.serverTime).toLocaleString()}</Popup></Marker>}</MapContainer>
          </div>
        </div>
      ) : (
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center"><h3 className="font-bold text-slate-700 flex items-center gap-2"><FileText size={18}/> Logs: {histDate}</h3><span className="text-xs text-slate-500 bg-white px-2 py-1 rounded border">Total: {histLogs.length}</span></div>
          <div className="flex-1 overflow-y-auto p-0"><table className="w-full text-sm text-left font-mono"><thead className="bg-slate-100 text-slate-500 sticky top-0 shadow-sm"><tr><th className="px-4 py-3 w-32">Horário</th><th className="px-4 py-3 w-24">Tipo</th><th className="px-4 py-3">Dados</th></tr></thead><tbody className="divide-y divide-slate-100">{histLogs.map((log, idx) => {const formatted = formatLogDetails(log); const [summary, raw] = formatted.split('\n'); return (<tr key={idx} className="hover:bg-slate-50 group"><td className="px-4 py-2 align-top text-slate-600">{new Date(log.serverTime).toLocaleTimeString()}</td><td className="px-4 py-2 align-top font-bold text-blue-600">{log._source || 'GPS'}</td><td className="px-4 py-2"><div className="text-slate-800">{summary}</div>{raw && <div className="text-[10px] text-slate-400 mt-1 break-all bg-slate-50 p-1 rounded border border-slate-100">{raw.replace('↳ RAW: ', '')}</div>}</td></tr>);})}</tbody></table></div>
        </div>
      )}
    </div>
  );
}
