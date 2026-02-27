/**
 * MASTER TRADING DECK
 * Unified Command Center - combines ALL trading tools
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Zap, Eye, Hand, Power, Play, Pause, Plus, X, 
  TrendingUp, TrendingDown, Activity, DollarSign, 
  Shield, AlertTriangle, Terminal, BarChart3, Settings,
  ChevronUp, ChevronDown, Monitor, Cpu, Globe
} from 'lucide-react';
import { masterEngine } from './services/MasterDeckEngine';
import { Signal, Position, Trade, MarketRegime, Candle } from '../types';

// ==================== COMPONENTS ====================

const StatusBadge: React.FC<{ status: string; children: React.ReactNode }> = ({ status, children }) => {
  const colors: Record<string, string> = {
    online: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50',
    offline: 'bg-red-500/20 text-red-400 border-red-500/50',
    warning: 'bg-amber-500/20 text-amber-400 border-amber-500/50',
    armed: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/50',
    emergency: 'bg-rose-500/20 text-rose-400 border-rose-500/50 animate-pulse'
  };
  return (
    <span className={`px-2 py-1 rounded text-xs font-mono font-bold border ${colors[status] || colors.offline}`}>
      {children}
    </span>
  );
};

const StatCard: React.FC<{ label: string; value: string; trend?: 'up' | 'down' | 'neutral'; subValue?: string }> = 
({ label, value, trend = 'neutral', subValue }) => {
  const trendColors = {
    up: 'text-emerald-400',
    down: 'text-rose-400',
    neutral: 'text-gray-400'
  };
  return (
    <div className="bg-nyx-panel border border-gray-800 rounded-lg p-3">
      <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">{label}</div>
      <div className={`text-lg font-mono font-bold ${trendColors[trend]}`}>{value}</div>
      {subValue && <div className="text-xs text-gray-600 mt-1">{subValue}</div>}
    </div>
  );
};

const LogTerminal: React.FC<{ logs: Array<{ id: string; timestamp: string; type: string; message: string }> }> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [logs]);

  const typeColors: Record<string, string> = {
    INFO: 'text-blue-400',
    SUCCESS: 'text-emerald-400',
    WARNING: 'text-amber-400',
    ERROR: 'text-rose-400',
    SYSTEM: 'text-gray-300 font-bold',
    TRADE: 'text-fuchsia-400',
    SIGNAL: 'text-cyan-400'
  };

  return (
    <div className="bg-nyx-panel border border-gray-800 rounded-lg flex flex-col h-full">
      <div className="panel-header flex items-center gap-2">
        <Terminal className="w-4 h-4" />
        System Log
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-2 space-y-1 font-mono text-xs">
        {logs.length === 0 ? (
          <div className="text-gray-600 italic text-center py-4">No activity yet...</div>
        ) : (
          logs.map(log => (
            <div key={log.id} className="flex gap-2 hover:bg-gray-800/50 p-1 rounded">
              <span className="text-gray-600">{log.timestamp}</span>
              <span className={typeColors[log.type] || 'text-gray-400'}>[{log.type}]</span>
              <span className="text-gray-300">{log.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const PositionRow: React.FC<{ position: Position; onClose: () => void }> = ({ position, onClose }) => {
  const pnlColor = position.unrealized_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400';
  return (
    <div className="bg-black/50 border border-gray-800 rounded p-3 mb-2">
      <div className="flex justify-between items-center mb-2">
        <span className={`font-bold ${position.direction === 'LONG' ? 'text-emerald-400' : 'text-rose-400'}`}>
          {position.direction}
        </span>
        <button onClick={onClose} className="text-xs text-gray-500 hover:text-white">CLOSE</button>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
        <div className="text-gray-500">Entry: <span className="text-gray-300">{position.entry_price.toFixed(2)}</span></div>
        <div className="text-gray-500">Size: <span className="text-gray-300">{position.size}</span></div>
        <div className="text-gray-500">Stop: <span className="text-amber-400">{position.stop_price.toFixed(2)}</span></div>
        <div className={`${pnlColor}`}>PnL: ${position.unrealized_pnl.toFixed(2)}</div>
      </div>
    </div>
  );
};

// ==================== MAIN APP ====================

function App() {
  // System State
  const [isPowered, setIsPowered] = useState(false);
  const [isArmed, setIsArmed] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);
  const [mode, setMode] = useState<'OFF' | 'AUTO' | 'VISION' | 'MANUAL'>('OFF');
  
  // Data State
  const [price, setPrice] = useState(0);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [regime, setRegime] = useState<MarketRegime>('CALM');
  const [positions, setPositions] = useState<Position[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [logs, setLogs] = useState(masterEngine.logs);
  const [stats, setStats] = useState(masterEngine.getStats());
  
  // Vision State
  const [visionStreams, setVisionStreams] = useState<MediaStream[]>([]);
  const [showVision, setShowVision] = useState(false);
  
  // Trading State
  const [tradeSize, setTradeSize] = useState('0.01');
  const [activeSymbol, setActiveSymbol] = useState('BTCUSDT');
  const [indicators, setIndicators] = useState<any>({});

  // Refs
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // ==================== EFFECTS ====================

  // Power on/off effect
  useEffect(() => {
    if (isPowered) {
      // Initialize data feed
      fetchInitialData();
      intervalRef.current = setInterval(() => {
        fetchMarketData();
        updateEngine();
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isPowered]);

  // Vision stream attachment
  useEffect(() => {
    visionStreams.forEach((stream, idx) => {
      const video = videoRefs.current[idx];
      if (video && stream) {
        video.srcObject = stream;
      }
    });
  }, [visionStreams]);

  // ==================== DATA FUNCTIONS ====================

  const fetchInitialData = async () => {
    try {
      const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${activeSymbol}&interval=5m&limit=200`);
      const data = await res.json();
      const newCandles: Candle[] = data.map((d: any[]) => ({
        timestamp: d[0],
        open: parseFloat(d[1]),
        high: parseFloat(d[2]),
        low: parseFloat(d[3]),
        close: parseFloat(d[4]),
        volume: parseFloat(d[5])
      }));
      setCandles(newCandles);
      masterEngine.candles = newCandles;
      masterEngine.calculateIndicators(newCandles);
    } catch (e) {
      console.error('Failed to fetch initial data');
    }
  };

  const fetchMarketData = async () => {
    try {
      const res = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${activeSymbol}`);
      const data = await res.json();
      const newPrice = parseFloat(data.price);
      setPrice(newPrice);
      masterEngine.currentPrice = newPrice;
      
      // Update candles
      setCandles(prev => {
        const last = prev[prev.length - 1];
        const now = Date.now();
        if (now - last.timestamp > 300000) { // 5 min
          const newCandle: Candle = {
            timestamp: now,
            open: newPrice,
            high: newPrice,
            low: newPrice,
            close: newPrice,
            volume: 0
          };
          return [...prev.slice(-199), newCandle];
        } else {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...last,
            high: Math.max(last.high, newPrice),
            low: Math.min(last.low, newPrice),
            close: newPrice
          };
          return updated;
        }
      });
    } catch (e) {
      console.error('Market data error');
    }
  };

  const updateEngine = () => {
    // Recalculate indicators
    if (candles.length > 50) {
      const ind = masterEngine.calculateIndicators(candles);
      setIndicators(ind);
      
      const newRegime = masterEngine.detectRegime();
      setRegime(newRegime);
      
      // Auto-generate signal in AUTO mode
      if (mode === 'AUTO' && isArmed) {
        const signal = masterEngine.generateSignal();
        if (signal && signal.type !== 'HOLD') {
          masterEngine.processWebhook({
            timestamp: new Date().toISOString(),
            ticker: activeSymbol,
            price: price,
            signal: signal.type as 'BUY' | 'SELL',
            source: 'STRATEGY',
            confidence: signal.confidence
          });
        }
      }
    }
    
    // Update state from engine
    setPositions(Array.from(masterEngine.activePositions.values()));
    setTrades(masterEngine.closedTrades);
    setLogs([...masterEngine.logs]);
    setStats(masterEngine.getStats());
    setIsArmed(masterEngine.account.is_armed);
    setIsEmergency(masterEngine.account.emergency_stop);
  };

  // ==================== HANDLERS ====================

  const handlePower = () => {
    if (isPowered) {
      // Shutdown
      setIsPowered(false);
      setMode('OFF');
      visionStreams.forEach(s => s.getTracks().forEach(t => t.stop()));
      setVisionStreams([]);
      masterEngine.addLog('SYSTEM', 'System shutdown');
    } else {
      // Boot
      setIsPowered(true);
      masterEngine.addLog('SYSTEM', 'System initialized');
    }
  };

  const handleArm = () => {
    const success = masterEngine.toggleArm();
    if (success) {
      setIsArmed(!isArmed);
    }
  };

  const handleManualTrade = (direction: 'BUY' | 'SELL') => {
    if (!isArmed || isEmergency) return;
    
    masterEngine.processWebhook({
      timestamp: new Date().toISOString(),
      ticker: activeSymbol,
      price: price,
      signal: direction,
      source: 'MANUAL',
      custom_position_size: parseFloat(tradeSize)
    });
  };

  const handleAddVision = async () => {
    const success = await masterEngine.addVisionStream();
    if (success) {
      setVisionStreams([...masterEngine.visionStreams]);
      setShowVision(true);
    }
  };

  const handleClosePosition = (id: string) => {
    masterEngine.closePosition(id, price, 'MANUAL');
  };

  const handleResetEmergency = () => {
    masterEngine.resetEmergency();
    setIsEmergency(false);
  };

  // ==================== RENDER ====================

  const regimeColors: Record<string, string> = {
    CALM: 'text-gray-400',
    TREND_UP: 'text-emerald-400',
    TREND_DOWN: 'text-rose-400',
    VOLATILE: 'text-amber-400',
    CRASH: 'text-red-600 animate-pulse',
    COMPRESSION: 'text-purple-400',
    RANGING: 'text-blue-400',
    BREAKOUT: 'text-cyan-400',
    REVERSAL: 'text-fuchsia-400'
  };

  return (
    <div className={`h-screen w-full flex flex-col p-2 gap-2 overflow-hidden transition-all duration-500 ${
      isPowered ? 'bg-nyx-black' : 'bg-black'
    } ${isEmergency ? 'border-2 border-rose-600 shadow-[0_0_30px_rgba(220,38,38,0.3)]' : 'border-2 border-gray-900'}`}>
      
      {/* HEADER */}
      <header className="flex flex-wrap justify-between items-center border-b border-gray-800 pb-2 gap-2">
        <div className="flex items-center gap-3">
          <h1 className={`text-2xl font-bold tracking-tighter ${isPowered ? 'glitch-text text-indigo-400' : 'text-gray-700'}`}>
            MASTER DECK // v1.0
          </h1>
          {isPowered && (
            <>
              {isEmergency && <StatusBadge status="emergency">EMERGENCY</StatusBadge>}
              {isArmed && !isEmergency && <StatusBadge status="armed">ARMED</StatusBadge>}
              {!isArmed && !isEmergency && <StatusBadge status="warning">DISARMED</StatusBadge>}
            </>
          )}
        </div>

        {/* Mode Selector */}
        {isPowered && (
          <div className="flex bg-gray-900 rounded p-1 gap-1">
            {(['OFF', 'AUTO', 'VISION', 'MANUAL'] as const).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-3 py-1 rounded text-xs font-mono font-bold transition-all ${
                  mode === m 
                    ? m === 'AUTO' ? 'bg-indigo-600 text-white' :
                      m === 'VISION' ? 'bg-purple-600 text-white' :
                      m === 'MANUAL' ? 'bg-amber-600 text-white' :
                      'bg-gray-700 text-white'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                {m === 'OFF' && <X className="w-3 h-3 inline mr-1" />}
                {m === 'AUTO' && <Zap className="w-3 h-3 inline mr-1" />}
                {m === 'VISION' && <Eye className="w-3 h-3 inline mr-1" />}
                {m === 'MANUAL' && <Hand className="w-3 h-3 inline mr-1" />}
                {m}
              </button>
            ))}
          </div>
        )}

        {/* Control Deck */}
        <div className="flex items-center gap-2">
          {isPowered && (
            <>
              <button
                onClick={handleArm}
                disabled={isEmergency}
                className={`px-4 py-1.5 rounded font-mono text-sm font-bold border-2 transition-all ${
                  isEmergency 
                    ? 'bg-gray-800 border-gray-700 text-gray-500 cursor-not-allowed'
                    : isArmed
                      ? 'bg-emerald-900/30 border-emerald-500 text-emerald-400 hover:bg-emerald-500 hover:text-black'
                      : 'bg-amber-900/30 border-amber-500 text-amber-400 hover:bg-amber-500 hover:text-black'
                }`}
              >
                {isEmergency ? 'LOCKOUT' : isArmed ? 'DISARM' : 'ARM SYSTEM'}
              </button>

              {mode === 'VISION' && (
                <button
                  onClick={handleAddVision}
                  disabled={visionStreams.length >= 4}
                  className="px-3 py-1.5 bg-purple-900/30 border border-purple-500 text-purple-400 rounded text-xs font-mono hover:bg-purple-500 hover:text-white transition-all disabled:opacity-50"
                >
                  <Plus className="w-3 h-3 inline mr-1" />
                  ADD SCREEN ({visionStreams.length}/4)
                </button>
              )}
            </>
          )}

          {/* Power Button */}
          <button
            onClick={handlePower}
            className={`border px-3 py-1 rounded flex items-center gap-2 transition-all ${
              isPowered 
                ? 'bg-gray-900 border-gray-700 hover:bg-gray-800' 
                : 'bg-rose-900/20 border-rose-800 hover:bg-rose-900/40'
            }`}
          >
            <Power className={`w-4 h-4 ${isPowered ? 'text-emerald-400' : 'text-rose-500'}`} />
            <span className={`text-xs font-mono font-bold ${isPowered ? 'text-emerald-400' : 'text-rose-500'}`}>
              {isPowered ? 'ONLINE' : 'OFFLINE'}
            </span>
          </button>
        </div>
      </header>

      {/* Emergency Banner */}
      {isPowered && isEmergency && (
        <div className="bg-rose-900/50 border-y border-rose-500 py-2 text-center">
          <div className="text-rose-200 font-mono text-sm font-bold tracking-widest animate-pulse">
            ⚠️ EMERGENCY STOP ACTIVE - TRADING HALTED ⚠️
          </div>
          <button 
            onClick={handleResetEmergency}
            className="mt-1 text-xs text-rose-300 underline hover:text-white"
          >
            Click to reset (manual review required)
          </button>
        </div>
      )}

      {/* Main Grid */}
      <div className={`flex-1 grid gap-2 min-h-0 transition-all duration-500 ${
        showVision && visionStreams.length > 0 
          ? 'grid-cols-12' 
          : 'grid-cols-12'
      } ${isPowered ? '' : 'grayscale opacity-30 pointer-events-none'}`}>
        
        {/* LEFT COLUMN - Controls & Stats */}
        <div className="col-span-2 flex flex-col gap-2 min-h-0">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 gap-2">
            <StatCard 
              label="Balance" 
              value={`$${stats.totalPnl >= 0 ? '+' : ''}${stats.totalPnl.toFixed(2)}`}
              trend={stats.totalPnl >= 0 ? 'up' : 'down'}
            />
            <StatCard 
              label="Daily PnL" 
              value={`$${stats.dailyPnl >= 0 ? '+' : ''}${stats.dailyPnl.toFixed(2)}`}
              trend={stats.dailyPnl >= 0 ? 'up' : 'down'}
            />
            <StatCard 
              label="Win Rate" 
              value={`${stats.winRate.toFixed(1)}%`}
              subValue={`${stats.winningTrades}/${stats.totalTrades}`}
            />
          </div>

          {/* Market Status */}
          <div className="panel p-3">
            <div className="text-[10px] uppercase text-gray-500 mb-2">Market Status</div>
            <div className={`text-lg font-bold font-mono ${regimeColors[regime]}`}>
              {regime}
            </div>
            <div className="text-2xl font-mono font-bold text-white mt-2">
              ${price.toFixed(2)}
            </div>
          </div>

          {/* Manual Trading */}
          {mode === 'MANUAL' && (
            <div className="panel p-3">
              <div className="text-[10px] uppercase text-gray-500 mb-2">Manual Override</div>
              <div className="mb-2">
                <label className="text-[10px] text-gray-600">SIZE</label>
                <input
                  type="number"
                  step="0.001"
                  value={tradeSize}
                  onChange={(e) => setTradeSize(e.target.value)}
                  className="input-field w-full"
                  disabled={!isArmed || isEmergency}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleManualTrade('BUY')}
                  disabled={!isArmed || isEmergency}
                  className="btn-success py-3 text-sm font-bold"
                >
                  BUY
                </button>
                <button
                  onClick={() => handleManualTrade('SELL')}
                  disabled={!isArmed || isEmergency}
                  className="btn-danger py-3 text-sm font-bold"
                >
                  SELL
                </button>
              </div>
            </div>
          )}

          {/* Indicators */}
          <div className="panel p-3 flex-1 overflow-y-auto">
            <div className="text-[10px] uppercase text-gray-500 mb-2">Indicators</div>
            <div className="space-y-1 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-gray-600">RSI(14)</span>
                <span className={indicators.rsi_14 > 70 ? 'text-rose-400' : indicators.rsi_14 < 30 ? 'text-emerald-400' : 'text-gray-300'}>
                  {indicators.rsi_14?.toFixed(2) || '--'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">EMA 21</span>
                <span className="text-blue-400">{indicators.ema_21?.toFixed(2) || '--'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">EMA 55</span>
                <span className="text-green-400">{indicators.ema_55?.toFixed(2) || '--'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Chandelier</span>
                <span className={indicators.chandelier_direction === 'BULL' ? 'text-emerald-400' : 'text-rose-400'}>
                  {indicators.chandelier_direction || '--'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">ATR(14)</span>
                <span className="text-gray-300">{indicators.atr_14?.toFixed(2) || '--'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN - Chart & Vision */}
        <div className="col-span-7 flex flex-col gap-2 min-h-0">
          {/* Vision Grid */}
          {showVision && visionStreams.length > 0 && (
            <div className={`grid gap-2 ${visionStreams.length > 1 ? 'grid-cols-2' : 'grid-cols-1'} h-48`}>
              {visionStreams.map((stream, idx) => (
                <div key={idx} className="relative bg-black rounded border border-gray-800 overflow-hidden">
                  <video
                    ref={el => videoRefs.current[idx] = el}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 left-2 bg-black/70 px-2 py-1 rounded text-xs font-mono">
                    VISION_{idx + 1}
                  </div>
                  <button
                    onClick={() => {
                      masterEngine.removeVisionStream(stream);
                      setVisionStreams([...masterEngine.visionStreams]);
                    }}
                    className="absolute top-2 right-2 bg-rose-600/80 hover:bg-rose-600 p-1 rounded"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Price Chart Placeholder */}
          <div className="panel flex-1 flex items-center justify-center relative">
            <div className="absolute inset-0 grid-bg opacity-30" />
            <div className="text-center">
              <BarChart3 className="w-16 h-16 text-gray-700 mx-auto mb-4" />
              <div className="text-gray-500 font-mono text-sm">Price Chart</div>
              <div className="text-gray-600 text-xs mt-2">{candles.length} candles loaded</div>
              <div className="text-gray-600 text-xs">{activeSymbol} @ 5m</div>
            </div>
            
            {/* Scanline overlay */}
            <div className="absolute inset-0 scanline opacity-20 pointer-events-none" />
          </div>

          {/* Signal Display */}
          {mode === 'AUTO' && (
            <div className="panel p-3">
              <div className="flex justify-between items-center">
                <div className="text-[10px] uppercase text-gray-500">Auto-Trading Status</div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${isArmed ? 'bg-emerald-500 animate-pulse' : 'bg-gray-600'}`} />
                  <span className="text-xs font-mono">{isArmed ? 'SCANNING' : 'STANDBY'}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN - Positions & Logs */}
        <div className="col-span-3 flex flex-col gap-2 min-h-0">
          {/* Active Positions */}
          <div className="panel flex-1 flex flex-col min-h-0">
            <div className="panel-header flex justify-between items-center">
              <span>Active Positions</span>
              <span className="text-xs text-gray-500">{positions.length} open</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {positions.length === 0 ? (
                <div className="text-gray-600 italic text-center py-4 text-sm">No active positions</div>
              ) : (
                positions.map(pos => (
                  <PositionRow 
                    key={pos.id} 
                    position={pos} 
                    onClose={() => handleClosePosition(pos.id)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Recent Trades */}
          <div className="panel h-48 flex flex-col">
            <div className="panel-header">Recent Trades</div>
            <div className="flex-1 overflow-y-auto p-2">
              {trades.slice(0, 5).map(trade => (
                <div key={trade.id} className="flex justify-between text-xs py-1 border-b border-gray-800/50">
                  <span className={trade.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    {trade.signal_type}
                  </span>
                  <span className="text-gray-400">${trade.pnl.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Log Terminal */}
          <div className="h-64">
            <LogTerminal logs={logs} />
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-gray-800 pt-2 flex justify-between items-center text-xs text-gray-600 font-mono">
        <div className="flex gap-4">
          <span>CONNECTION: <span className="text-emerald-500">STABLE</span></span>
          <span>LATENCY: <span className="text-gray-400">24ms</span></span>
          <span>DATA: <span className="text-gray-400">BINANCE</span></span>
        </div>
        <div className="flex gap-4">
          <span>MASTER DECK v1.0</span>
          <span>FERAL MODE: {isArmed ? 'ACTIVE' : 'STANDBY'}</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
