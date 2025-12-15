import React, { useState, useEffect } from 'react';
import { getDevices, getRoute, getEvents, getTrips, getStops, getSummary } from '../services/api';
import { startOfDay, endOfDay, formatISO } from 'date-fns';
import { Download, FileText, Search, Table } from 'lucide-react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export default function Relatorios() {
  const [devices, setDevices] = useState([]);
  const [reportType, setReportType] = useState('route'); // route, events, trips, stops, summary
  const [selectedDevice, setSelectedDevice] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { getDevices().then(setDevices); }, []);

  const handleSearch = async () => {
    if (!selectedDevice) return alert('Selecione um veículo');
    setLoading(true);
    const from = formatISO(startOfDay(new Date(date)));
    const to = formatISO(endOfDay(new Date(date)));
    
    try {
      let result = [];
      if (reportType === 'route') result = await getRoute(selectedDevice, from, to);
      if (reportType === 'events') result = await getEvents(from, to); // Eventos buscam todos ou filtro no front
      if (reportType === 'trips') result = await getTrips(selectedDevice, from, to);
      if (reportType === 'stops') result = await getStops(selectedDevice, from, to);
      if (reportType === 'summary') result = await getSummary(selectedDevice, from, to);
      
      // Se for eventos, filtra pelo device se necessário (API retorna todos as vezes)
      if (reportType === 'events') result = result.filter(e => e.deviceId === parseInt(selectedDevice));
      
      setData(result);
    } catch (e) {
      console.error(e);
      alert('Erro ao buscar dados. Verifique se há histórico.');
    } finally {
      setLoading(false);
    }
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Relatorio");
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const dataBlob = new Blob([excelBuffer], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'});
    saveAs(dataBlob, `relatorio_${reportType}.xlsx`);
  };

  // Renderização Dinâmica da Tabela
  const renderTable = () => {
    if (data.length === 0) return <div className="p-8 text-center text-slate-400">Nenhum dado encontrado para o período.</div>;

    let columns = [];
    if (reportType === 'route') columns = [{k:'serverTime', l:'Hora'}, {k:'latitude', l:'Lat'}, {k:'longitude', l:'Lon'}, {k:'speed', l:'Vel (Kn)'}, {k:'address', l:'Endereço'}];
    if (reportType === 'events') columns = [{k:'serverTime', l:'Hora'}, {k:'type', l:'Tipo'}, {k:'geofenceId', l:'Cerca'}, {k:'attributes', l:'Dados'}];
    if (reportType === 'trips') columns = [{k:'startTime', l:'Início'}, {k:'endTime', l:'Fim'}, {k:'distance', l:'Distância (m)'}, {k:'averageSpeed', l:'Vel. Média'}, {k:'startAddress', l:'Origem'}, {k:'endAddress', l:'Destino'}];
    if (reportType === 'stops') columns = [{k:'startTime', l:'Chegada'}, {k:'endTime', l:'Saída'}, {k:'duration', l:'Duração (ms)'}, {k:'address', l:'Local'}];
    if (reportType === 'summary') columns = [{k:'deviceId', l:'ID'}, {k:'distance', l:'Distância Total'}, {k:'averageSpeed', l:'Vel Média'}, {k:'maxSpeed', l:'Vel Máxima'}, {k:'engineHours', l:'Horas Motor'}];

    return (
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50 border-b">
          <tr>{columns.map((c, i) => <th key={i} className="px-6 py-3 font-bold text-slate-600">{c.l}</th>)}</tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr key={idx} className="border-b hover:bg-slate-50">
              {columns.map((c, i) => (
                <td key={i} className="px-6 py-3">
                  {c.k.includes('Time') ? new Date(row[c.k]).toLocaleString() : 
                   typeof row[c.k] === 'object' ? JSON.stringify(row[c.k]) : row[c.k]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Central de Relatórios</h1>
      
      <div className="bg-white p-4 rounded-xl shadow border flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-bold mb-1 text-slate-500">Tipo de Relatório</label>
          <select className="border p-2 rounded w-40" value={reportType} onChange={e => setReportType(e.target.value)}>
            <option value="route">Trajeto Completo</option>
            <option value="trips">Viagens</option>
            <option value="stops">Paradas</option>
            <option value="events">Eventos</option>
            <option value="summary">Resumo Diário</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1 text-slate-500">Veículo</label>
          <select className="border p-2 rounded w-48" value={selectedDevice} onChange={e => setSelectedDevice(e.target.value)}>
            <option value="">Selecione...</option>
            {devices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold mb-1 text-slate-500">Data</label>
          <input type="date" className="border p-2 rounded" value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <button onClick={handleSearch} className="bg-blue-600 text-white px-4 py-2 rounded flex gap-2 font-bold">
          <Search size={18}/> Gerar
        </button>
        {data.length > 0 && (
          <button onClick={exportExcel} className="bg-green-600 text-white px-4 py-2 rounded flex gap-2 font-bold ml-auto">
            <Download size={18}/> Excel
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl shadow border overflow-x-auto">
        {loading ? <div className="p-10 text-center">Carregando dados...</div> : renderTable()}
      </div>
    </div>
  );
}
