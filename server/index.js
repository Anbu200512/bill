const express = require('express');
const cors = require('cors');
const http = require('http');
const https = require('https');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const { loadDb, saveDb, resetDb, withWriteLock } = require('./db');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || 5000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 5443);
const SSL_KEY_PATH = process.env.SSL_KEY_PATH || '';
const SSL_CERT_PATH = process.env.SSL_CERT_PATH || '';
const SCANNER_PAIR_CODE = String(process.env.SCANNER_PAIR_CODE || Math.floor(100000 + Math.random() * 900000));

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const out = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) out.push({ name, address: net.address });
    }
  }
  return out;
}

function normalizeBarcode(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  // allow common retail barcode chars; keep it strict to avoid junk/control chars
  if (!/^[A-Za-z0-9\-_.:/#]{3,64}$/.test(raw)) return '';
  return raw;
}

function isLocalRequest(reqOrSocket) {
  const ip = String(reqOrSocket?.ip || reqOrSocket?.handshake?.address || reqOrSocket?.socket?.remoteAddress || reqOrSocket?.conn?.remoteAddress || '');
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip === 'localhost';
}


const app = express();
const useHttps = Boolean(SSL_KEY_PATH && SSL_CERT_PATH && fs.existsSync(SSL_KEY_PATH) && fs.existsSync(SSL_CERT_PATH));
const server = useHttps
  ? https.createServer({ key: fs.readFileSync(SSL_KEY_PATH), cert: fs.readFileSync(SSL_CERT_PATH) }, app)
  : http.createServer(app);
const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean) : '*';
const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ['GET', 'POST', 'PUT', 'DELETE'] },
});

app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '5mb' }));

// In-memory scanner pairing/session state (local-only)
const scannerState = {
  pairCode: SCANNER_PAIR_CODE,
  pairedDevices: new Map(), // socketId -> { id, name, pairedAt, lastSeenAt, userAgent }
  lastScan: null,
};
function publicScannerState() {
  return {
    pairCodeHint: scannerState.pairCode ? `${String(scannerState.pairCode).slice(0, 2)}****` : null,
    pairedCount: scannerState.pairedDevices.size,
    pairedDevices: Array.from(scannerState.pairedDevices.values()).map(d => ({ id: d.id, name: d.name, pairedAt: d.pairedAt, lastSeenAt: d.lastSeenAt })),
    lastScan: scannerState.lastScan,
    lanAddresses: getLanAddresses(),
    https: useHttps,
    port: useHttps ? HTTPS_PORT : PORT,
  };
}
function emitScannerStatus() {
  io.emit('scanner:status', publicScannerState());
}

