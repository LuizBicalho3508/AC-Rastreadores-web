import React, { useState, useEffect } from 'react';
import { getProfiles, addProfile, updateProfile, deleteProfile } from '../services/api';
import { Shield, Plus, Trash2, Edit, Save, X, CheckSquare, Square, LayoutGrid, Lock } from 'lucide-react';

// --- MAPA DE PERMISSÕES GRANULAR ---
const PERMISSION_GROUPS = [
  {
    title: "Monitoramento",
    items: [
      { id: 'dashboard', label: 'Dashboard / Visão Geral' },
      { id: 'mapa', label: 'Mapa em Tempo Real' },
      { id: 'alertas', label: 'Painel de Alertas' }
    ]
  },
  {
    title: "Relatórios & Análise",
    items: [
      { id: 'rel_central', label: 'Central de Relatórios' },
      { id: 'ranking', label: 'Ranking de Motoristas' },
      { id: 'replay', label: 'Replay de Trajeto' }
    ]
  },
  {
    title: "Operação Logística",
    items: [
      { id: 'jornada', label: 'Controle de Jornada' },
      { id: 'roteirizador', label: 'Planejador de Rotas' },
      { id: 'rotas_gestao', label: 'Gestão de Rotas (Status)' },
      { id: 'manutencao', label: 'Manutenções' }
    ]
  },
  {
    title: "Gestão Financeira",
    items: [
      { id: 'financeiro', label: 'Financeiro Geral' },
      { id: 'clientes', label: 'Gestão de Clientes (Asaas)' }
    ]
  },
  {
    title: "Cadastros",
    items: [
      { id: 'frota', label: 'Cadastro de Veículos' },
      { id: 'motoristas', label: 'Cadastro de Motoristas' },
      { id: 'pneus', label: 'Gestão de Pneus' }
    ]
  },
  {
    title: "Administração",
    items: [
      { id: 'usuarios', label: 'Gestão de Usuários' },
      { id: 'perfis', label: 'Gestão de Perfis de Acesso' },
      { id: 'config', label: 'Configurações do Sistema' },
      { id: 'testador', label: 'Laboratório de Testes' }
    ]
  }
];

export default function Perfis() {
  const [profiles, setProfiles] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  const [formData, setFormData] = useState({ name: '', permissions: [] });

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try { setProfiles(await getProfiles()); } catch (e) { alert('Erro ao carregar perfis'); }
  };

  const handleOpenModal = (profile = null) => {
    if (profile) {
      setEditingId(profile.id);
      setFormData({ name: profile.name, permissions: profile.permissions || [] });
    } else {
      setEditingId(null);
      setFormData({ name: '', permissions: [] });
    }
    setIsModalOpen(true);
  };

  const togglePermission = (id) => {
    setFormData(prev => {
      const exists = prev.permissions.includes(id);
      return {
        ...prev,
        permissions: exists 
          ? prev.permissions.filter(p => p !== id) 
          : [...prev.permissions, id]
      };
    });
  };

  const toggleGroup = (groupItems) => {
    const allIds = groupItems.map(i => i.id);
    const allSelected = allIds.every(id => formData.permissions.includes(id));
    
    if (allSelected) {
      // Remove todos do grupo
      setFormData(prev => ({ ...prev, permissions: prev.permissions.filter(p => !allIds.includes(p)) }));
    } else {
      // Adiciona todos do grupo (sem duplicar)
      setFormData(prev => ({ ...prev, permissions: [...new Set([...prev.permissions, ...allIds])] }));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingId) await updateProfile(editingId, formData);
      else await addProfile(formData);
      setIsModalOpen(false); loadData();
    } catch (e) { alert('Erro ao salvar perfil.'); }
  };

  const handleDelete = async (id) => {
    if (confirm('Tem certeza? Usuários vinculados perderão acesso.')) {
      await deleteProfile(id); loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Perfis de Acesso</h1>
          <p className="text-slate-500 text-sm">Defina o que cada tipo de usuário pode ver e editar.</p>
        </div>
        <button onClick={() => handleOpenModal()} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold flex gap-2 shadow hover:bg-blue-700">
          <Plus size={18}/> Novo Perfil
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {profiles.map(p => (
          <div key={p.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow relative group">
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-3">
                <div className="bg-blue-100 p-2 rounded-lg text-blue-600"><Shield size={24}/></div>
                <h3 className="font-bold text-lg text-slate-800">{p.name}</h3>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleOpenModal(p)} className="p-2 hover:bg-slate-100 rounded text-blue-600"><Edit size={16}/></button>
                <button onClick={() => handleDelete(p.id)} className="p-2 hover:bg-slate-100 rounded text-red-500"><Trash2 size={16}/></button>
              </div>
            </div>
            <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded border border-slate-100 h-24 overflow-y-auto">
              <strong>Permissões:</strong> {p.permissions.length > 0 ? p.permissions.join(', ') : 'Nenhuma'}
            </div>
          </div>
        ))}
      </div>

      {/* MODAL DE EDIÇÃO */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[9999] backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-6 border-b border-slate-200 flex justify-between items-center bg-slate-50 rounded-t-xl">
              <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2"><Lock size={20} className="text-blue-600"/> {editingId ? 'Editar Perfil' : 'Criar Novo Perfil'}</h3>
              <button onClick={()=>setIsModalOpen(false)}><X className="text-slate-400 hover:text-red-500"/></button>
            </div>

            {/* Body (Scrollable) */}
            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
              <div className="mb-6">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nome do Perfil</label>
                <input autoFocus required placeholder="Ex: Cliente Básico, Gerente de Frota..." className="w-full border p-3 rounded-lg text-lg focus:ring-2 focus:ring-blue-500 outline-none" value={formData.name} onChange={e=>setFormData({...formData, name:e.target.value})} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {PERMISSION_GROUPS.map((group, idx) => {
                  const allSelected = group.items.every(i => formData.permissions.includes(i.id));
                  return (
                    <div key={idx} className="border border-slate-200 rounded-lg overflow-hidden">
                      <div 
                        className="bg-slate-100 p-3 flex justify-between items-center cursor-pointer hover:bg-slate-200 transition-colors"
                        onClick={() => toggleGroup(group.items)}
                      >
                        <span className="font-bold text-sm text-slate-700">{group.title}</span>
                        <span className="text-[10px] uppercase font-bold text-blue-600">{allSelected ? 'Desmarcar Todos' : 'Marcar Todos'}</span>
                      </div>
                      <div className="p-2 space-y-1">
                        {group.items.map(item => {
                          const isChecked = formData.permissions.includes(item.id);
                          return (
                            <div key={item.id} onClick={() => togglePermission(item.id)} className={`flex items-center gap-3 p-2 rounded cursor-pointer transition-colors ${isChecked ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
                              {isChecked ? <CheckSquare size={18} className="text-blue-600 shrink-0"/> : <Square size={18} className="text-slate-300 shrink-0"/>}
                              <span className={`text-sm ${isChecked ? 'text-slate-800 font-medium' : 'text-slate-500'}`}>{item.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 rounded-b-xl flex gap-3 justify-end">
              <button onClick={()=>setIsModalOpen(false)} className="px-6 py-2 rounded-lg bg-white border border-slate-300 text-slate-600 font-bold hover:bg-slate-100">Cancelar</button>
              <button onClick={handleSave} className="px-6 py-2 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-lg flex items-center gap-2"><Save size={18}/> Salvar Perfil</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
