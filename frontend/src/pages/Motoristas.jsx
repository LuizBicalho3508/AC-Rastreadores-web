import React, { useState, useEffect } from 'react';
import { getDrivers, addDriver, updateDriver, deleteDriver, getStorage } from '../services/api'; // getStorage p/ Clientes
import { Users, Plus, Trash2, Edit, Save, Briefcase } from 'lucide-react';

export default function Motoristas() {
  const [drivers, setDrivers] = useState([]);
  const [clients, setClients] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [formData, setFormData] = useState({ name: '', uniqueId: '', clientId: '' });

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [d, c] = await Promise.all([ getDrivers(), getStorage('clients') ]);
      setDrivers(d); setClients(c);
    } catch(e) {}
  };

  const handleSave = async (e) => {
    e.preventDefault();
    // Monta atributos com o clientId
    const attributes = { clientId: formData.clientId };
    try {
      if(currentId) await updateDriver(currentId, { ...formData, attributes });
      else await addDriver({ ...formData, attributes });
      setIsModalOpen(false); loadData();
    } catch(e) { alert('Erro ao salvar'); }
  };

  const openModal = (drv = null) => {
    setCurrentId(drv ? drv.id : null);
    setFormData(drv ? { 
      name: drv.name, 
      uniqueId: drv.uniqueId, 
      clientId: drv.attributes?.clientId || '' 
    } : { name: '', uniqueId: '', clientId: '' });
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-800">Motoristas</h1>
        <button onClick={()=>openModal()} className="bg-blue-600 text-white px-4 py-2 rounded font-bold flex gap-2"><Plus size={18}/> Novo</button>
      </div>
      <div className="bg-white rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm text-left"><thead className="bg-slate-50 border-b"><tr><th className="p-4">Nome</th><th className="p-4">RFID/ID</th><th className="p-4">Cliente Vinculado</th><th className="p-4 text-right">Ações</th></tr></thead><tbody>
          {drivers.map(d => {
            const clientName = clients.find(c => String(c.id) === String(d.attributes?.clientId))?.name || '-';
            return (
              <tr key={d.id} className="border-b hover:bg-slate-50">
                <td className="p-4 font-bold">{d.name}</td>
                <td className="p-4 font-mono text-slate-500">{d.uniqueId}</td>
                <td className="p-4"><span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs flex w-fit items-center gap-1"><Briefcase size={12}/> {clientName}</span></td>
                <td className="p-4 text-right"><button onClick={()=>openModal(d)} className="text-blue-600 mr-2"><Edit size={16}/></button><button onClick={async ()=>{if(confirm('Excluir?')) {await deleteDriver(d.id); loadData()}}} className="text-red-500"><Trash2 size={16}/></button></td>
              </tr>
            );
          })}
        </tbody></table>
      </div>
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-xl w-full max-w-sm shadow-2xl">
            <h3 className="font-bold text-lg mb-4">{currentId ? 'Editar' : 'Novo'} Motorista</h3>
            <form onSubmit={handleSave} className="space-y-3">
              <input required placeholder="Nome" className="w-full border p-2 rounded" value={formData.name} onChange={e=>setFormData({...formData, name:e.target.value})} />
              <input required placeholder="RFID / ID Único" className="w-full border p-2 rounded" value={formData.uniqueId} onChange={e=>setFormData({...formData, uniqueId:e.target.value})} />
              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1">Vincular a Cliente (Opcional)</label>
                <select className="w-full border p-2 rounded bg-white" value={formData.clientId} onChange={e=>setFormData({...formData, clientId:e.target.value})}>
                  <option value="">-- Nenhum --</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="flex gap-2 mt-4"><button type="button" onClick={()=>setIsModalOpen(false)} className="flex-1 bg-slate-100 py-2 rounded">Cancelar</button><button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded font-bold">Salvar</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
