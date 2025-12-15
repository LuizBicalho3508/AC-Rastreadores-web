import React, { useState, useEffect } from 'react';
import { saveStorage, getStorage, uploadFile } from '../services/api';
import { useConfig } from '../context/ConfigContext';
import { Save, Upload, Settings, Palette, CreditCard, Radio } from 'lucide-react';

export default function Config() {
  const { setConfig: setGlobalConfig } = useConfig();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    appName: 'FleetVision',
    traccarUrl: '',
    traccarToken: '',
    asaasToken: '',
    asaasSandbox: false,
    theme: {
      sidebarBg: '#1e293b',
      sidebarText: '#ffffff',
      primary: '#2563eb'
    },
    logo: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const data = await getStorage('config');
      if (data) setFormData(prev => ({ ...prev, ...data }));
    } catch (e) { console.error(e); }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleThemeChange = (key, value) => {
    setFormData(prev => ({
      ...prev,
      theme: { ...prev.theme, [key]: value }
    }));
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('type', 'logo');
    try {
      const res = await uploadFile(fd);
      setFormData(prev => ({ ...prev, logo: res.url }));
    } catch (e) { alert('Erro no upload'); }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await saveStorage('config', formData);
      setGlobalConfig(formData);
      alert('Configurações salvas com sucesso!');
    } catch (e) {
      alert('Erro ao salvar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-800">Configurações do Sistema</h1>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* GERAL */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Settings className="text-blue-500"/> Geral</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nome do Sistema</label>
              <input className="w-full border p-2 rounded" name="appName" value={formData.appName} onChange={handleChange} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Logotipo</label>
              <div className="flex items-center gap-4">
                {formData.logo && <img src={formData.logo} alt="Logo" className="h-10 object-contain bg-slate-100 p-1 rounded"/>}
                <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded text-sm font-bold flex items-center gap-2">
                  <Upload size={14}/> Enviar Logo
                  <input type="file" className="hidden" onChange={handleLogoUpload} accept="image/*"/>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* APIS */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Radio className="text-green-500"/> Integrações</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Traccar API Token</label>
              {/* CORREÇÃO AQUI: className ao invés de class */}
              <input type="password" className="w-full border p-2 rounded" name="traccarToken" value={formData.traccarToken} onChange={handleChange} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Traccar URL (com http/https)</label>
              <input className="w-full border p-2 rounded" name="traccarUrl" value={formData.traccarUrl} onChange={handleChange} placeholder="http://seuservidor:8082" />
            </div>
          </div>
        </div>

        {/* FINANCEIRO */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><CreditCard className="text-red-500"/> Financeiro (Asaas)</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">API Key</label>
              <input type="password" className="w-full border p-2 rounded" name="asaasToken" value={formData.asaasToken} onChange={handleChange} />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" name="asaasSandbox" checked={formData.asaasSandbox} onChange={handleChange} />
              <label className="text-sm">Modo Sandbox (Teste)</label>
            </div>
          </div>
        </div>

        {/* APARÊNCIA */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Palette className="text-purple-500"/> Aparência</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Cor Sidebar</label>
              <input type="color" className="w-full h-10 rounded cursor-pointer" value={formData.theme?.sidebarBg} onChange={e=>handleThemeChange('sidebarBg', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Texto Sidebar</label>
              <input type="color" className="w-full h-10 rounded cursor-pointer" value={formData.theme?.sidebarText} onChange={e=>handleThemeChange('sidebarText', e.target.value)} />
            </div>
          </div>
        </div>

        <div className="md:col-span-2">
          <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-blue-700 shadow-lg flex items-center justify-center gap-2">
            <Save /> Salvar Configurações
          </button>
        </div>

      </form>
    </div>
  );
}
