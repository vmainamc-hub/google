import React, { useState } from 'react';
import { Sliders, X, Save, RefreshCcw, Volume2, VolumeX, Shield, Check, Wifi, Radio } from 'lucide-react';
import { DEFAULT_CONFIG } from '../lib/constants';
import { derivClient } from '../lib/deriv-ws';

interface SettingsModalProps {
  onClose: () => void;
  isSoundEnabled: boolean;
  onToggleSound: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  onClose,
  isSoundEnabled,
  onToggleSound,
}) => {
  const [appId, setAppId] = useState<number>(() => {
    const saved = localStorage.getItem('sentinel_app_id');
    return saved ? parseInt(saved, 10) : DEFAULT_CONFIG.derivAppId;
  });

  const [apiToken, setApiToken] = useState<string>(() => {
    return localStorage.getItem('sentinel_api_token') || '';
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isTestingWS, setIsTestingWS] = useState(false);

  const connectionState = derivClient.getConnectionState();
  const currentUrl = derivClient.getServerUrl();
  const latency = derivClient.getLatency();
  const ticksStreamed = derivClient.getTotalTicksStreamed();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('sentinel_app_id', appId.toString());
    localStorage.setItem('sentinel_api_token', apiToken);

    derivClient.configure(appId, apiToken);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  const handleTestReconnect = () => {
    setIsTestingWS(true);
    derivClient.configure(appId, apiToken);
    setTimeout(() => {
      setIsTestingWS(false);
    }, 1500);
  };

  const handleClearData = () => {
    if (window.confirm('Reset all local simulator and feedback data? This action is irreversible.')) {
      localStorage.removeItem('sentinel_simulator_stats_v3');
      localStorage.removeItem('sentinel_operator_feedback_v3');
      localStorage.removeItem('sentinel_hypotheses_v3');
      window.location.reload();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-cyan-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100 uppercase">
                Terminal Settings & Deriv WS
              </h3>
              <p className="text-xs font-mono text-slate-400">
                Connection Parameters & Diagnostics
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 text-xs font-mono overflow-y-auto flex-1">
          {/* Live WS Diagnostic Box */}
          <div className="p-3.5 rounded-xl bg-slate-950 border border-cyan-800/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-cyan-400 uppercase flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                WebSocket Status
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                connectionState === 'CONNECTED'
                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                  : connectionState === 'FALLBACK_STREAMING'
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                  : 'bg-amber-950 text-amber-400 border border-amber-800'
              }`}>
                {connectionState}
              </span>
            </div>

            <div className="text-[11px] text-slate-400 space-y-1 pt-1 border-t border-slate-800/80">
              <div className="truncate">
                <span className="text-slate-500">ENDPOINT: </span>
                <span className="text-slate-300">{currentUrl}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>LATENCY: <strong className="text-cyan-300">{latency > 0 ? `${latency}ms` : 'Measuring...'}</strong></span>
                <span>TICKS: <strong className="text-slate-200">{ticksStreamed}</strong></span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTestReconnect}
              disabled={isTestingWS}
              className="w-full py-1.5 mt-1 rounded-lg bg-cyan-950 hover:bg-cyan-900/80 text-cyan-300 border border-cyan-800/80 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${isTestingWS ? 'animate-spin' : ''}`} />
              {isTestingWS ? 'TESTING WEBSOCKET...' : 'FORCE WEBSOCKET RECONNECT'}
            </button>
          </div>

          {/* Deriv App ID */}
          <div className="space-y-1.5">
            <label className="text-slate-300 font-bold uppercase block text-[11px]">
              Deriv App ID:
            </label>
            <input
              type="number"
              value={appId}
              onChange={(e) => setAppId(parseInt(e.target.value, 10) || 1089)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500"
            />
            <p className="text-[10px] text-slate-500">
              Default is 1089 (Official public Deriv WebSockets application ID).
            </p>
          </div>

          {/* API Token (Optional) */}
          <div className="space-y-1.5">
            <label className="text-slate-300 font-bold uppercase block text-[11px]">
              Deriv API Token (Optional):
            </label>
            <input
              type="password"
              placeholder="Paste optional Deriv API read/trade token"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
            />
            <p className="text-[10px] text-slate-500">
              Saved client-side only in your browser storage.
            </p>
          </div>

          {/* Audio Alert Toggle */}
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {isSoundEnabled ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
              <span className="text-slate-300 font-bold">Audio Opportunity Alert Chime</span>
            </div>
            <button
              type="button"
              onClick={onToggleSound}
              className={`px-3 py-1 rounded-lg font-bold text-[11px] ${
                isSoundEnabled ? 'bg-cyan-950 text-cyan-300 border border-cyan-800' : 'bg-slate-800 text-slate-500'
              }`}
            >
              {isSoundEnabled ? 'ENABLED' : 'MUTED'}
            </button>
          </div>

          {/* Reset Memory / Cache */}
          <div className="pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={handleClearData}
              className="w-full py-2 rounded-xl bg-red-950/40 hover:bg-red-900/50 text-red-400 border border-red-800/60 font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              RESET LOCAL DATA & STATS
            </button>
          </div>

          {/* Footer Save */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition-colors"
            >
              CANCEL
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold transition-all flex items-center gap-1.5 shadow-lg"
            >
              {savedSuccess ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Save className="w-3.5 h-3.5" />}
              {savedSuccess ? 'SAVED' : 'SAVE CONFIG'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