io.on('connection', (socket) => {
  socket.emit('scanner:status', publicScannerState());

  socket.on('scanner:getStatus', () => {
    socket.emit('scanner:status', publicScannerState());
  });

  socket.on('scanner:pair', (payload = {}, ack) => {
    if (!isLocalRequest(socket)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Scanner pairing is available only on this laptop (demo mode).' });
      return;
    }
    const code = String(payload.code ?? '').trim();
    const name = String(payload.deviceName ?? 'Mobile Scanner').trim().slice(0, 40) || 'Mobile Scanner';
    if (!code || code !== String(scannerState.pairCode)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Invalid pairing code.' });
      return;
    }
    const entry = { id: socket.id, name, pairedAt: new Date().toISOString(), lastSeenAt: new Date().toISOString(), userAgent: String(socket.handshake.headers['user-agent'] || '').slice(0, 120) };
    scannerState.pairedDevices.set(socket.id, entry);
    socket.data.scannerPaired = true;
    socket.data.scannerName = name;
    socket.join('paired-scanners');
    if (typeof ack === 'function') ack({ ok: true, device: { id: entry.id, name: entry.name, pairedAt: entry.pairedAt } });
    emitScannerStatus();
  });

  socket.on('scanner:unpair', (_payload, ack) => {
    if (!isLocalRequest(socket)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Local laptop only.' });
      return;
    }
    scannerState.pairedDevices.delete(socket.id);
    socket.data.scannerPaired = false;
    socket.leave('paired-scanners');
    if (typeof ack === 'function') ack({ ok: true });
    emitScannerStatus();
  });

  socket.on('scanner:disconnectDevice', (payload = {}, ack) => {
    // Admin/POS side action: disconnect a paired scanner session
    if (!isLocalRequest(socket)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Local laptop only.' });
      return;
    }
    const targetId = String(payload.socketId || '');
    if (targetId && scannerState.pairedDevices.has(targetId)) {
      const target = io.sockets.sockets.get(targetId);
      scannerState.pairedDevices.delete(targetId);
      if (target) {
        target.data.scannerPaired = false;
        target.leave('paired-scanners');
        target.emit('scanner:forceDisconnected', { reason: 'Disconnected by POS.' });
      }
      emitScannerStatus();
      if (typeof ack === 'function') ack({ ok: true });
      return;
    }
    if (typeof ack === 'function') ack({ ok: false, error: 'Scanner not found.' });
  });

  socket.on('barcode:scan', (payload = {}, ack) => {
    if (!isLocalRequest(socket)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Scanner is available only on this laptop (demo mode).' });
      return;
    }
    if (!socket.data.scannerPaired || !scannerState.pairedDevices.has(socket.id)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Scanner not paired.' });
      return;
    }
    const barcode = normalizeBarcode(payload.barcode);
    if (!barcode) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Invalid barcode.' });
      return;
    }
    const device = scannerState.pairedDevices.get(socket.id);
    if (device) device.lastSeenAt = new Date().toISOString();
    const scanEvent = {
      barcode,
      socketId: socket.id,
      deviceName: socket.data.scannerName || device?.name || 'Mobile Scanner',
      scannedAt: new Date().toISOString(),
      scanId: uuidv4(),
    };
    scannerState.lastScan = scanEvent;
    io.emit('barcode:scanned', scanEvent); // POS listens; mobile can also confirm
    if (typeof ack === 'function') ack({ ok: true, scan: scanEvent });
    emitScannerStatus();
  });

  socket.on('disconnect', () => {
    if (scannerState.pairedDevices.has(socket.id)) {
      scannerState.pairedDevices.delete(socket.id);
      emitScannerStatus();
    }
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'NUVOX Smart Billing Demo Server', time: new Date().toISOString() });
});

// Auth login (Demo credentials only)
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === String(email || '').toLowerCase());
  if (!user || password !== 'Demo@123') {
    return res.status(401).json({ error: 'Invalid demo credentials. Use Demo@123 as password.' });
  }
  res.json({ user });
});

// Bootstrap all data
app.get('/api/bootstrap', (req, res) => {
  const db = loadDb();
  res.json(db);
});

function makeItemCode(seq) {
  return `INT-ITEM-${String(seq).padStart(6, '0')}`;
}

function makeProductCode(seq) {
  return `INT-PRD-${String(seq).padStart(6, '0')}`;
}

// Unique identifier validation across SKUs, product QR/barcodes, and physical item QR codes
function codeExistsAnywhere(db, code, excludeProductId = null) {
  const key = String(code || '').trim().toLowerCase();
  if (!key) return false;
  return db.products.some((p) => {
    if (excludeProductId && p.id === excludeProductId) return false;
    if (String(p.sku || '').toLowerCase() === key) return true;
    if (String(p.barcode || '').toLowerCase() === key) return true;
    return (p.physicalItems || []).some((pi) => String(pi.code || '').toLowerCase() === key);
  });
}

function nextUniqueCode(db, generator, excludeProductId = null) {
  let seq = Number(db.qrSeq || 1000);
  let code = generator(seq++);
  while (codeExistsAnywhere(db, code, excludeProductId)) code = generator(seq++);
  db.qrSeq = seq;
  return code;
}

