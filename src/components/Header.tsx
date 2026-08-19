import React from 'react';
import { 
  Activity, 
  ShieldAlert, 
  RefreshCw, 
  Sliders, 
  BarChart3, 
  Cpu, 
  Layers, 
  Volume2, 
  VolumeX, 
  Radio, 
  Bot,
  Wifi,
  WifiOff
} from 'lucide-react';

interface HeaderProps {
  connectionState: 'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'FALLBACK_STREAMING';
  ticksPerSec: number;
  marketCount: number;
  globalDanger: number;
  activeTab: 'terminal' | 'scanner' | 'simulator' | 'learning';
  setActiveTab: (tab: 'terminal' | 'scanner' | 'simulator' | 'learning') => void;
  onScanNow: () => void;
  isScanning: boolean;
  isSoundEnabled: boolean;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onOpenDBot: () => void;
  onReconnectWS?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  connectionState,
  ticksPerSec,
  marketCount,
  globalDanger,
  activeTab,
  setActiveTab,
  onScanNow,
  isScanning,
  isSoundEnabled,
  onToggleSound,
  onOpenSettings,
  onOpenDBot,
  onReconnectWS,
}) => {
  const getStatusBadge = () => {
    switch (connectionState) {
      case 'CONNECTED':
        return (
          <button
            onClick={onReconnectWS}
            title="Deriv Live WebSocket connected. Click to test / reconnect."
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 shadow-[0_0_12px_rgba(16,185,129,0.2)] hover:bg-emerald-900/80 transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>DERIV WS LIVE</span>
          </button>
        );
      case 'FALLBACK_STREAMING':
        return (
          <button
            onClick={onReconnectWS}
            title="Deriv WS offline. Running simulated tick stream. Click to reconnect."
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 hover:bg-cyan-900/80 transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span>SYNTHETIC FALLBACK</span>
          </button>
        );
      case 'CONNECTING':
        return (
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-amber-950/80 text-amber-400 border border-amber-800/60">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>CONNECTING...</span>
          </span>
        );
      default:
        return (
          <button
            onClick={onReconnectWS}
            title="Disconnected. Click to connect Deriv WebSocket."
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-red-950/80 text-red-400 border border-red-800/60 hover:bg-red-900/80 transition-colors"
          >
            <WifiOff className="w-3 h-3 text-red-400" />
            <span>CONNECT WS</span>
          </button>
        );
    }
  };

  const getDangerColor = (val: number) => {
    if (val >= 60) return 'text-red-400 bg-red-950/60 border-red-800/80';
    if (val >= 35) return 'text-amber-400 bg-amber-950/60 border-amber-800/80';
    return 'text-emerald-400 bg-emerald-950/60 border-emerald-800/80';
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-6 py-3">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Brand & Market Status */}
        <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 p-0.5 shadow-[0_0_15px_rgba(6,182,212,0.35)] flex items-center justify-center">
              <div className="w-full h-full bg-slate-950 rounded-[7px] flex items-center justify-center">
                <Radio className="w-5 h-5 text-cyan-400 animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base lg:text-lg font-bold tracking-wider text-slate-100 uppercase">
                  Apex Sentinel
                </h1>
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/60">
                  v3.7
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono flex items-center gap-2">
                <span>{marketCount} MARKETS</span>
                <span>•</span>
                <span>{ticksPerSec} TICKS/S</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            {getStatusBadge()}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center bg-slate-900/90 p-1 rounded-xl border border-slate-800/80 w-full md:w-auto justify-center">
          <button
            onClick={() => setActiveTab('terminal')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'terminal'
                ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            TERMINAL
          </button>
          <button
            onClick={() => setActiveTab('scanner')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'scanner'
                ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            SCANNER
          </button>
          <button
            onClick={() => setActiveTab('simulator')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'simulator'
                ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            SIMULATOR
          </button>
          <button
            onClick={() => setActiveTab('learning')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'learning'
                ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            LEARNING
          </button>
        </div>

        {/* Global Controls & Metrics */}
        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
          <div className="hidden md:flex items-center gap-2">
            {getStatusBadge()}
          </div>

          {/* Global Danger Level */}
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono font-medium ${getDangerColor(globalDanger)}`}>
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>DANGER {globalDanger}%</span>
          </div>

          {/* DBot Quick Plan Button */}
          <button
            onClick={onOpenDBot}
            title="Open DBot Handoff Plan"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-950/80 hover:bg-indigo-900/80 text-indigo-300 border border-indigo-700/60 text-xs font-medium transition-all shadow-[0_0_10px_rgba(99,102,241,0.2)]"
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">DBOT PLAN</span>
          </button>

          {/* Sound Toggle */}
          <button
            onClick={onToggleSound}
            title={isSoundEnabled ? 'Alert audio enabled' : 'Alert audio muted'}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-400 transition-colors"
          >
            {isSoundEnabled ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          {/* Settings */}
          <button
            onClick={onOpenSettings}
            title="Settings & Deriv Config"
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-cyan-400 transition-colors"
          >
            <Sliders className="w-4 h-4" />
          </button>

          {/* Scan Now Button */}
          <button
            onClick={onScanNow}
            disabled={isScanning}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs shadow-[0_0_15px_rgba(6,182,212,0.4)] active:scale-95 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'SCANNING...' : 'SCAN NOW'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
