const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const multer = require('multer');
const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');

const app = express();
const PORT = 3001;

const DATA_DIR = '/var/www/fleetvision-data';
const DB_FILE = path.join(DATA_DIR, 'fleetvision.sqlite');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new sqlite3.Database(DB_FILE);
db.configure('busyTimeout', 5000);
db.run("PRAGMA journal_mode = WAL;");

db.serialize(() => {
  db.run("CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT)");
  db.run("CREATE TABLE IF NOT EXISTS clients (id INTEGER PRIMARY KEY, json TEXT)");
  db.run("CREATE TABLE IF NOT EXISTS drivers (id INTEGER PRIMARY KEY, json TEXT)");
  db.run("CREATE TABLE IF NOT EXISTS user_devices (userId INTEGER, deviceId INTEGER, PRIMARY KEY (userId, deviceId))");
  db.run("CREATE TABLE IF NOT EXISTS custom_icons (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, url TEXT)");
  db.run("CREATE TABLE IF NOT EXISTS profiles (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, permissions TEXT)");
  db.run("CREATE TABLE IF NOT EXISTS route_schedules (id INTEGER PRIMARY KEY, deviceId INTEGER, routeName TEXT, scheduledStart TEXT, scheduledEnd TEXT, startTolerance INTEGER, status TEXT, violations TEXT)");
  db.run("CREATE TABLE IF NOT EXISTS custom_events (id INTEGER PRIMARY KEY, deviceId INTEGER, type TEXT, eventTime TEXT, attributes TEXT)");
});

app.use(cors());
app.use(bodyParser.json({ limit: '100mb' }));
app.use('/storage/uploads', express.static(UPLOAD_DIR));

const upload = multer({ storage: multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, 'file-' + Date.now() + path.extname(file.originalname))
})});

// --- PERFIS (ROTAS CORRIGIDAS) ---

// 1. Listar Todos
app.get('/storage/profiles', (req, res) => {
  db.all("SELECT * FROM profiles ORDER BY name", (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const data = rows.map(r => ({ ...r, permissions: r.permissions ? JSON.parse(r.permissions) : [] }));
    res.json(data);
  });
});

// 2. Buscar Um (A ROTA QUE FALTOU)
app.get('/storage/profiles/:id', (req, res) => {
  db.get("SELECT * FROM profiles WHERE id = ?", [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Perfil não encontrado' });
    // Parseia permissions de string para array
    row.permissions = row.permissions ? JSON.parse(row.permissions) : [];
    res.json(row);
  });
});

// 3. Criar
app.post('/storage/profiles', (req, res) => {
  const { name, permissions } = req.body;
  const permStr = JSON.stringify(permissions || []);
  db.run("INSERT INTO profiles (name, permissions) VALUES (?, ?)", [name, permStr], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, success: true });
  });
});

// 4. Atualizar
app.put('/storage/profiles/:id', (req, res) => {
  const { name, permissions } = req.body;
  const permStr = JSON.stringify(permissions || []);
  db.run("UPDATE profiles SET name = ?, permissions = ? WHERE id = ?", [name, permStr, req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// 5. Deletar
app.delete('/storage/profiles/:id', (req, res) => {
  db.run("DELETE FROM profiles WHERE id = ?", [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// --- CONFIGURAÇÃO ---
app.get('/storage/config', (req, res) => { db.get("SELECT value FROM config WHERE key = 'system'", (err, row) => res.json(row ? JSON.parse(row.value) : {})); });
app.post('/storage/config', (req, res) => { db.run("INSERT OR REPLACE INTO config (key, value) VALUES ('system', ?)", [JSON.stringify(req.body)], (err) => res.json({ success: true })); });
app.post('/storage/upload', upload.single('file'), (req, res) => { if(!req.file) return res.status(400).json({error:'Erro'}); res.json({ url: `/storage/uploads/${req.file.filename}` }); });

// --- PROXY ASAAS ---
app.all('/storage/asaas/:endpoint(*)', async (req, res) => {
  db.get("SELECT value FROM config WHERE key = 'system'", async (err, row) => {
    const conf = row ? JSON.parse(row.value) : {};
    if(!conf.asaasToken) return res.status(400).json({error: 'Token Ausente'});
    const baseUrl = (conf.asaasSandbox === true || conf.asaasSandbox === 'true') ? 'https://sandbox.asaas.com/api/v3' : 'https://www.asaas.com/api/v3';
    try {
      const resp = await axios({
        method: req.method,
        url: `${baseUrl}/${req.params.endpoint}`,
        headers: { 'access_token': conf.asaasToken, 'User-Agent': 'FleetVision' },
        data: req.method !== 'GET' ? req.body : undefined,
        params: req.query
      });
      res.json(resp.data);
    } catch (e) { res.status(e.response?.status || 500).json(e.response?.data || {error: e.message}); }
  });
});

// --- CRUD GENÉRICO ---
app.get('/storage/:key', (req, res) => {
  if(['profiles','config','upload','asaas'].includes(req.params.key)) return; 
  db.all(`SELECT json FROM ${req.params.key}`, (err, rows) => res.json(rows ? rows.map(r => JSON.parse(r.json)) : []));
});
app.post('/storage/:key', (req, res) => {
  if(['profiles','config','upload','asaas'].includes(req.params.key)) return;
  const list = req.body;
  db.serialize(() => {
    db.run(`DELETE FROM ${req.params.key}`);
    const stmt = db.prepare(`INSERT INTO ${req.params.key} (id, json) VALUES (?, ?)`);
    list.forEach(i => stmt.run(i.id, JSON.stringify(i)));
    stmt.finalize();
    res.json({success: true});
  });
});

app.listen(PORT, () => console.log(`Backend rodando ${PORT}`));