function ensureProductQrCodes(db, product) {
  let changed = false;

  if (product.trackPhysical) {
    const existing = Array.isArray(product.physicalItems) ? product.physicalItems : [];
    const byCode = new Set(existing.map((i) => String(i.code).toLowerCase()));
    const target = Math.max(Number(product.stock) || 0, existing.length);
    const nextItems = [...existing];
    while (nextItems.length < target) {
      const code = nextUniqueCode(db, makeItemCode, product.id);
      byCode.add(code.toLowerCase());
      nextItems.push({ code, status: 'available' });
      changed = true;
    }
    // Ensure all items have valid codes/status
    for (const it of nextItems) {
      if (!it.code) {
        it.code = nextUniqueCode(db, makeItemCode, product.id);
        it.status = it.status || 'available';
        changed = true;
      }
      if (!it.status) { it.status = 'available'; changed = true; }
    }
    product.physicalItems = nextItems;
  } else {
    if (!product.barcode) {
      product.barcode = nextUniqueCode(db, makeProductCode, product.id);
      changed = true;
    }
    if (!Array.isArray(product.physicalItems)) {
      product.physicalItems = [];
      changed = true;
    }
  }
  return changed;
}

// Product lookup by SKU, barcode, or physical item QR
app.get('/api/products/lookup/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toLowerCase();
  const db = loadDb();

  for (const p of db.products) {
    if (!p.active) continue;
    if (String(p.sku || '').toLowerCase() === code || String(p.barcode || '').toLowerCase() === code) {
      if (p.trackPhysical) {
        // For tracked products, prefer item-level scan; product-level code maps to an available item if present.
        const available = (p.physicalItems || []).find((pi) => pi.status === 'available');
        if (!available) {
          return res.status(409).json({ error: 'Out of stock.', code: 'OUT_OF_STOCK' });
        }
        return res.json({ product: p, physicalCode: available.code, matchedBy: 'product-code' });
      }
      if (!db.settings.allowNegativeStock && Number(p.stock) <= 0) {
        return res.status(409).json({ error: 'Out of stock.', code: 'OUT_OF_STOCK' });
      }
      return res.json({ product: p, physicalCode: null, matchedBy: 'product-code' });
    }
    if (p.physicalItems && p.physicalItems.length > 0) {
      const item = p.physicalItems.find((pi) => String(pi.code || '').toLowerCase() === code);
      if (item) {
        if (item.status === 'sold') {
          return res.status(409).json({ error: 'This item has already been sold.', code: 'ALREADY_SOLD', physicalCode: item.code });
        }
        if (!db.settings.allowNegativeStock && Number(p.stock) <= 0) {
          return res.status(409).json({ error: 'Out of stock.', code: 'OUT_OF_STOCK' });
        }
        return res.json({ product: p, physicalCode: item.code, matchedBy: 'item-code' });
      }
    }
  }
  return res.status(404).json({ error: `Product not found. Please register this product.`, code: 'NOT_FOUND' });
});

// Products CRUD
app.get('/api/products', (req, res) => {
  res.json(loadDb().products);
});

