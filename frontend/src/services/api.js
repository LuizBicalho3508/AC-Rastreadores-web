import axios from 'axios';
import qs from 'qs'; // Usaremos para formatar os arrays de IDs corretamente

const api = axios.create({ 
  baseURL: '/api',
  // Serializador para transformar arrays em ?deviceId=1&deviceId=2
  paramsSerializer: params => {
    return qs.stringify(params, { arrayFormat: 'repeat' });
  }
});

api.interceptors.response.use(r => r, e => {
  if (e.response?.status === 401) localStorage.removeItem('isAuthenticated');
  return Promise.reject(e);
});

export const login = async (e, p) => (await api.post('/session', new URLSearchParams({email:e, password:p}))).data;
export const getSession = async () => (await api.get('/session')).data;

// --- SERVIÇOS EXTERNOS ---
export const searchAddress = async (query) => {
  const coordMatch = query.match(/^(-?\d+(\.\d+)?),\s*(-?\d+(\.\d+)?)$/);
  if (coordMatch) return [{ lat: parseFloat(coordMatch[1]), lon: parseFloat(coordMatch[3]), display_name: `Coord: ${query}` }];
  const res = await axios.get(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`);
  return res.data;
};
export const calculateRoute = async (points) => {
  if (points.length < 2) return null;
  const coords = points.map(p => `${p.lng},${p.lat}`).join(';');
  const res = await axios.get(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`);
  return res.data;
};

// --- TRACCAR CORE ---
export const getDevices = async () => (await api.get('/devices')).data;
export const addDevice = async (d) => (await api.post('/devices', d)).data;
export const updateDevice = async (id, d) => (await api.put(`/devices/${id}`, d)).data;
export const deleteDevice = async (id) => (await api.delete(`/devices/${id}`)).data;
export const getUsers = async () => (await api.get('/users')).data;
export const addUser = async (u) => (await api.post('/users', u)).data;
export const updateUser = async (id, u) => (await api.put(`/users/${id}`, u)).data;
export const deleteUser = async (id) => (await api.delete(`/users/${id}`)).data;
export const getPositions = async () => (await api.get('/positions')).data;
export const sendCommand = async (d) => (await api.post('/commands/send', d)).data;
export const getUserDevices = async (id) => (await api.get(`/devices?userId=${id}`)).data;
export const linkDeviceToUser = async (uid, did) => { await api.post('/permissions', { userId:uid, deviceId:did }); };
export const unlinkDeviceFromUser = async (uid, did) => { await api.delete('/permissions', { data: { userId:uid, deviceId:did } }); };

// --- RELATÓRIOS (CORRIGIDO PARA ACEITAR LISTA DE IDs) ---
// deviceId pode ser um array [1, 2, 3] ou um único ID
export const getRoute = async (deviceId, from, to) => (await api.get('/reports/route', { params: { deviceId, from, to }, headers: { 'Accept': 'application/json' } })).data;
export const getEvents = async (from, to) => (await api.get('/reports/events', { params: { from, to }, headers: { 'Accept': 'application/json' } })).data; // Traccar Events geralmente pega todos se não filtrar, ou precisa de IDs
export const getSummary = async (deviceId, from, to) => (await api.get('/reports/summary', { params: { deviceId, from, to }, headers: { 'Accept': 'application/json' } })).data;
export const getTrips = async (deviceId, from, to) => (await api.get('/reports/trips', { params: { deviceId, from, to }, headers: { 'Accept': 'application/json' } })).data;
export const getStops = async (deviceId, from, to) => (await api.get('/reports/stops', { params: { deviceId, from, to }, headers: { 'Accept': 'application/json' } })).data;

// Storage e Outros
export const saveStorage = async (k, d) => await axios.post(`/storage/${k}`, d);
export const getStorage = async (k) => (await axios.get(`/storage/${k}`)).data;
export const uploadFile = async (f) => (await axios.post('/storage/upload', f)).data;
export const getProfiles = async () => (await axios.get('/storage/profiles')).data;
export const getProfileById = async (id) => (await axios.get(`/storage/profiles/${id}`)).data;
export const addProfile = async (d) => (await axios.post('/storage/profiles', d)).data;
export const updateProfile = async (id, d) => (await axios.put(`/storage/profiles/${id}`, d)).data;
export const deleteProfile = async (id) => (await axios.delete(`/storage/profiles/${id}`)).data;
export const getCustomIcons = async () => (await axios.get('/storage/icons')).data;
export const addCustomIcon = async (d) => (await axios.post('/storage/icons', d)).data;
export const deleteCustomIcon = async (id) => (await axios.delete(`/storage/icons/${id}`)).data;
export const getDrivers = async () => (await api.get('/drivers')).data;
export const addDriver = async (d) => (await api.post('/drivers', d)).data;
export const updateDriver = async (id, d) => (await api.put(`/drivers/${id}`, d)).data;
export const deleteDriver = async (id) => (await api.delete(`/drivers/${id}`)).data;
export const getUserPermissions = async (id) => (await axios.get(`/storage/permissions/${id}`)).data;
export const toggleUserPermission = async (uid, did, action) => (await axios.post('/storage/permissions', { userId:uid, deviceId:did, action })).data;
export const saveSchedule = async (data) => (await axios.post('/storage/schedules', data)).data;
export const getSchedules = async () => (await axios.get('/storage/schedules')).data;
export const deleteSchedule = async (id) => (await axios.delete(`/storage/schedules/${id}`)).data;
export const getCustomEvents = async (from, to) => (await axios.get(`/storage/custom_events?from=${from}&to=${to}`)).data;

// Asaas
export const asaasCreateCustomer = async (d) => (await axios.post('/storage/asaas/customers', d)).data;
export const asaasListCustomers = async () => (await axios.get('/storage/asaas/customers?limit=100')).data;
export const asaasCreateSubscription = async (d) => (await axios.post('/storage/asaas/subscriptions', d)).data;
export const asaasGetSubscriptions = async (cid) => (await axios.get(`/storage/asaas/subscriptions?customer=${cid}`)).data;
export const asaasGetPayments = async (cid) => (await axios.get(`/storage/asaas/payments?customer=${cid}&limit=10`)).data;

export default api;
