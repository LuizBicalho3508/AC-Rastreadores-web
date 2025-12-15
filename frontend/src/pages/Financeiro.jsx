import React, { useState, useEffect } from 'react';
import { getStorage, saveStorage } from '../services/api';
import { FileText, AlertCircle, DollarSign, Check, Calendar, Plus, Trash2, Save, X } from 'lucide-react';

export default function Financeiro() {
  const [tab, setTab] = useState('contracts');
  const [contracts, setContracts] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    vehicle: '',
    type: 'Seguro',
    expiry: '',
    value: '',
    status: 'ok'
  });

  // Carregar dados reais do servidor
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const data = await getStorage('finance_contracts');
      if (data && Array.isArray(data)) {
        setContracts(data);
      }
    } catch (e) {
      console.error("Erro ao carregar financeiro", e);
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Excluir este contrato?')) {
      const newList = contracts.filter(c => c.id !== id);
      setContracts(newList);
      await saveStorage('finance_contracts', newList);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newItem = { 
      id: Date.now(), 
      ...formData, 
      value: parseFloat(formData.value) 
    };
    
    const newList = [...contracts, newItem];
    setContracts(newList);
    await saveStorage('finance_contracts', newList);
    setIsModalOpen(false);
    setFormData({ vehicle: '', type: 'Seguro', expiry: '', value: '', status: 'ok' });
  };

  // Cálculos Reais
  const totalMensal = contracts.reduce((acc, curr) => acc + (curr.value || 0), 0);
  const totalVencendo = contracts.filter(c => c.status === 'warning').reduce((acc, curr) => acc + (curr.value || 0), 0);

  const getStatusBadge = (status) => {
    const map = {
      ok: { label: 'Vigente', class: 'bg-green-100 text-green-700' },
      warning: { label: 'Vence em Breve', class: 'bg-yellow-100 text-yellow-700' },
      overdue: { label: 'Vencido', class: 'bg-red-100 text-red-700' }
    };
    const s = map[status] || map.ok;
    return <span className={`px-2 py-1 rounded text-xs font-bold ${s.class}`}>{s.label}</span>;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Financeiro & Contratos</h1>
          <p className="text-slate-500">Gestão de custos reais da frota.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-slate-900"
        >
          <Plus size={16}/> Novo Contrato
        </button>
      </div>

      {/* Cards de Resumo Reais */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center justify-between">
           <div>
             <p className="text-xs font-bold text-slate-400 uppercase">A Vencer (Alerta)</p>
             <h3 className="text-2xl font-bold text-slate-800">R$ {totalVencendo.toFixed(2)}</h3>
           </div>
           <div className="p-3 bg-yellow-50 text-yellow-600 rounded-lg"><AlertCircle /></div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center justify-between">
           <div>
             <p className="text-xs font-bold text-slate-400 uppercase">Custo Total Cadastrado</p>
             <h3 className="text-2xl font-bold text-slate-800">R$ {totalMensal.toFixed(2)}</h3>
           </div>
           <div className="p-3 bg-green-50 text-green-600 rounded-lg"><DollarSign /></div>
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
            <tr>
              <th className="px-6 py-4">Veículo</th>
              <th className="px-6 py-4">Tipo</th>
              <th className="px-6 py-4">Vencimento</th>
              <th className="px-6 py-4">Valor</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {contracts.map(c => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-6 py-4 font-bold text-slate-700">{c.vehicle}</td>
                <td className="px-6 py-4">{c.type}</td>
                <td className="px-6 py-4 flex items-center gap-2">
                  <Calendar size={14} className="text-slate-400"/> {c.expiry ? new Date(c.expiry).toLocaleDateString() : '-'}
                </td>
                <td className="px-6 py-4">R$ {c.value?.toFixed(2)}</td>
                <td className="px-6 py-4">{getStatusBadge(c.status)}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => handleDelete(c.id)} className="text-red-400 hover:text-red-600"><Trash2 size={16}/></button>
                </td>
              </tr>
            ))}
            {contracts.length === 0 && (
               <tr><td colSpan="6" className="p-8 text-center text-slate-400">Nenhum contrato cadastrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Cadastro */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold text-slate-800">Novo Contrato</h3>
              <button onClick={() => setIsModalOpen(false)}><X size={20} className="text-slate-400"/></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Veículo / Descrição</label>
                <input required type="text" className="w-full border rounded p-2" value={formData.vehicle} onChange={e => setFormData({...formData, vehicle: e.target.value})} placeholder="Ex: Scania R450"/>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                   <label className="block text-sm font-medium mb-1">Tipo</label>
                   <select className="w-full border rounded p-2 bg-white" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
                     <option>Seguro</option>
                     <option>IPVA</option>
                     <option>Financiamento</option>
                     <option>Manutenção</option>
                   </select>
                </div>
                <div>
                   <label className="block text-sm font-medium mb-1">Valor (R$)</label>
                   <input required type="number" step="0.01" className="w-full border rounded p-2" value={formData.value} onChange={e => setFormData({...formData, value: e.target.value})} placeholder="0.00"/>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Data de Vencimento</label>
                <input required type="date" className="w-full border rounded p-2" value={formData.expiry} onChange={e => setFormData({...formData, expiry: e.target.value})}/>
              </div>
              <div>
                 <label className="block text-sm font-medium mb-1">Status</label>
                 <select className="w-full border rounded p-2 bg-white" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                   <option value="ok">Vigente (OK)</option>
                   <option value="warning">Vence em Breve</option>
                   <option value="overdue">Vencido</option>
                 </select>
              </div>
              <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded font-bold hover:bg-blue-700 mt-4">Salvar Contrato</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