app.post('/api/products', async (req, res) => {
  try {
    const result = await withWriteLock(() => {
      const db = loadDb();
      const body = req.body || {};
      if (!body.name || !body.sku) {
        const err = new Error('Product name and SKU are required.'); err.status = 400; throw err;
      }
      if (db.products.some((p) => String(p.sku).toLowerCase() === String(body.sku).toLowerCase())) {
        const err = new Error(`SKU "${body.sku}" already exists.`); err.status = 409; throw err;
      }
      if (body.barcode && codeExistsAnywhere(db, body.barcode)) {
        const err = new Error(`QR / barcode "${body.barcode}" already exists. Use a unique identifier.`); err.status = 409; throw err;
      }
      const stock = Math.max(0, Number(body.stock) || 0);
      const trackPhysical = Boolean(body.trackPhysical);
      db.qrSeq = Number(db.qrSeq || 1000);
      const productId = `prod-${uuidv4().slice(0, 8)}`;
      const productBarcode = body.barcode || nextUniqueCode(db, makeProductCode);
      const physicalItems = trackPhysical
        ? Array.from({ length: stock }, () => ({ code: nextUniqueCode(db, makeItemCode), status: 'available' }))
        : [];

      const newProduct = {
        id: productId,
        name: body.name,
        category: body.category || 'Silk Sarees',
        brand: body.brand || 'Inba Heritage (Demo)',
        size: body.size || 'Free Size',
        colour: body.colour || 'Assorted',
        material: body.material || 'Cotton',
        designNumber: body.designNumber || 'DES-001',
        sku: body.sku,
        barcode: productBarcode,
        purchasePrice: Number(body.purchasePrice) || 0,
        sellingPrice: Number(body.sellingPrice) || 0,
        mrp: Number(body.mrp) || Number(body.sellingPrice) || 0,
        discount: Number(body.discount) || 0,
        hsn: body.hsn || '5208',
        gstRate: Number(body.gstRate ?? 5),
        stock,
        lowStockThreshold: Number(body.lowStockThreshold) || 5,
        trackPhysical,
        physicalItems,
        imageUrl: body.imageUrl || '',
        active: true,
        isDemo: true,
        createdAt: new Date().toISOString(),
      };

      db.products.unshift(newProduct);
      if (stock > 0) {
        db.stockMovements.unshift({
          id: `mov-${uuidv4().slice(0, 8)}`,
          productId: newProduct.id,
          productName: newProduct.name,
          sku: newProduct.sku,
          type: 'opening',
          qtyChange: stock,
          reference: 'OPENING',
          note: trackPhysical ? 'Opening stock added (individual QR items generated)' : 'Opening stock added',
          createdAt: new Date().toISOString(),
        });
      }
      saveDb(db);
      return newProduct;
    });
    io.emit('data_updated', { type: 'products' });
    res.status(201).json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to create product.' });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const result = await withWriteLock(() => {
      const db = loadDb();
      const idx = db.products.findIndex((p) => p.id === req.params.id);
      if (idx === -1) { const err = new Error('Product not found.'); err.status = 404; throw err; }
      const existing = db.products[idx];
      const body = req.body || {};
      const next = { ...existing, ...body, id: existing.id };

      // Normalize key fields
      next.stock = Math.max(0, Number(next.stock ?? existing.stock) || 0);
      next.trackPhysical = Boolean(next.trackPhysical);
      next.active = body.active === undefined ? existing.active : Boolean(body.active);
      if (body.barcode && body.barcode !== existing.barcode && codeExistsAnywhere(db, body.barcode, existing.id)) {
        const err = new Error(`QR / barcode "${body.barcode}" already exists. Use a unique identifier.`); err.status = 409; throw err;
      }
      if (!next.barcode) {
        db.qrSeq = Number(db.qrSeq || 1000);
        next.barcode = nextUniqueCode(db, makeProductCode, existing.id);
      }

      // If switching to tracked mode, generate missing item codes
      if (next.trackPhysical) {
        const existingItems = Array.isArray(existing.physicalItems) ? existing.physicalItems : [];
        const existingCodes = new Set(existingItems.map(i => String(i.code).toLowerCase()));
        db.qrSeq = Number(db.qrSeq || 1000);
        const items = [...existingItems];
        // Keep sold items; ensure available count can represent stock
        while (items.length < next.stock) {
          const code = nextUniqueCode(db, makeItemCode, existing.id);
          existingCodes.add(code.toLowerCase());
          items.push({ code, status: 'available' });
        }
        // If stock was reduced manually, do not delete sold history; just keep items (admin should adjust carefully)
        next.physicalItems = items;
        // Keep stock consistent with available+sold count minimum? Better keep explicit stock but not below sold count.
        const soldCount = items.filter(i => i.status === 'sold').length;
        if (next.stock < soldCount) next.stock = soldCount;
      } else {
        // quantity mode: keep physicalItems as-is (history) but not required
        next.physicalItems = Array.isArray(existing.physicalItems) ? existing.physicalItems : [];
      }

      db.products[idx] = next;
      saveDb(db);
      return next;
    });
    io.emit('data_updated', { type: 'products' });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to update product.' });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const result = await withWriteLock(() => {
      const db = loadDb();
      const idx = db.products.findIndex((p) => p.id === req.params.id);
      if (idx === -1) { const err = new Error('Product not found.'); err.status = 404; throw err; }
      // Safe deactivate instead of hard delete if used in invoices
      db.products[idx].active = false;
      saveDb(db);
      return { ok: true, deactivated: true };
    });
    io.emit('data_updated', { type: 'products' });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to deactivate product.' });
  }
});

