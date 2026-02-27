/**
 * MASTER TRADING DECK - Unified Types
 * Consolidates all tools from: Gold Scalper, SAAP-V3, Red Queen, Omni-Asset, EAAGLE MODE
 */

// ==================== CORE TRADING TYPES ====================

export type SignalType = 'BUY' | 'SELL' | 'HOLD' | 'ADD_LONG' | 'ADD_SHORT' | 'EXIT_LONG' | 'EXIT_SHORT';
export type TradeDirection = 'LONG' | 'SHORT' | 'FLAT';
export type OrderType = 'MARKET' | 'LIMIT' | 'STOP';
export type MarketRegime = 
  | 'CALM' 
  | 'TREND_UP' 
  | 'TREND_DOWN' 
  | 'VOLATILE' 
  | 'CRASH' 
  | 'COMPRESSION' 
  | 'RANGING' 
  | 'BREAKOUT' 
  | 'REVERSAL';
export type ExchangeId = 'binance' | 'kraken' | 'mexc' | 'coinbase' | 'bybit' | 'paper';
export type AssetClass = 'CRYPTO' | 'FOREX' | 'STOCKS' | 'COMMODITIES';
export type TradingMode = 'OFF' | 'MANUAL' | 'AUTO' | 'VISION' | 'PAPER';
export type SystemStatus = 'OFFLINE' | 'INITIALIZING' | 'ONLINE' | 'ARMED' | 'EMERGENCY';
export type VisionMode = 'NATIVE' | 'LLM' | 'OFF';

// ==================== ACCOUNT & POSITION ====================

export interface AccountSummary {
  account_size: number;
  balance_available: number;
  daily_pnl: number;
  max_daily_pnl: number;
  open_positions: number;
  total_open_risk: number;
  trade_count: number;
  consecutive_losses: number;
  emergency_stop: boolean;
  is_armed: boolean;
  last_reset_date: string;
  last_trade_timestamp: number;
}

export interface Position {
  id: string;
  symbol: string;
  direction: TradeDirection;
  entry_price: number;
  current_price: number;
  size: number;
  leverage?: number;
  unrealized_pnl: number;
  unrealized_pnl_pct: number;
  stop_price: number;
  take_profit: number;
  margin_used: number;
  open_time: number;
  exchange: ExchangeId;
  is_break_even: boolean;
  ratchet_level: number;
}

export interface Trade {
  id: string;
  exchange_order_id?: string;
  timestamp: number;
  signal_type: SignalType;
  entry_price: number;
  exit_price?: number;
  stop_price: number;
  take_profit_levels: number[];
  position_size: number;
  risk_amount: number;
  risk_pct: number;
  status: 'OPEN' | 'PENDING' | 'CLOSED';
  pnl: number;
  pnl_pct: number;
  commission_paid: number;
  close_reason?: string;
  exit_time?: number;
  is_break_even: boolean;
  ratchet_level?: number;
  symbol: string;
  source: 'MANUAL' | 'AUTO' | 'VISION' | 'STRATEGY';
}

// ==================== MARKET DATA ====================

export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketState {
  symbol: string;
  price: number;
  bid: number;
  ask: number;
  spread: number;
  change_24h: number;
  change_24h_pct: number;
  volume_24h: number;
  high_24h: number;
  low_24h: number;
  regime: MarketRegime;
  candles: Candle[];
}

export interface TechnicalIndicators {
  // Moving Averages
  sma_20?: number;
  sma_50?: number;
  ema_12?: number;
  ema_21?: number;
  ema_26?: number;
  ema_55?: number;
  ema_150?: number;
  ema_200?: number;
  
  // Momentum
  rsi_14?: number;
  macd_line?: number;
  macd_signal?: number;
  macd_histogram?: number;
  
  // Volatility
  bb_upper?: number;
  bb_middle?: number;
  bb_lower?: number;
  atr_14?: number;
  volatility_pct?: number;
  
  // Scalping Indicators
  chandelier_exit?: number;
  chandelier_direction?: 'BULL' | 'BEAR';
  heikin_ashi_open?: number;
  heikin_ashi_close?: number;
  heikin_ashi_trend?: 'BULLISH' | 'BEARISH';
  oscillator_bias?: number;
}

// ==================== SIGNALS & STRATEGY ====================

export type StrategyType = 'MEAN_REVERSION' | 'TREND_FOLLOWING' | 'SMA_CROSSOVER' | 'GOLD_5M_SCALPER' | 'EMA_RIBBON';

export interface Signal {
  id: string;
  timestamp: number;
  symbol: string;
  type: SignalType;
  price: number;
  confidence: number;
  strategy: StrategyType;
  regime: MarketRegime;
  indicators: TechnicalIndicators;
  reasoning: string[];
  source: 'MANUAL' | 'AUTO' | 'VISION' | 'STRATEGY';
}

