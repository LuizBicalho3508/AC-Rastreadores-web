import React, { useState, useEffect } from 'react';
import { getDevices, getStorage, saveStorage } from '../services/api';
import { CircleDot, Plus, Trash2, ArrowRightLeft } from 'lucide-react';

export default function Pneus() {
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [installed, setInstalled] = useState({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTire, setNewTire] = useState({ brand: '', model: '', dot: '', km: 0, status: 'new' });

  useEffect(() => {
    Promise.all([getDevices(), getStorage('tires')]).then(([devs, saved]) => {
      setDevices(devs);
      if(saved) { setInventory(saved.inventory || []); setInstalled(saved.installed || {}); }
    });
  }, []);

  const persist = async (inv, inst) => {
    setInventory(inv); setInstalled(inst);
    await saveStorage('tires', { inventory: inv, installed: inst });
  };

  const addTire = () => {
    const tire = { id: Date.now(), ...newTire };
    const newInv = [...inventory, tire];
    persist(newInv, installed);
    setIsModalOpen(false);
    setNewTire({ brand: '', model: '', dot: '', km: 0, status: 'new' });
  };

  const deleteTire = (id) => {
    if(confirm('Excluir pneu do estoque?')) {
      persist(inventory.filter(t => t.id !== id), installed);
    }
  }

  // ... (Rest of logic: install/remove same as before)
  // Reusing install/remove logic for brevity in this large script
  const handleInstall = (tireId, position) => {
    if (!selectedDevice) return;
    const tire = inventory.find(t => t.id === tireId);
    if (!tire) return;
    const newInv = inventory.filter(t => t.id !== tireId);
    const newInst = { ...installed, [selectedDevice.id]: { ...(installed[selectedDevice.id] || {}), [position]: tire } };
    persist(newInv, newInst);
  };
  const handleRemove = (position) => {
    if (!selectedDevice) return;
    const currentMap = installed[selectedDevice.id] || {};
    const tire = currentMap[position];
    if (tire) {
      const newInv = [...inventory, tire];
      const newMap = { ...currentMap }; delete newMap[position];
      const newInst = { ...installed, [selectedDevice.id]: newMap };
      persist(newInv, newInst);
    }
  };

  const TireSlot = ({ position, label }) => {
    const tire = installed[selectedDevice?.id]?.[position];
    return (
      <div className="flex flex-col items-center gap-1">
        <span className="text-[10px] font-bold uppercase text-slate-400">{label}</span>
        <div className={`w-14 h-20 border rounded flex flex-col items-center justify-center p-1 ${tire ? 'bg-blue-100 border-blue-500' : 'bg-slate-50 border-dashed'}`}>
           {tire ? (
             <>
               <span className="text-[9px] font-bold text-blue-900 leading-tight text-center">{tire.brand}</span>
               <button onClick={()=>handleRemove(position)} className="text-red-500 mt-1"><ArrowRightLeft size={10}/></button>
             </>
           ) : <span className="text-[10px] text-slate-300">Vazio</span>}
        </div>
      </div>
    );
  };

  return (
    <div className="flex gap-6 h-[calc(100vh-8rem)]">
      <div className="flex-1 bg-white p-6 rounded-xl shadow border border-slate-200">
        <h2 className="text-xl font-bold mb-4">Gestão de Rodados</h2>
        <select className="w-full border p-2 rounded mb-6" onChange={(e) => setSelectedDevice(devices.find(d => d.id === parseInt(e.target.value)))}>
           <option value="">Selecione Veículo...</option>
           {devices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        {selectedDevice && (
          <div className="flex justify-center gap-8">
            <div className="border p-4 rounded text-center">
              <div className="mb-2 font-bold text-slate-600 text-xs">DIANTEIRO</div>
              <div className="flex gap-2"> <TireSlot position="front_L" label="Esq" /> <TireSlot position="front_R" label="Dir" /> </div>
            </div>
          </div>
        )}
      </div>

      <div className="w-80 bg-white p-4 rounded-xl shadow border border-slate-200 flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold">Estoque</h3>
          <button onClick={()=>setIsModalOpen(true)} className="text-blue-600"><Plus/></button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2">
          {inventory.map(t => (
             <div key={t.id} className="border p-2 rounded bg-slate-50 group relative">
               <div className="font-bold text-sm">{t.brand} {t.model}</div>
               <div className="text-xs text-slate-500">{t.dot} - {t.status}</div>
               <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100">
                 {selectedDevice && <button onClick={()=>handleInstall(t.id, 'front_L')} className="bg-blue-600 text-white text-[10px] px-2 rounded">Instalar</button>}
                 <button onClick={()=>deleteTire(t.id)} className="text-red-500"><Trash2 size={14}/></button>
               </div>
             </div>
          ))}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded w-80">
            <h3 className="font-bold mb-4">Novo Pneu</h3>
            <input placeholder="Marca" className="w-full border mb-2 p-1" onChange={e=>setNewTire({...newTire, brand:e.target.value})} />
            <input placeholder="Modelo" className="w-full border mb-2 p-1" onChange={e=>setNewTire({...newTire, model:e.target.value})} />
            <input placeholder="DOT" className="w-full border mb-2 p-1" onChange={e=>setNewTire({...newTire, dot:e.target.value})} />
            <button onClick={addTire} className="w-full bg-blue-600 text-white py-1 rounded font-bold">Adicionar</button>
            <button onClick={()=>setIsModalOpen(false)} className="w-full text-slate-500 py-1 mt-2">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