// Generate / repair QR codes for a product (unique item codes for tracked products)
app.post('/api/products/:id/generate-qr', async (req, res) => {
  try {
    const result = await withWriteLock(() => {
      const db = loadDb();
      db.qrSeq = Number(db.qrSeq || 1000);
      const idx = db.products.findIndex((p) => p.id === req.params.id);
      if (idx === -1) { const err = new Error('Product not found.'); err.status = 404; throw err; }
      const p = db.products[idx];
      if (!p.barcode) p.barcode = nextUniqueCode(db, makeProductCode, p.id);

      if (p.trackPhysical) {
        const items = Array.isArray(p.physicalItems) ? p.physicalItems : [];
        const codes = new Set(items.map(i => String(i.code).toLowerCase()));
        const target = Math.max(Number(p.stock) || 0, items.length);
        while (items.length < target) {
          const code = nextUniqueCode(db, makeItemCode, p.id);
          codes.add(code.toLowerCase());
          items.push({ code, status: 'available' });
        }
        // Fix missing codes
        for (const it of items) {
          if (!it.code) {
            const code = nextUniqueCode(db, makeItemCode, p.id);
            codes.add(code.toLowerCase());
            it.code = code;
          }
          if (!it.status) it.status = 'available';
        }
        p.physicalItems = items;
      } else {
        p.physicalItems = Array.isArray(p.physicalItems) ? p.physicalItems : [];
      }

      db.products[idx] = p;
      db.auditLogs.unshift({
        id: uuidv4(),
        timestamp: new Date().toISOString(),
        actor: req.body?.actor || 'Admin',
        action: 'QR_GENERATED',
        details: `Generated/repaired QR codes for ${p.name} (${p.sku})`,
      });
      saveDb(db);
      return p;
    });
    io.emit('data_updated', { type: 'products' });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to generate QR codes.' });
  }
});

// Categories CRUD
app.post('/api/categories', (req, res) => {
  const db = loadDb();
  const cat = {
    id: `cat-${uuidv4().slice(0, 8)}`,
    name: req.body.name,
    description: req.body.description || '',
    hsnDefault: req.body.hsnDefault || '5208',
    gstDefault: Number(req.body.gstDefault ?? 5),
  };
  db.categories.push(cat);
  saveDb(db);
  res.status(201).json(cat);
});

