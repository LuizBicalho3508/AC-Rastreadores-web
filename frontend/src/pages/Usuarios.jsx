import React, { useState, useEffect } from 'react';
import { getUsers, addUser, updateUser, deleteUser, getDevices, getStorage, getProfiles, getUserDevices, linkDeviceToUser, unlinkDeviceFromUser } from '../services/api';
import { User, Plus, Trash2, Car, Edit, X, Filter, CheckSquare, Square, Shield, Search, Loader2 } from 'lucide-react';

export default function Usuarios() {
  const [users, setUsers] = useState([]);
  const [devices, setDevices] = useState([]);
  const [clients, setClients] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modais
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linking, setLinking] = useState(false);
  
  // Vínculos
  const [selectedUser, setSelectedUser] = useState(null);
  const [userDeviceIds, setUserDeviceIds] = useState([]); // IDs que o usuário JÁ tem
  const [clientFilter, setClientFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState(''); // Novo Campo de Busca

  const [formData, setFormData] = useState({ name: '', email: '', password: '', administrator: false, profileId: '' });

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [u, d, c, p] = await Promise.all([
        getUsers().catch(()=>[]), 
        getDevices().catch(()=>[]), 
        getStorage('clients').catch(()=>[]),
        getProfiles().catch(()=>[])
      ]);
      setUsers(u); setDevices(d); setClients(c); setProfiles(p);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  // --- CRUD USUÁRIO ---
  const handleSaveUser = async (e) => {
    e.preventDefault();
    const { profileId, ...coreData } = formData;
    const newAttributes = { profileId: profileId };
    try {
      if(selectedUser && !isLinkModalOpen) { 
        const payload = { ...coreData, id: selectedUser.id, attributes: { ...(selectedUser.attributes || {}), ...newAttributes } };
        if(!payload.password) delete payload.password;
        await updateUser(selectedUser.id, payload);
      } else {
        await addUser({ ...coreData, attributes: newAttributes });
      }
      setIsUserModalOpen(false); loadData();
    } catch (err) { alert('Erro ao salvar usuário.'); }
  };

  const handleOpenUserModal = (u) => {
    setSelectedUser(u);
    setFormData(u ? { name: u.name, email: u.email, password: '', administrator: u.administrator, profileId: u.attributes?.profileId || '' } : { name: '', email: '', password: '', administrator: false, profileId: '' });
    setIsUserModalOpen(true);
  };
  const handleDeleteUser = async (id) => { if(confirm('Excluir?')) { await deleteUser(id); loadData(); } };

  // --- VÍNCULOS COM TRACCAR ---
  const handleOpenLinkModal = async (user) => {
    setSelectedUser(user);
    setLinking(true);
    setSearchTerm(''); // Reseta busca
    try {
      // Pede ao Traccar quais veículos esse usuário tem
      const myDevices = await getUserDevices(user.id);
      setUserDeviceIds(myDevices.map(d => d.id));
      setIsLinkModalOpen(true);
    } catch (e) { alert('Erro ao carregar veículos do usuário.'); }
    finally { setLinking(false); }
  };

  const handleToggle = async (deviceId) => {
    const isLinked = userDeviceIds.includes(deviceId);
    
    // Atualização otimista (UI primeiro)
    if(isLinked) setUserDeviceIds(prev => prev.filter(id => id !== deviceId));
    else setUserDeviceIds(prev => [...prev, deviceId]);

    try {
      if (isLinked) await unlinkDeviceFromUser(selectedUser.id, deviceId);
      else await linkDeviceToUser(selectedUser.id, deviceId);
    } catch (e) {
      alert('Erro ao sincronizar com Traccar.');
      // Reverte se falhar
      if(isLinked) setUserDeviceIds(prev => [...prev, deviceId]);
      else setUserDeviceIds(prev => prev.filter(id => id !== deviceId));
    }
  };

  // Filtro Duplo (Cliente + Texto)
  const filteredDevices = devices.filter(d => {
    const matchClient = !clientFilter || String(d.attributes?.clientId) === String(clientFilter);
    const matchText = !searchTerm || d.name.toLowerCase().includes(searchTerm.toLowerCase()) || d.uniqueId.includes(searchTerm);
    return matchClient && matchText;
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-800">Usuários</h1>
        <button onClick={() => handleOpenUserModal(null)} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold flex gap-2"><Plus size={18}/> Novo Usuário</button>
      </div>

      <div className="bg-white rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm text-left"><thead className="bg-slate-50 border-b"><tr><th className="px-6 py-4">Nome</th><th className="px-6 py-4">Email</th><th className="px-6 py-4">Perfil</th><th className="px-6 py-4 text-right">Ações</th></tr></thead><tbody>
          {users.map(u => {
            const profName = profiles.find(p => String(p.id) === String(u.attributes?.profileId))?.name || (u.administrator ? 'Admin' : 'Padrão');
            return (
              <tr key={u.id} className="border-b hover:bg-slate-50">
                <td className="px-6 py-4 font-bold">{u.name}</td><td className="px-6 py-4">{u.email}</td><td className="px-6 py-4"><span className="bg-slate-100 px-2 py-1 rounded text-xs font-bold">{profName}</span></td>
                <td className="px-6 py-4 text-right flex justify-end gap-2">
                  <button onClick={() => handleOpenLinkModal(u)} className="text-blue-600 bg-blue-50 p-2 rounded text-xs font-bold border border-blue-200 flex gap-1"><Car size={14}/> Frota</button>
                  <button onClick={() => handleOpenUserModal(u)} className="p-2 text-slate-500"><Edit size={16}/></button><button onClick={() => handleDeleteUser(u.id)} className="p-2 text-red-400"><Trash2 size={16}/></button>
                </td>
              </tr>
            )})}
        </tbody></table>
      </div>

      {/* MODAL USUÁRIO */}
      {isUserModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm p-4">
          <div className="bg-white p-6 rounded-xl w-full max-w-sm shadow-2xl">
            <h3 className="font-bold text-lg mb-4">{selectedUser ? 'Editar' : 'Novo'} Usuário</h3>
            <form onSubmit={handleSaveUser} className="space-y-3">
              <input required placeholder="Nome" className="w-full border p-2 rounded" value={formData.name} onChange={e=>setFormData({...formData, name:e.target.value})} />
              <input required type="email" placeholder="Email" className="w-full border p-2 rounded" value={formData.email} onChange={e=>setFormData({...formData, email:e.target.value})} />
              <input type="password" placeholder="Senha" className="w-full border p-2 rounded" value={formData.password} onChange={e=>setFormData({...formData, password:e.target.value})} />
              <select className="w-full border p-2 rounded" value={formData.profileId} onChange={e=>setFormData({...formData, profileId:e.target.value})} disabled={formData.administrator}>
                <option value="">-- Perfil de Acesso --</option>{profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <div className="flex gap-2 items-center text-sm"><input type="checkbox" checked={formData.administrator} onChange={e=>setFormData({...formData, administrator:e.target.checked})}/> Admin Total</div>
              <div className="flex gap-2 mt-4"><button type="button" onClick={()=>setIsUserModalOpen(false)} className="flex-1 bg-slate-100 py-2 rounded">Cancelar</button><button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded font-bold">Salvar</button></div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL VÍNCULO (Com Busca) */}
      {isLinkModalOpen && selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm p-4">
          <div className="bg-white p-6 rounded-xl w-full max-w-2xl h-[80vh] flex flex-col shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b pb-2"><h3 className="font-bold text-lg">Liberar Veículos para: {selectedUser.name}</h3><button onClick={()=>setIsLinkModalOpen(false)}><X/></button></div>
            
            {/* Filtros */}
            <div className="flex gap-2 mb-4">
               <div className="flex-1 relative">
                 <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400"/>
                 <input className="w-full pl-8 p-2 border rounded bg-slate-50 text-sm outline-none focus:ring-1" placeholder="Buscar placa, modelo..." value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} />
               </div>
               <div className="w-1/3 flex items-center gap-2 border rounded p-2 bg-slate-50">
                 <Filter size={16} className="text-slate-400"/>
                 <select className="bg-transparent w-full text-sm outline-none" value={clientFilter} onChange={e=>setClientFilter(e.target.value)}>
                   <option value="">Todos Clientes</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                 </select>
               </div>
            </div>

            {/* Lista */}
            <div className="flex-1 overflow-y-auto border rounded">
              <table className="w-full text-sm">
                <thead className="bg-slate-100 sticky top-0"><tr><th className="p-3 text-left">Veículo</th><th className="p-3 text-right">Acesso</th></tr></thead>
                <tbody className="divide-y">
                  {filteredDevices.map(d => {
                    const isLinked = userDeviceIds.includes(d.id);
                    return (
                      <tr key={d.id} onClick={() => handleToggle(d.id)} className={`cursor-pointer hover:bg-slate-50 transition-colors ${isLinked ? 'bg-green-50/50' : ''}`}>
                        <td className="p-3 font-medium">{d.name} <span className="text-slate-400 text-xs ml-2">{d.model}</span></td>
                        <td className="p-3 text-right">
                          <button className={`text-xs px-3 py-1 rounded-full font-bold flex items-center gap-1 ml-auto ${isLinked ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-400'}`}>
                            {isLinked ? <CheckSquare size={14}/> : <Square size={14}/>} {isLinked ? 'Liberado' : 'Bloqueado'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredDevices.length === 0 && <tr><td colSpan="2" className="p-8 text-center text-slate-400">Nenhum veículo encontrado.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
