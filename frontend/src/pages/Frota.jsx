import React, { useEffect, useState, useMemo } from 'react';
import { getDevices, addDevice, updateDevice, deleteDevice, getStorage, uploadFile, getCustomIcons, addCustomIcon, deleteCustomIcon } from '../services/api';
import { FileEdit, Trash2, Plus, X, Truck, Car, Bike, Navigation, CircleDot, Image as ImageIcon, Upload, Search, Filter, ChevronLeft, ChevronRight, CheckCircle, AlertCircle, Box } from 'lucide-react';

export default function Frota() {
  // Dados
  const [vehicles, setVehicles] = useState([]);
  const [clients, setClients] = useState([]);
  const [customIcons, setCustomIcons] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Interface e Filtros
  const [filterStatus, setFilterStatus] = useState('ALL'); // ALL, ASSIGNED, STOCK
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modais
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isIconManagerOpen, setIsIconManagerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Forms
  const [formData, setFormData] = useState({
    name: '', uniqueId: '', model: '', category: 'car', clientId: '', phone: '', avgConsumption: '', customIconUrl: ''
  });
  const [newIconName, setNewIconName] = useState('');
  const [uploadingIcon, setUploadingIcon] = useState(false);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [devs, clis, icons] = await Promise.all([
        getDevices().catch(()=>[]), 
        getStorage('clients').catch(()=>[]), 
        getCustomIcons().catch(()=>[])
      ]);
      setVehicles(devs);
      setClients(clis || []);
      setCustomIcons(icons || []);
    } catch (error) { console.error(error); } 
    finally { setLoading(false); }
  };

  // --- CÁLCULOS E FILTROS (KPIs) ---
  const stats = useMemo(() => {
    let assigned = 0;
    let stock = 0;
    vehicles.forEach(v => {
      if (v.attributes?.clientId) assigned++; else stock++;
    });
    return { total: vehicles.length, assigned, stock };
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    return vehicles.filter(v => {
      // Filtro de Texto
      const matchesSearch = 
        v.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        v.uniqueId.includes(searchTerm) ||
        (v.model && v.model.toLowerCase().includes(searchTerm.toLowerCase()));
      
      // Filtro de Status (KPI)
      if (filterStatus === 'ALL') return matchesSearch;
      if (filterStatus === 'ASSIGNED') return matchesSearch && v.attributes?.clientId;
      if (filterStatus === 'STOCK') return matchesSearch && !v.attributes?.clientId; // Sem cliente = Estoque
      
      return matchesSearch;
    });
  }, [vehicles, searchTerm, filterStatus]);

  // Paginação
  const totalPages = Math.ceil(filteredVehicles.length / itemsPerPage);
  const currentVehicles = filteredVehicles.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // --- CRUD VEÍCULOS ---
  const handleOpenModal = (vehicle = null) => {
    if (vehicle) {
      setEditingId(vehicle.id);
      let currentCategory = vehicle.category || 'car';
      if (vehicle.attributes?.customIconUrl) {
        const foundIcon = customIcons.find(i => i.url === vehicle.attributes.customIconUrl);
        if (foundIcon) currentCategory = `custom-${foundIcon.id}`;
      }
      setFormData({
        name: vehicle.name, uniqueId: vehicle.uniqueId, model: vehicle.model || '',
        category: currentCategory, clientId: vehicle.attributes?.clientId || '',
        phone: vehicle.phone || '', avgConsumption: vehicle.attributes?.avgConsumption || '',
        customIconUrl: vehicle.attributes?.customIconUrl || ''
      });
    } else {
      setEditingId(null);
      setFormData({ name: '', uniqueId: '', model: '', category: 'car', clientId: '', phone: '', avgConsumption: '', customIconUrl: '' });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.uniqueId) return alert("Dados obrigatórios.");
    
    let apiCategory = formData.category;
    let urlToSave = '';

    if (formData.category.startsWith('custom-')) {
      const iconId = parseInt(formData.category.split('-')[1]);
      const iconObj = customIcons.find(i => i.id === iconId);
      if (iconObj) { urlToSave = iconObj.url; apiCategory = 'default'; } 
      else { apiCategory = 'car'; }
    } else { urlToSave = null; }

    const newAttributes = { clientId: formData.clientId, avgConsumption: formData.avgConsumption, customIconUrl: urlToSave };

    try {
      if (editingId) {
        const original = vehicles.find(v => v.id === editingId);
        const mergedAttributes = { ...(original?.attributes || {}), ...newAttributes };
        if (!urlToSave) delete mergedAttributes.customIconUrl;
        await updateDevice(editingId, {
          id: editingId, name: formData.name, uniqueId: formData.uniqueId, model: formData.model,
          phone: formData.phone, category: apiCategory, attributes: mergedAttributes
        });
      } else {
        await addDevice({
          name: formData.name, uniqueId: formData.uniqueId, model: formData.model,
          phone: formData.phone, category: apiCategory, attributes: newAttributes
        });
      }
      setIsModalOpen(false); loadData();
    } catch (error) { alert('Erro ao salvar. Verifique IMEI duplicado.'); }
  };

  const handleDelete = async (id) => {
    if (confirm('Excluir veículo?')) {
      try { await deleteDevice(id); loadData(); } catch (e) { alert('Erro.'); }
    }
  };

  // --- ÍCONES ---
  const handleIconUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !newIconName) return alert("Arquivo e nome obrigatórios.");
    setUploadingIcon(true);
    const fd = new FormData(); fd.append('file', file);
    try {
      const res = await uploadFile(fd);
      await addCustomIcon({ name: newIconName, url: res.url });
      alert('Sucesso!'); setNewIconName(''); setCustomIcons(await getCustomIcons());
    } catch (e) { alert('Erro.'); } finally { setUploadingIcon(false); }
  };

  const handleDeleteIcon = async (id) => {
    if(confirm('Excluir ícone?')) { await deleteCustomIcon(id); setCustomIcons(await getCustomIcons()); }
  };

  // --- RENDERIZADORES ---
  const getClientName = (id) => { const c = clients.find(cl => cl.id === parseInt(id)); return c ? c.name : <span className="text-slate-400 italic">Estoque (Sem Cliente)</span>; };
  
  const renderIcon = (v) => {
    if (v.attributes?.customIconUrl) return <img src={v.attributes.customIconUrl} className="w-6 h-6 object-contain" alt="icon" />;
    const MapIcons = { truck: Truck, motorcycle: Bike, arrow: Navigation, pulsing: CircleDot, car: Car };
    const IconComp = MapIcons[v.category] || Car;
    return <IconComp size={18}/>;
  };

  const formatDate = (iso) => {
    if(!iso) return '-';
    const d = new Date(iso);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
  };

  return (
    <div className="space-y-6">
      
      {/* KPIs / DASHBOARD */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div onClick={()=>setFilterStatus('ALL')} className={`p-4 rounded-xl border cursor-pointer transition-all ${filterStatus==='ALL' ? 'bg-blue-50 border-blue-300 ring-2 ring-blue-100' : 'bg-white border-slate-200 hover:border-blue-200'}`}>
          <div className="flex justify-between items-center">
            <div><p className="text-xs font-bold text-slate-500 uppercase">Total Frota</p><p className="text-2xl font-bold text-slate-800">{stats.total}</p></div>
            <Truck size={24} className="text-blue-500 opacity-50"/>
          </div>
        </div>
        <div onClick={()=>setFilterStatus('ASSIGNED')} className={`p-4 rounded-xl border cursor-pointer transition-all ${filterStatus==='ASSIGNED' ? 'bg-green-50 border-green-300 ring-2 ring-green-100' : 'bg-white border-slate-200 hover:border-green-200'}`}>
          <div className="flex justify-between items-center">
            <div><p className="text-xs font-bold text-slate-500 uppercase">Alocados (Clientes)</p><p className="text-2xl font-bold text-green-600">{stats.assigned}</p></div>
            <CheckCircle size={24} className="text-green-500 opacity-50"/>
          </div>
        </div>
        <div onClick={()=>setFilterStatus('STOCK')} className={`p-4 rounded-xl border cursor-pointer transition-all ${filterStatus==='STOCK' ? 'bg-orange-50 border-orange-300 ring-2 ring-orange-100' : 'bg-white border-slate-200 hover:border-orange-200'}`}>
          <div className="flex justify-between items-center">
            <div><p className="text-xs font-bold text-slate-500 uppercase">Em Estoque</p><p className="text-2xl font-bold text-orange-600">{stats.stock}</p></div>
            <Box size={24} className="text-orange-500 opacity-50"/>
          </div>
        </div>
      </div>

      {/* BARRA DE AÇÕES */}
      <div className="flex flex-col md:flex-row justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-slate-200 gap-4">
        <div className="relative w-full md:w-96">
          <Filter className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"/>
          <input className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500" 
            placeholder="Buscar por placa, nome ou IMEI..." value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <button onClick={() => setIsIconManagerOpen(true)} className="bg-slate-800 text-white px-4 py-2 rounded-lg font-bold flex gap-2 items-center text-xs hover:bg-slate-900">
            <ImageIcon size={14}/> Ícones
          </button>
          <button onClick={() => handleOpenModal()} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold flex gap-2 items-center text-xs shadow hover:bg-blue-700">
            <Plus size={14} /> Novo Veículo
          </button>
        </div>
      </div>

      {/* TABELA DE VEÍCULOS */}
      <div className="bg-white rounded-xl shadow border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b text-slate-500 uppercase text-xs">
            <tr>
              <th className="px-6 py-4">Veículo</th>
              <th className="px-6 py-4">Cliente / Vínculo</th>
              <th className="px-6 py-4">IMEI</th>
              <th className="px-6 py-4 text-center">Status & Conexão</th>
              <th className="px-6 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {currentVehicles.map(v => (
              <tr key={v.id} className="hover:bg-slate-50">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-100 rounded-lg text-slate-600">{renderIcon(v)}</div>
                    <div>
                      <div className="font-bold text-slate-700">{v.name}</div>
                      <div className="text-xs text-slate-400">{v.model || '-'}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 font-medium text-slate-600">
                  {getClientName(v.attributes?.clientId)}
                </td>
                <td className="px-6 py-4 font-mono text-xs text-slate-500">{v.uniqueId}</td>
                
                {/* COLUNA STATUS + DATA */}
                <td className="px-6 py-4 text-center">
                   <div className="flex flex-col items-center">
                     <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase mb-1 ${v.status === 'online' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                       {v.status || 'OFFLINE'}
                     </span>
                     <span className="text-[10px] text-slate-400 font-mono">
                       {formatDate(v.lastUpdate)}
                     </span>
                   </div>
                </td>

                <td className="px-6 py-4 text-right flex justify-end gap-2">
                  <button onClick={() => handleOpenModal(v)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"><FileEdit size={18}/></button>
                  <button onClick={() => handleDelete(v.id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded"><Trash2 size={18}/></button>
                </td>
              </tr>
            ))}
            {currentVehicles.length === 0 && <tr><td colSpan="5" className="p-8 text-center text-slate-400 flex flex-col items-center gap-2"><AlertCircle/> Nenhum veículo encontrado.</td></tr>}
          </tbody>
        </table>

        {/* PAGINAÇÃO */}
        <div className="p-4 flex justify-between items-center border-t border-slate-100">
          <button disabled={currentPage===1} onClick={()=>setCurrentPage(p=>p-1)} className="p-2 disabled:opacity-30 hover:bg-slate-100 rounded"><ChevronLeft size={18}/></button>
          <span className="text-sm font-bold text-slate-600">Página {currentPage} de {totalPages || 1}</span>
          <button disabled={currentPage===totalPages} onClick={()=>setCurrentPage(p=>p+1)} className="p-2 disabled:opacity-30 hover:bg-slate-100 rounded"><ChevronRight size={18}/></button>
        </div>
      </div>

      {/* MODAL ÍCONES (Mantido igual) */}
      {isIconManagerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white p-6 rounded-xl w-full max-w-lg shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b pb-2"><h3 className="font-bold text-lg">Ícones Personalizados</h3><button onClick={()=>setIsIconManagerOpen(false)}><X/></button></div>
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 mb-4"><label className="block text-xs font-bold text-slate-500 uppercase mb-1">Novo Ícone</label><div className="flex gap-2"><input className="border p-2 rounded text-sm flex-1" placeholder="Nome" value={newIconName} onChange={e=>setNewIconName(e.target.value)} /><label className="bg-slate-800 text-white px-3 py-2 rounded cursor-pointer text-xs font-bold flex items-center gap-1 hover:bg-black">{uploadingIcon?'...':<><Upload size={14}/> Arquivo</>}<input type="file" onChange={handleIconUpload} className="hidden" accept="image/*" /></label></div></div>
            <div className="max-h-60 overflow-y-auto border rounded-lg"><table className="w-full text-sm"><thead className="bg-slate-100 sticky top-0"><tr><th className="p-2 text-left">Ícone</th><th className="p-2 text-left">Nome</th><th className="p-2 text-right">Ação</th></tr></thead><tbody className="divide-y">{customIcons.map(icon=>(<tr key={icon.id}><td className="p-2"><img src={icon.url} className="w-8 h-8 object-contain bg-slate-100 rounded p-1"/></td><td className="p-2 font-medium">{icon.name}</td><td className="p-2 text-right"><button onClick={()=>handleDeleteIcon(icon.id)} className="text-red-500 hover:bg-red-50 p-1 rounded"><Trash2 size={16}/></button></td></tr>))}</tbody></table></div>
          </div>
        </div>
      )}

      {/* MODAL VEÍCULO (Mantido igual, simplificado aqui) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white p-6 rounded-xl w-full max-w-2xl border border-slate-100">
            <h3 className="font-bold text-xl mb-6 border-b pb-2">{editingId ? 'Editar' : 'Novo'} Veículo</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Nome</label><input required className="w-full border p-2.5 rounded-lg" value={formData.name} onChange={e=>setFormData({...formData, name:e.target.value})} /></div>
                <div><label className="text-xs font-bold text-slate-500 uppercase mb-1 block">IMEI</label><input required className="w-full border p-2.5 rounded-lg font-mono" value={formData.uniqueId} onChange={e=>setFormData({...formData, uniqueId:e.target.value})} /></div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div><label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Ícone</label><select className="w-full border p-2.5 rounded-lg bg-white" value={formData.category} onChange={e=>setFormData({...formData, category: e.target.value})}><optgroup label="Padrão"><option value="car">Carro</option><option value="truck">Caminhão</option><option value="motorcycle">Moto</option><option value="pickup">Picape</option><option value="bus">Ônibus</option><option value="arrow">Seta</option><option value="pulsing">Ponto Pulsante</option></optgroup>{customIcons.length>0&&(<optgroup label="Personalizados">{customIcons.map(icon=><option key={icon.id} value={`custom-${icon.id}`}>{icon.name}</option>)}</optgroup>)}</select></div>
                <div><label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Cliente</label><select className="w-full border p-2.5 rounded-lg bg-white" value={formData.clientId} onChange={e=>setFormData({...formData, clientId:e.target.value})}><option value="">-- Próprio --</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                <div><label className="text-xs font-bold text-green-700 block mb-1">Consumo</label><input type="number" className="w-full border border-green-200 bg-green-50 p-2.5 rounded-lg" value={formData.avgConsumption} onChange={e=>setFormData({...formData, avgConsumption:e.target.value})} /></div>
              </div>
              <div><label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Modelo</label><input className="w-full border p-2.5 rounded-lg" value={formData.model} onChange={e=>setFormData({...formData, model:e.target.value})} /></div>
              <div className="flex gap-3 mt-6 pt-2"><button type="button" onClick={()=>setIsModalOpen(false)} className="flex-1 bg-slate-100 py-3 rounded-lg">Cancelar</button><button type="submit" className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold">Salvar</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
