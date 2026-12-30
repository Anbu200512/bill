import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../api';
import { Camera, Wifi, WifiOff, Flashlight, FlashlightOff, Link2, Unplug, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';

const PAIR_KEY = 'inba_scanner_pair_v1';
const HISTORY_KEY = 'inba_scanner_history_v1';

function loadJson(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key) || ''); return v ?? fallback; } catch { return fallback; }
}
function saveJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function beep(ok = true) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? 'sine' : 'square';
    osc.frequency.value = ok ? 880 : 220;
    gain.gain.value = 0.04;
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + (ok ? 0.07 : 0.18));
    osc.onended = () => ctx.close().catch(() => {});
  } catch {}
}

export default function MobileScannerPage() {
  const savedPair = loadJson(PAIR_KEY, {});
  const [serverUrl] = useState(SOCKET_URL || window.location.origin);
  const urlPair = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('pair') : '';
  const [pairCode, setPairCode] = useState(urlPair || savedPair.pairCode || '');
  const [deviceName, setDeviceName] = useState(savedPair.deviceName || `Laptop Scanner Tab ${Math.floor(Math.random() * 900 + 100)}`);
  const [paired, setPaired] = useState(false);
  const [connecting, setConnecting] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [statusMsg, setStatusMsg] = useState('Connecting to laptop...');
  const [error, setError] = useState('');
  const [cameras, setCameras] = useState([]);
  const [cameraId, setCameraId] = useState('');
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [lastScan, setLastScan] = useState(null);
  const [history, setHistory] = useState(() => loadJson(HISTORY_KEY, []));

  const socketRef = useRef(null);
  const scannerRef = useRef(null);
  const scanLockRef = useRef(false);
  const lastSentRef = useRef({ code: '', at: 0 });
  const mountedRef = useRef(true);

  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);
  useEffect(() => { saveJson(HISTORY_KEY, history.slice(0, 30)); }, [history]);

  useEffect(() => {
    const socket = io(serverUrl || undefined, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 700,
      reconnectionDelayMax: 4000,
      timeout: 10000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      setConnecting(false);
      setError('');
      setStatusMsg('Connected to laptop server.');
      const saved = loadJson(PAIR_KEY, {});
      const autoCode = urlPair || saved.pairCode;
      const autoName = saved.deviceName || deviceName;
      if (autoCode && autoName) {
        setPairCode(autoCode);
        socket.emit('scanner:pair', { code: autoCode, deviceName: autoName }, (ack) => {
          if (ack?.ok) {
            setPaired(true);
            setStatusMsg('Paired. Ready to scan.');
          } else {
            setPaired(false);
            setStatusMsg('Connected. Enter pairing code.');
          }
        });
      }
    });
    socket.on('disconnect', () => {
      setSocketConnected(false);
      setPaired(false);
      setConnecting(false);
      setStatusMsg('Disconnected. Trying to reconnect...');
    });
    socket.on('connect_error', (err) => {
      setConnecting(false);
      setSocketConnected(false);
      setError(err?.message || 'Connection failed.');
      setStatusMsg('Cannot connect to laptop server.');
    });
    socket.on('scanner:forceDisconnected', () => {
      setPaired(false);
      setStatusMsg('Disconnected by POS.');
      setError('This scanner was disconnected by the POS.');
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [serverUrl]);

  useEffect(() => {
    Html5Qrcode.getCameras().then((list) => {
      const cams = Array.isArray(list) ? list : [];
      setCameras(cams);
      if (!cameraId && cams.length) {
        const preferred = cams.find((c) => /back|rear|environment/i.test(c.label || '')) || cams[cams.length - 1] || cams[0];
        setCameraId(preferred.id);
      }
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pairScanner = () => {
    setError('');
    const code = String(pairCode || '').trim();
    const name = String(deviceName || '').trim() || 'Mobile Scanner';
    if (!code) { setError('Enter pairing code shown on laptop POS.'); return; }
    if (!socketRef.current?.connected) { setError('Not connected to laptop server.'); return; }
    socketRef.current.emit('scanner:pair', { code, deviceName: name }, (ack) => {
      if (ack?.ok) {
        saveJson(PAIR_KEY, { pairCode: code, deviceName: name });
        setPaired(true);
        setStatusMsg('Paired successfully. Ready to scan.');
        setError('');
      } else {
        setPaired(false);
        setError(ack?.error || 'Pairing failed.');
      }
    });
  };

  const unpairScanner = () => {
    socketRef.current?.emit('scanner:unpair', {}, () => {});
    setPaired(false);
    setStatusMsg('Scanner unpaired.');
  };

  const stopScanner = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    scanLockRef.current = false;
    setTorchOn(false);
    setTorchSupported(false);
    setScanning(false);
    setStarting(false);
    if (inst) {
      try { const st = inst.getState?.(); if (st === 2 || st === 3) await inst.stop(); } catch {}
      try { await inst.clear(); } catch {}
    }
    try {
      const v = document.querySelector('#mobile-scan-reader video');
      const stream = v?.srcObject;
      if (stream?.getTracks) stream.getTracks().forEach((t) => t.stop());
      if (v) v.srcObject = null;
    } catch {}
  };

  const applyTorch = async (on) => {
    const inst = scannerRef.current;
    if (!inst) return;
    try {
      await inst.applyVideoConstraints({ advanced: [{ torch: !!on }] });
      setTorchOn(!!on);
    } catch {
      setTorchSupported(false);
      setError('Flashlight not supported on this device/browser.');
    }
  };

  const startScanner = async () => {
    if (!paired) { setError('Pair with the laptop POS first.'); return; }
    if (!socketRef.current?.connected) { setError('Not connected to laptop server.'); return; }
    setError('');
    setStarting(true);
    try {
      await stopScanner();
      const inst = new Html5Qrcode('mobile-scan-reader', { verbose: false, formatsToSupport: undefined });
      scannerRef.current = inst;
      const config = {
        fps: 12,
        qrbox: (w, h) => { const m = Math.min(w, h); const s = Math.max(180, Math.floor(m * 0.68)); return { width: s, height: s }; },
        aspectRatio: 1.333,
        rememberLastUsedCamera: true,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      };
      const camConfig = cameraId ? { deviceId: { exact: cameraId } } : { facingMode: 'environment' };

      await inst.start(camConfig, config, async (decodedText) => {
        if (!mountedRef.current) return;
        if (scanLockRef.current) return;
        const code = String(decodedText || '').trim();
        if (!code) return;
        const now = Date.now();
        if (lastSentRef.current.code === code && (now - lastSentRef.current.at) < 1800) return;

        scanLockRef.current = true;
        lastSentRef.current = { code, at: now };
        setLastScan({ code, at: new Date().toISOString(), status: 'sending' });

        const socket = socketRef.current;
        if (!socket?.connected) {
          setLastScan({ code, at: new Date().toISOString(), status: 'error', message: 'Not connected to laptop.' });
          setError('Not connected to laptop server.');
          beep(false);
          setTimeout(() => { scanLockRef.current = false; }, 700);
          return;
        }

        socket.emit('barcode:scan', { barcode: code }, (ack) => {
          const ok = !!ack?.ok;
          const msg = ok ? 'Sent to laptop POS' : (ack?.error || 'Failed to send');
          const entry = { id: `${Date.now()}-${Math.random()}`, code, at: new Date().toISOString(), ok, message: msg };
          setLastScan({ code, at: entry.at, status: ok ? 'sent' : 'error', message: msg });
          setHistory((prev) => [entry, ...prev].slice(0, 30));
          if (!ok) setError(msg); else setError('');
          beep(ok);
          // Auto-resume after success/failure with short lock
          setTimeout(() => { scanLockRef.current = false; }, 1000);
        });
      }, () => {});

      // detect torch support
      try {
        const caps = inst.getRunningTrackCapabilities?.();
        setTorchSupported(!!caps?.torch);
      } catch { setTorchSupported(false); }

      setScanning(true);
      setStatusMsg('Scanning active. Point camera at barcode.');
    } catch (err) {
      setError(err?.message || 'Unable to start camera. Check camera permission/HTTPS.');
      setScanning(false);
      try { await stopScanner(); } catch {}
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => () => { stopScanner(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const canScan = paired && socketConnected;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="max-w-xl mx-auto p-3 sm:p-4 space-y-3">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide">INBA TEXTILS</p>
              <h1 className="text-lg font-extrabold text-slate-900">Barcode Scanner (Demo Tab)</h1>
              <p className="text-xs text-slate-500 mt-0.5">Open this on the same laptop as POS. Scan here, products add in POS tab.</p>
            </div>
            <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${socketConnected ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
              {socketConnected ? 'CONNECTED' : 'OFFLINE'}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2">
              <p className="text-slate-500">Server</p>
              <p className="font-mono break-all text-slate-800 mt-0.5">{serverUrl}</p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2">
              <p className="text-slate-500">Status</p>
              <p className={`font-semibold mt-0.5 ${paired ? 'text-emerald-700' : 'text-slate-700'}`}>{paired ? 'Paired' : 'Not paired'}</p>
            </div>
          </div>
          <p className="text-xs mt-3 text-slate-600">{statusMsg}</p>
          {error && <p className="mt-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">{error}</p>}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Link2 className="w-4 h-4" /> Pair With Laptop POS</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Pairing Code</label>
              <input value={pairCode} onChange={(e) => setPairCode(e.target.value)} placeholder="Enter code from POS" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" inputMode="numeric" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Device Name</label>
              <input value={deviceName} onChange={(e) => setDeviceName(e.target.value)} placeholder="My Phone" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={pairScanner} disabled={!socketConnected} className="px-4 py-2.5 rounded-lg bg-[#0DE292] text-[#111827] text-xs font-extrabold disabled:opacity-50">
              {paired ? 'Re-Pair' : 'Pair Scanner'}
            </button>
            <button onClick={unpairScanner} disabled={!socketConnected} className="px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold disabled:opacity-50 flex items-center gap-2">
              <Unplug className="w-4 h-4" /> Unpair
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Camera className="w-4 h-4" /> Camera Scanner</h2>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${scanning ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{scanning ? 'SCANNING' : 'STOPPED'}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select value={cameraId} onChange={(e) => setCameraId(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs bg-white">
              <option value="">{cameras.length ? 'Select camera...' : 'Default camera'}</option>
              {cameras.map((c, idx) => <option key={c.id} value={c.id}>{c.label || `Camera ${idx + 1}`}</option>)}
            </select>
            <div className="flex gap-2">
              {!scanning ? (
                <button onClick={startScanner} disabled={!canScan || starting} className="flex-1 px-3 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-50">
                  {starting ? 'Starting...' : 'Start Scan'}
                </button>
              ) : (
                <button onClick={stopScanner} className="flex-1 px-3 py-2.5 rounded-lg bg-red-600 text-white text-xs font-bold">Stop</button>
              )}
              <button onClick={() => applyTorch(!torchOn)} disabled={!scanning || !torchSupported} className="px-3 py-2.5 rounded-lg border border-slate-300 text-slate-700 disabled:opacity-50" title="Flashlight">
                {torchOn ? <FlashlightOff className="w-4 h-4" /> : <Flashlight className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div id="mobile-scan-reader" className="w-full rounded-xl overflow-hidden bg-slate-100 min-h-[240px] border border-slate-200" />
          <p className="text-[11px] text-slate-500">Supports common retail barcodes (EAN/UPC/Code 128) via device/browser support. Keep barcode steady in frame.</p>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] font-semibold text-slate-500 uppercase">Last Scan</p>
            {lastScan ? (
              <div className="mt-1">
                <p className="font-mono text-sm font-bold break-all text-slate-900">{lastScan.code}</p>
                <p className={`text-[11px] mt-1 flex items-center gap-1 ${lastScan.status === 'sent' ? 'text-emerald-700' : lastScan.status === 'sending' ? 'text-slate-600' : 'text-red-700'}`}>
                  {lastScan.status === 'sent' ? <CheckCircle2 className="w-3.5 h-3.5" /> : lastScan.status === 'error' ? <AlertTriangle className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  {lastScan.message || (lastScan.status === 'sending' ? 'Sending to laptop...' : 'Scanned')}
                </p>
              </div>
            ) : <p className="text-xs text-slate-500 mt-1">No scan yet.</p>}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-sm font-bold text-slate-900">Scan History</h2>
            <button onClick={() => setHistory([])} className="text-[11px] text-slate-500 hover:text-slate-800">Clear</button>
          </div>
          <div className="space-y-2 max-h-[260px] overflow-y-auto">
            {history.length === 0 ? <p className="text-xs text-slate-500">No scans yet.</p> : history.map((h) => (
              <div key={h.id} className="flex items-start justify-between gap-2 text-xs border border-slate-100 rounded-lg p-2">
                <div className="min-w-0">
                  <p className="font-mono font-semibold break-all text-slate-800">{h.code}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{new Date(h.at).toLocaleTimeString()} - {h.message}</p>
                </div>
                <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded ${h.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{h.ok ? 'SENT' : 'FAIL'}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-[10px] text-slate-500 px-1 pb-2">
          Demo mode: use this scanner page on the same laptop as POS (different tab). Mobile/LAN scanning is disabled.
        </div>
      </div>
    </div>
  );
}
