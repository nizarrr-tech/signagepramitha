import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  ChevronRight, RotateCcw, Hash, Settings, Loader2,
  Volume2, RefreshCw, AlertCircle, CheckCircle2,
} from 'lucide-react';
import AppLayout from '../components/AppLayout';
import PermissionGate from '../components/PermissionGate';
import { useAuth } from '../components/AuthProvider';
import { fetchQueue, callQueue, resetQueue, updateLoket } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useI18n } from '../lib/i18n';

interface Slot {
  id: string;
  slotNumber: number;
  loketName: string;
  currentNumber: string;
  updatedAt: string;
}

const SLOT_COLORS = [
  'from-blue-900/40 to-blue-800/20 border-blue-700',
  'from-green-900/40 to-green-800/20 border-green-700',
  'from-purple-900/40 to-purple-800/20 border-purple-700',
  'from-orange-900/40 to-orange-800/20 border-orange-700',
  'from-red-900/40 to-red-800/20 border-red-700',
];
const NUM_COLORS = ['text-blue-400', 'text-green-400', 'text-purple-400', 'text-orange-400', 'text-red-400'];
const BTN_COLORS = [
  'bg-blue-700 hover:bg-blue-600',
  'bg-green-700 hover:bg-green-600',
  'bg-purple-700 hover:bg-purple-600',
  'bg-orange-700 hover:bg-orange-600',
  'bg-red-700 hover:bg-red-600',
];

export default function OperatorPage() {
  const { t } = useI18n();
  return (
    <AppLayout>
      <PermissionGate
        perm="queue.call"
        fallback={
          <div className="flex items-center justify-center h-full text-gray-500">
            <AlertCircle size={20} className="mr-2" /> {t('common.access_denied')}
          </div>
        }
      >
        <OperatorContent />
      </PermissionGate>
    </AppLayout>
  );
}