app.delete('/api/categories/:id', (req, res) => {
  const db = loadDb();
  db.categories = db.categories.filter((c) => c.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

// Create Invoice (Atomic stock validation + serialized write lock)
app.post('/api/invoices', async (req, res) => {
  try {
    const newInvoice = await withWriteLock(() => {
      const db = loadDb();
      const payload = req.body || {};
      if (!payload.items || payload.items.length === 0) {
        const err = new Error('Invoice must contain at least one item.'); err.status = 400; throw err;
      }

      // Validate stock & physical items atomically (within write lock)
      const seenPhysical = new Set();
      for (const item of payload.items) {
        const prod = db.products.find((p) => p.id === item.productId);
        if (!prod) { const err = new Error(`Product ${item.name || item.productId} not found.`); err.status = 404; throw err; }
        if (!prod.active) { const err = new Error(`${prod.name} is inactive.`); err.status = 409; throw err; }
        const qty = Number(item.qty) || 0;
        if (qty <= 0) { const err = new Error(`Invalid quantity for ${prod.name}.`); err.status = 400; throw err; }

        if (item.physicalCode) {
          const code = String(item.physicalCode);
          const codeKey = code.toLowerCase();
          if (seenPhysical.has(codeKey)) {
            const err = new Error('This item has already been sold.'); err.status = 409; err.code = 'ALREADY_SOLD'; throw err;
          }
          seenPhysical.add(codeKey);
          const pi = (prod.physicalItems || []).find((x) => String(x.code).toLowerCase() === codeKey);
          if (!pi) { const err = new Error('Product not found. Please register this product.'); err.status = 404; err.code = 'NOT_FOUND'; throw err; }
          if (pi.status === 'sold') { const err = new Error('This item has already been sold.'); err.status = 409; err.code = 'ALREADY_SOLD'; throw err; }
          if (qty !== 1) { const err = new Error(`Unique physical item ${code} must have quantity 1.`); err.status = 400; throw err; }
        }

        if (!db.settings.allowNegativeStock && Number(prod.stock) < qty) {
          const err = new Error('Out of stock.');
          err.status = 409; err.code = 'OUT_OF_STOCK'; throw err;
        }
      }

      // Deduct stock & mark physical items sold
      const now = new Date().toISOString();
      const nextSeq = db.invoices.length + 1;
      const invoiceNumber = `${db.settings.invoicePrefix || 'INT-2026-'}${String(nextSeq).padStart(4, '0')}`;

      for (const item of payload.items) {
        const prod = db.products.find((p) => p.id === item.productId);
        const qty = Number(item.qty) || 0;
        prod.stock = Number(prod.stock) - qty;
        if (item.physicalCode && prod.physicalItems) {
          const pi = prod.physicalItems.find((x) => String(x.code).toLowerCase() === String(item.physicalCode).toLowerCase());
          if (pi) { pi.status = 'sold'; pi.soldAt = now; pi.invoiceNumber = invoiceNumber; }
        }
        db.stockMovements.unshift({
          id: `mov-${uuidv4().slice(0, 8)}`,
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          type: 'sale',
          qtyChange: -qty,
          reference: invoiceNumber,
          note: item.physicalCode
            ? `Sold (QR ${item.physicalCode}) at ${payload.counterName || 'Counter 01'}`
            : `Sold at ${payload.counterName || 'Counter 01'}`,
          createdAt: now,
        });
      }

      // Update customer stats if registered customer
      if (payload.customerId && payload.customerId !== 'walk-in') {
        const cust = db.customers.find((c) => c.id === payload.customerId);
        if (cust) {
          cust.totalPurchaseAmount = Number(cust.totalPurchaseAmount || 0) + Number(payload.grandTotal || 0);
          cust.visitCount = Number(cust.visitCount || 0) + 1;
        }
      }

      const isOffline = Boolean(db.settings.offlineSimulation);
      const inv = {
        id: `inv-${uuidv4().slice(0, 8)}`,
        invoiceNumber,
        createdAt: now,
        ...payload,
        status: 'completed',
        syncStatus: isOffline ? 'SYNC_PENDING' : 'SYNCED',
      };

      db.invoices.unshift(inv);

      if (isOffline) {
        db.settings.syncStatus = 'SYNC PENDING';
        db.syncLogs.unshift({
          id: uuidv4(),
          timestamp: now,
          event: 'QUEUED_OFFLINE',
          details: `Invoice ${invoiceNumber} saved locally (offline simulation).`,
        });
      }

      db.auditLogs.unshift({
        id: uuidv4(),
        timestamp: now,
        actor: payload.cashierName || 'Cashier',
        action: 'INVOICE_CREATED',
        details: `Created ${invoiceNumber} for Rs.${payload.grandTotal} at ${payload.counterName}`,
      });

      saveDb(db);
      return inv;
    });

    io.emit('data_updated', { type: 'invoice_created', invoice: newInvoice });
    res.status(201).json(newInvoice);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Failed to create invoice.', code: err.code });
  }
});

// Return / Cancel Invoice
app.post('/api/invoices/:id/return', (req, res) => {
  const db = loadDb();
  const inv = db.invoices.find((i) => i.id === req.params.id);
  if (!inv) return res.status(404).json({ error: 'Invoice not found.' });
  if (inv.status === 'returned' || inv.status === 'cancelled') {
    return res.status(400).json({ error: 'Invoice is already returned or cancelled.' });
  }

  const now = new Date().toISOString();
  const reason = req.body.reason || 'Customer return';
  const mode = req.body.mode || 'returned'; // 'returned' or 'cancelled'
  inv.status = mode;

  for (const item of inv.items) {
    const prod = db.products.find((p) => p.id === item.productId);
    if (prod) {
      prod.stock += item.qty;
      if (item.physicalCode && prod.physicalItems) {
        const pi = prod.physicalItems.find((x) => x.code === item.physicalCode);
        if (pi) pi.status = 'available';
      }
      db.stockMovements.unshift({
        id: `mov-${uuidv4().slice(0, 8)}`,
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        type: 'return',
        qtyChange: item.qty,
        reference: inv.invoiceNumber,
        note: `${mode.toUpperCase()}: ${reason}`,
        createdAt: now,
      });
    }
  }

  db.returns.unshift({
    id: `ret-${uuidv4().slice(0, 8)}`,
    invoiceId: inv.id,
    invoiceNumber: inv.invoiceNumber,
    amount: inv.grandTotal,
    reason,
    mode,
    createdAt: now,
  });

  db.auditLogs.unshift({
    id: uuidv4(),
    timestamp: now,
    actor: req.body.actor || 'Admin',
    action: `INVOICE_${mode.toUpperCase()}`,
    details: `${inv.invoiceNumber} ${mode}: ${reason}`,
  });

  saveDb(db);
  io.emit('data_updated', { type: 'return_processed' });
  res.json({ ok: true, invoice: inv });
});

// Stock Adjustment
app.post('/api/stock/adjust', (req, res) => {
  const db = loadDb();
  const { productId, type, qty, note } = req.body;
  const prod = db.products.find((p) => p.id === productId);
  if (!prod) return res.status(404).json({ error: 'Product not found.' });

  const delta = type === 'stock-in' ? Math.abs(Number(qty)) : -Math.abs(Number(qty));
  if (!db.settings.allowNegativeStock && prod.stock + delta < 0) {
    return res.status(409).json({ error: `Cannot reduce stock below 0. Current stock: ${prod.stock}` });
  }

  prod.stock += delta;
  db.stockMovements.unshift({
    id: `mov-${uuidv4().slice(0, 8)}`,
    productId: prod.id,
    productName: prod.name,
    sku: prod.sku,
    type,
    qtyChange: delta,
    reference: 'MANUAL',
    note: note || `Manual ${type}`,
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  io.emit('data_updated', { type: 'stock_adjusted' });
  res.json({ ok: true, product: prod });
});

// Purchases
app.post('/api/purchases', (req, res) => {
  const db = loadDb();
  const { supplierId, items, paidAmount } = req.body;
  const supplier = db.suppliers.find((s) => s.id === supplierId);
  if (!supplier) return res.status(404).json({ error: 'Supplier not found.' });

  const now = new Date().toISOString();
  const purchaseNumber = `PUR-2026-${String(db.purchases.length + 1).padStart(4, '0')}`;
  let totalAmount = 0;

  for (const item of items) {
    const prod = db.products.find((p) => p.id === item.productId);
    if (prod) {
      prod.stock += Number(item.qty);
      totalAmount += Number(item.qty) * Number(item.cost);
      db.stockMovements.unshift({
        id: `mov-${uuidv4().slice(0, 8)}`,
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        type: 'purchase',
        qtyChange: Number(item.qty),
        reference: purchaseNumber,
        note: `Purchased from ${supplier.name}`,
        createdAt: now,
      });
    }
  }

  const paid = Number(paidAmount) || 0;
  const due = Math.max(0, totalAmount - paid);
  supplier.outstandingAmount = Number(supplier.outstandingAmount || 0) + due;

  const purchase = {
    id: `pur-${uuidv4().slice(0, 8)}`,
    purchaseNumber,
    supplierId: supplier.id,
    supplierName: supplier.name,
    date: now,
    items,
    totalAmount,
    paidAmount: paid,
    status: due === 0 ? 'paid' : 'partial',
  };

  db.purchases.unshift(purchase);
  saveDb(db);
  io.emit('data_updated', { type: 'purchase_created' });
  res.status(201).json(purchase);
});

// Customers CRUD
app.post('/api/customers', (req, res) => {
  const db = loadDb();
  const cust = {
    id: `cust-${uuidv4().slice(0, 8)}`,
    name: req.body.name,
    mobile: req.body.mobile,
    email: req.body.email || '',
    address: req.body.address || '',
    totalPurchaseAmount: 0,
    visitCount: 0,
  };
  db.customers.unshift(cust);
  saveDb(db);
  res.status(201).json(cust);
});

// Suppliers CRUD
app.post('/api/suppliers', (req, res) => {
  const db = loadDb();
  const sup = {
    id: `sup-${uuidv4().slice(0, 8)}`,
    name: req.body.name,
    contact: req.body.contact,
    address: req.body.address || '',
    outstandingAmount: Number(req.body.outstandingAmount) || 0,
  };
  db.suppliers.unshift(sup);
  saveDb(db);
  res.status(201).json(sup);
});

// Expenses CRUD
app.post('/api/expenses', (req, res) => {
  const db = loadDb();
  const exp = {
    id: `exp-${uuidv4().slice(0, 8)}`,
    title: req.body.title,
    category: req.body.category || 'General',
    amount: Number(req.body.amount) || 0,
    date: req.body.date || new Date().toISOString(),
    note: req.body.note || '',
  };
  db.expenses.unshift(exp);
  saveDb(db);
  res.status(201).json(exp);
});

app.delete('/api/expenses/:id', (req, res) => {
  const db = loadDb();
  db.expenses = db.expenses.filter((e) => e.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

// Settings
app.put('/api/settings', (req, res) => {
  const db = loadDb();
  db.settings = { ...db.settings, ...req.body };
  saveDb(db);
  io.emit('data_updated', { type: 'settings' });
  res.json(db.settings);
});

// Offline & Sync Simulation
app.post('/api/sync/toggle-offline', (req, res) => {
  const db = loadDb();
  const offline = Boolean(req.body.offline);
  db.settings.offlineSimulation = offline;
  const pendingCount = db.invoices.filter((i) => i.syncStatus === 'SYNC_PENDING').length;
  db.settings.syncStatus = offline ? 'OFFLINE' : pendingCount > 0 ? 'SYNC PENDING' : 'ONLINE';
  db.syncLogs.unshift({
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    event: offline ? 'OFFLINE_SIMULATION_ON' : 'ONLINE_RESTORED',
    details: offline ? 'Simulated internet disconnection. Billing continues on local LAN.' : 'Simulated internet restored.',
  });
  saveDb(db);
  io.emit('data_updated', { type: 'sync' });
  res.json(db.settings);
});

app.post('/api/sync/run', (req, res) => {
  const db = loadDb();
  if (db.settings.offlineSimulation) {
    return res.status(400).json({ error: 'Cannot sync while in Offline Simulation mode.' });
  }
  let synced = 0;
  db.invoices.forEach((inv) => {
    if (inv.syncStatus === 'SYNC_PENDING') {
      inv.syncStatus = 'SYNCED';
      synced++;
    }
  });
  db.settings.syncStatus = 'SYNC COMPLETED';
  db.settings.lastSyncedAt = new Date().toISOString();
  db.syncLogs.unshift({
    id: uuidv4(),
    timestamp: new Date().toISOString(),
    event: 'SYNC_COMPLETED',
    details: `Synced ${synced} pending invoice(s) to cloud (Demo Simulation).`,
  });
  saveDb(db);
  io.emit('data_updated', { type: 'sync' });
  res.json({ ok: true, synced, settings: db.settings });
});

// Reset Demo Data
app.post('/api/demo/reset', (req, res) => {
  const fresh = resetDb();
  io.emit('data_updated', { type: 'reset' });
  res.json({ ok: true, data: fresh });
});

// Scanner info (for POS connection panel) - local laptop only (demo mode)
app.get('/api/scanner/info', (req, res) => {
  if (!isLocalRequest(req)) return res.status(403).json({ error: 'Scanner panel is available only on this laptop.' });
  res.json({
    ...publicScannerState(),
    pairingCode: scannerState.pairCode, // shown on trusted local POS UI
    scannerUrlPath: '/scanner',
  });
});

// Serve built frontend (single-port mode)
const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  // SPA fallback for non-API routes (Express 5)
  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

const listenPort = useHttps ? HTTPS_PORT : PORT;
server.listen(listenPort, HOST, () => {
  const protocol = useHttps ? 'https' : 'http';
  console.log(`NUVOX Smart Billing Demo Server running on ${protocol}://localhost:${listenPort}`);
  const lans = getLanAddresses();
  if (lans.length) {
    console.log('LAN scanner URLs:');
    lans.forEach((n) => console.log(`  ${protocol}://${n.address}:${listenPort}/scanner  (${n.name})`));
  } else {
    console.log(`Scanner URL: ${protocol}://<your-laptop-ip>:${listenPort}/scanner`);
  }
  console.log(`Scanner pairing code: ${scannerState.pairCode}`);
  if (!useHttps) {
    console.log('NOTE: Mobile camera requires HTTPS on non-localhost. Set SSL_KEY_PATH and SSL_CERT_PATH for local HTTPS.');
  }
});