export interface StrategyConfig {
  id: StrategyType;
  name: string;
  description: string;
  enabled: boolean;
  parameters: Record<string, number | boolean | string>;
  timeframes: string[];
  asset_classes: AssetClass[];
}

// ==================== EXCHANGE ====================

export interface ExchangeConfig {
  id: ExchangeId;
  name: string;
  apiKey?: string;
  apiSecret?: string;
  isConnected: boolean;
  supports_futures: boolean;
  supports_spot: boolean;
  testnet: boolean;
  fees: {
    maker: number;
    taker: number;
  };
}

export interface ExchangeQuote {
  exchange: ExchangeId;
  symbol: string;
  price: number;
  bid: number;
  ask: number;
  spread_pct: number;
  slippage_pct: number;
  fee_pct: number;
  total_cost: number;
  latency_ms: number;
}

// ==================== VISION & AI ====================

export interface VisionStream {
  id: string;
  label: string;
  stream: MediaStream;
  is_active: boolean;
  last_signal?: Signal;
  confidence_threshold: number;
  mode: VisionMode;
}

export interface VisionAnalysis {
  timestamp: number;
  green_score: number;
  red_score: number;
  dominant_color: 'GREEN' | 'RED' | 'NEUTRAL';
  confidence: number;
  pattern_detected?: string;
  llm_response?: string;
}

export interface AIDecision {
  id: string;
  timestamp: number;
  type: 'ANALYSIS' | 'SIGNAL' | 'RISK_ALERT' | 'COACHING';
  message: string;
  confidence: number;
  context: Record<string, any>;
}

// ==================== LOGGING & EVENTS ====================

export type LogType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'SYSTEM' | 'NETWORK' | 'TRADE' | 'SIGNAL';

export interface LogEntry {
  id: string;
  timestamp: string;
  type: LogType;
  message: string;
  metadata?: Record<string, any>;
}

export interface SystemEvent {
  id: string;
  timestamp: number;
  category: 'TRADE' | 'RISK' | 'SYSTEM' | 'MARKET' | 'EXCHANGE';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  description: string;
  acknowledged: boolean;
}

// ==================== DASHBOARD STATE ====================

export interface DashboardState {
  system_status: SystemStatus;
  trading_mode: TradingMode;
  active_symbol: string;
  active_timeframe: string;
  selected_exchange: ExchangeId;
  market_type: 'SPOT' | 'FUTURES';
  leverage: number;
  show_vision: boolean;
  show_cost_monitor: boolean;
  show_ai_panel: boolean;
  sidebar_collapsed: boolean;
}

// ==================== CONFIGURATION ====================

export interface MasterDeckConfig {
  // Risk Management
  max_risk_pct: number;
  max_daily_loss_pct: number;
  max_consecutive_losses: number;
  profit_protection_enabled: boolean;
  profit_giveback_limit: number;
  
  // Trading
  default_trade_size: number;
  max_position_size: number;
  cooldown_ms: number;
  sar_enabled: boolean;
  ratchet_stops_enabled: boolean;
  
  // Golden Ratio
  phi: number;
  phi_inv: number;
  
  // API
  exchanges: ExchangeConfig[];
  gemini_api_key?: string;
  ollama_url?: string;
  
  // UI
  theme: 'DARK' | 'LIGHT' | 'CYBERPUNK';
  chart_library: 'RECHARTS' | 'TRADINGVIEW' | 'LIGHTWEIGHT';
  sound_enabled: boolean;
  notifications_enabled: boolean;
}

// ==================== DISTRACTION TRACKING (from EAAGLE MODE) ====================

export interface DistractionState {
  score: number;
  posture: 'OK' | 'ABSENT' | 'LOCKED_IN';
  last_face_detected: number;
  is_distracted: boolean;
}

// ==================== ROYAL COUNCIL (from Lambo Upgrade) ====================

export type CouncilMember = 'ARCANE' | 'SPARKS' | 'CIPHER' | 'NEXUS' | 'KING_KIMI';

export interface CouncilAdvice {
  member: CouncilMember;
  advice: string;
  confidence: number;
  verdict: 'EXECUTE' | 'CAUTION' | 'ABORT';
}

// ==================== WEBHOOK ====================

export interface WebhookPayload {
  timestamp: string;
  ticker: string;
  price: number;
  signal: 'BUY' | 'SELL';
  comment?: string;
  source: 'MANUAL' | 'VISION' | 'STRATEGY' | 'WEBHOOK';
  confidence?: number;
  custom_position_size?: number;
}