function OperatorContent() {
  const { activeTenantId } = useAuth();
  const { t } = useI18n();
  const tenantId = activeTenantId;

  const [slots,        setSlots]        = useState<Slot[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [loadError,    setLoadError]    = useState('');
  const [calling,      setCalling]      = useState<number | null>(null);
  const [manualNums,   setManualNums]   = useState<Record<number, string>>({});
  const [editingLoket, setEditingLoket] = useState<number | null>(null);
  const [loketNames,   setLoketNames]   = useState<Record<number, string>>({});
  const [lastCalled,   setLastCalled]   = useState<{ slotNumber: number; loketName: string; number: string } | null>(null);
  const [socketStatus, setSocketStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');

  const loadSlots = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetchQueue(tenantId);
      setSlots(res.data);
      const names: Record<number, string> = {};
      res.data.forEach((s: Slot) => { names[s.slotNumber] = s.loketName; });
      setLoketNames(names);
    } catch (err: any) {
      const msg = err.response?.data?.message || t('operator.load_error');
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [tenantId, t]);

  useEffect(() => {
    if (!tenantId) return;
    loadSlots();
    const socket = getSocket();
    socket.on('connect',    () => setSocketStatus('connected'));
    socket.on('disconnect', () => setSocketStatus('disconnected'));
    socket.on(`queue:${tenantId}`, (data: any) => {
      setSlots(prev => prev.map(s => s.slotNumber === data.slotNumber ? { ...s, ...data } : s));
    });
    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off(`queue:${tenantId}`);
    };
  }, [tenantId, loadSlots]);

  const handleCall = async (slot: Slot, action: 'next' | 'repeat' | 'manual') => {
    setCalling(slot.slotNumber);
    try {
      const body: any = { slotNumber: slot.slotNumber, action };
      if (action === 'manual') {
        const num = manualNums[slot.slotNumber];
        if (!num?.trim()) { toast.error(t('operator.manual_placeholder')); return; }
        body.number = num.trim();
      }
      const res = await callQueue(tenantId, body);
      const updated = res.data.slot;
      setSlots(prev => prev.map(s => s.slotNumber === slot.slotNumber ? { ...s, ...updated } : s));
      setLastCalled({ slotNumber: updated.slotNumber, loketName: updated.loketName, number: updated.currentNumber });
      toast.success(res.data.message, { duration: 3000 });
      if (action === 'manual') setManualNums(prev => ({ ...prev, [slot.slotNumber]: '' }));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('common.error'));
    } finally {
      setCalling(null);
    }
  };

  const handleResetAll = async () => {
    if (!confirm(t('operator.confirm_reset'))) return;
    try {
      await resetQueue(tenantId);
      await loadSlots();
      toast.success(t('common.success'));
    } catch {
      toast.error(t('common.error'));
    }
  };

  const handleSaveLoket = async (slotNumber: number) => {
    try {
      await updateLoket(tenantId, { slotNumber, loketName: loketNames[slotNumber] });
      setSlots(prev => prev.map(s => s.slotNumber === slotNumber ? { ...s, loketName: loketNames[slotNumber] } : s));
      setEditingLoket(null);
      toast.success(t('common.success'));
    } catch {
      toast.error(t('common.error'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={40} className="animate-spin text-blue-500" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-500 p-6">
        <AlertCircle size={32} className="text-red-400" />
        <p className="text-sm">{loadError}</p>
        <button onClick={loadSlots} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw size={14} /> {t('common.retry')}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-screen-xl mx-auto w-full px-6 py-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('operator.title')}</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Tenant: <span className="text-blue-500 dark:text-blue-400 font-mono">{tenantId}</span>
            <span className={`ml-3 inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
              socketStatus === 'connected'    ? 'bg-green-900/30 text-green-400' :
              socketStatus === 'disconnected' ? 'bg-red-900/30 text-red-400' :
              'bg-yellow-900/30 text-yellow-400'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${
                socketStatus === 'connected'    ? 'bg-green-400' :
                socketStatus === 'disconnected' ? 'bg-red-400' : 'bg-yellow-400 animate-pulse'
              }`} />
              {socketStatus === 'connected' ? t('operator.live') : socketStatus === 'disconnected' ? t('operator.offline') : t('operator.connecting')}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={loadSlots} className="btn-secondary flex items-center gap-2 text-sm py-2">
            <RefreshCw size={14} /> {t('common.refresh')}
          </button>
          <button onClick={handleResetAll} className="btn-danger flex items-center gap-2 text-sm py-2">
            <RotateCcw size={14} /> {t('operator.reset_all')}
          </button>
        </div>
      </div>

      {/* Last Called */}
      {lastCalled && (
        <div className="mb-5 bg-green-900/20 border border-green-700/60 rounded-xl px-5 py-4 flex items-center gap-3">
          <CheckCircle2 size={20} className="text-green-400 flex-shrink-0" />
          <div>
            <p className="text-green-600 dark:text-green-200 font-semibold">{t('operator.last_called')}</p>
            <p className="text-green-500 dark:text-green-300 text-sm">
              {t('operator.number')} <span className="font-mono font-bold text-lg">{lastCalled.number}</span> →{' '}
              <span className="font-semibold">{lastCalled.loketName}</span>
            </p>
          </div>
        </div>
      )}

      {slots.length === 0 ? (
        <div className="text-center py-20 text-gray-500">{t('common.empty')}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {slots.map(slot => {
            const ci = (slot.slotNumber - 1) % SLOT_COLORS.length;
            const isCalling = calling === slot.slotNumber;
            return (
              <div key={slot.slotNumber} className={`rounded-2xl border bg-gradient-to-br p-5 ${SLOT_COLORS[ci]}`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm ${BTN_COLORS[ci]}`}>
                      {slot.slotNumber}
                    </div>
                    {editingLoket === slot.slotNumber ? (
                      <div className="flex items-center gap-1">
                        <input
                          className="bg-gray-800 border border-gray-600 rounded px-2 py-1 text-sm text-white w-28"
                          value={loketNames[slot.slotNumber] || ''}
                          onChange={e => setLoketNames(prev => ({ ...prev, [slot.slotNumber]: e.target.value }))}
                          onKeyDown={e => { if (e.key === 'Enter') handleSaveLoket(slot.slotNumber); }}
                          autoFocus
                        />
                        <button onClick={() => handleSaveLoket(slot.slotNumber)} className="text-green-400 text-xs font-bold">✓</button>
                        <button onClick={() => setEditingLoket(null)} className="text-gray-400 text-xs">✕</button>
                      </div>
                    ) : (
                      <span
                        className="font-bold text-white text-lg cursor-pointer hover:underline"
                        onClick={() => setEditingLoket(slot.slotNumber)}
                      >
                        {slot.loketName}
                      </span>
                    )}
                  </div>
                  <button onClick={() => setEditingLoket(slot.slotNumber)} className="text-gray-400 hover:text-gray-200">
                    <Settings size={14} />
                  </button>
                </div>

                <div className="text-center py-4 my-2 bg-black/30 rounded-xl">
                  <p className="text-gray-400 text-xs uppercase tracking-widest mb-1">{t('operator.number')}</p>
                  <p className={`text-5xl font-black font-mono tracking-wider ${NUM_COLORS[ci]}`}>
                    {slot.currentNumber || '—'}
                  </p>
                </div>

                <div className="space-y-2 mt-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleCall(slot, 'next')}
                      disabled={isCalling}
                      className={`${BTN_COLORS[ci]} text-white font-semibold rounded-xl py-3 flex items-center justify-center gap-2 disabled:opacity-50 text-sm`}
                    >
                      {isCalling ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={18} />}
                      {t('operator.call_next')}
                    </button>
                    <button
                      onClick={() => handleCall(slot, 'repeat')}
                      disabled={isCalling}
                      className="bg-gray-700 hover:bg-gray-600 text-white font-semibold rounded-xl py-3 flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
                    >
                      <Volume2 size={16} /> {t('operator.repeat')}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      className="bg-black/40 border border-gray-600 text-white rounded-xl px-3 py-2 flex-1 text-center font-mono text-sm placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-current"
                      placeholder={t('operator.manual_placeholder')}
                      value={manualNums[slot.slotNumber] || ''}
                      onChange={e => setManualNums(prev => ({ ...prev, [slot.slotNumber]: e.target.value.toUpperCase() }))}
                      onKeyDown={e => { if (e.key === 'Enter') handleCall(slot, 'manual'); }}
                    />
                    <button
                      onClick={() => handleCall(slot, 'manual')}
                      disabled={isCalling || !manualNums[slot.slotNumber]?.trim()}
                      className="bg-gray-700 hover:bg-gray-600 text-white rounded-xl px-3 py-2 disabled:opacity-40"
                    >
                      <Hash size={16} />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-gray-400 mt-3 text-right">
                  {new Date(slot.updatedAt).toLocaleTimeString('id-ID')}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
