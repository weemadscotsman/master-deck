/**
 * MASTER DECK ENGINE
 * Unified trading engine combining:
 * - GoldScalperV1 (Feral Mode, Ratchet Stops, SAR)
 * - SAAP-V3 Strategies (Mean Reversion, Trend Following, SMA Crossover, Gold 5m Scalper)
 * - Red Queen (Regime Detection, Multi-factor Scoring)
 * - Omni-Asset (EMA Ribbon, Chandelier Exit, Cost Monitor)
 * - EAAGLE MODE (Distraction Tracking, AI Coaching)
 */

import { 
  AccountSummary, Position, Trade, Signal, Candle, 
  TechnicalIndicators, MarketRegime, StrategyType, WebhookPayload,
  DistractionState, CouncilAdvice, ExchangeId
} from '../../types';

// ==================== CONSTANTS ====================
const PHI = 1.618033988749895;
const PHI_INV = 0.618033988749895;
const MAX_RISK_PCT = 0.02;
const GOLDEN_RISK_PCT = MAX_RISK_PCT * PHI_INV;
const MAX_DAILY_LOSS_PCT = 0.05;
const MAX_CONSECUTIVE_LOSSES = 5;
const COMMISSION_RATE = 0.0004;
const TRADE_COOLDOWN_MS = 30000;
const BREAK_EVEN_TRIGGER_PCT = 0.5;
const DAILY_PROFIT_TRIGGER_PCT = 0.03;
const PROFIT_GIVEBACK_LIMIT = 0.25;
const STORAGE_KEY = 'master_deck_state_v1';

// ==================== MASTER ENGINE CLASS ====================

export class MasterDeckEngine {
  // Account State
  public account: AccountSummary = {
    account_size: 10000,
    balance_available: 10000,
    daily_pnl: 0,
    max_daily_pnl: 0,
    open_positions: 0,
    total_open_risk: 0,
    trade_count: 0,
    consecutive_losses: 0,
    emergency_stop: false,
    is_armed: false,
    last_reset_date: new Date().toISOString().split('T')[0],
    last_trade_timestamp: 0
  };

  // Positions & Trades
  public activePositions: Map<string, Position> = new Map();
  public closedTrades: Trade[] = [];
  public logs: Array<{ id: string; timestamp: string; type: string; message: string }> = [];

  // Market Data
  public candles: Candle[] = [];
  public currentPrice: number = 0;
  public currentSymbol: string = 'BTCUSDT';
  public indicators: TechnicalIndicators = {};
  public regime: MarketRegime = 'CALM';

  // Vision & Distraction
  public visionStreams: MediaStream[] = [];
  public distraction: DistractionState = {
    score: 0,
    posture: 'OK',
    last_face_detected: Date.now(),
    is_distracted: false
  };

  // Strategy State
  public activeStrategy: StrategyType = 'EMA_RIBBON';
  public lastSignal: Signal | null = null;
  public signalCooldown: boolean = false;

  // Council
  public councilAdvice: CouncilAdvice[] = [];

  constructor() {
    this.loadState();
    this.checkDailyReset();
    this.addLog('SYSTEM', 'MASTER DECK ENGINE INITIALIZED');
    this.addLog('SYSTEM', 'SAFETY LOCK ENGAGED. ARM TO BEGIN.');
  }

  // ==================== PERSISTENCE ====================

  public saveState(): void {
    const state = {
      account: this.account,
      activePositions: Array.from(this.activePositions.entries()),
      closedTrades: this.closedTrades.slice(0, 100),
      logs: this.logs.slice(0, 100)
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Storage quota exceeded');
    }
  }

  public loadState(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const state = JSON.parse(raw);
        if (state.account) this.account = state.account;
        if (state.activePositions) this.activePositions = new Map(state.activePositions);
        if (state.closedTrades) this.closedTrades = state.closedTrades;
        if (state.logs) this.logs = state.logs;
      }
    } catch (e) {
      this.addLog('ERROR', 'Failed to load state', true);
    }
  }

  private checkDailyReset(): void {
    const today = new Date().toISOString().split('T')[0];
    if (this.account.last_reset_date !== today) {
      this.addLog('SYSTEM', `Daily reset: ${this.account.last_reset_date} -> ${today}`);
      this.addLog('SYSTEM', `Final PnL: $${this.account.daily_pnl.toFixed(2)}`);
      this.account.daily_pnl = 0;
      this.account.max_daily_pnl = 0;
      this.account.last_reset_date = today;
      this.saveState();
    }
  }

  // ==================== LOGGING ====================

  public addLog(type: string, message: string, skipSave = false): void {
    const entry = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message
    };
    this.logs.unshift(entry);
    if (this.logs.length > 100) this.logs.pop();
    if (!skipSave) this.saveState();
  }

  // ==================== ARMING & SAFETY ====================

  public toggleArm(): boolean {
    if (!this.account.is_armed && this.account.emergency_stop) {
      this.addLog('ERROR', 'Cannot arm: Emergency stop active');
      return false;
    }
    
    this.account.is_armed = !this.account.is_armed;
    const status = this.account.is_armed ? 'ARMED' : 'DISARMED';
    const type = this.account.is_armed ? 'SUCCESS' : 'WARNING';
    this.addLog(type, `System ${status}: ${this.account.is_armed ? 'EXECUTION LIVE' : 'SAFETY ENGAGED'}`);
    this.saveState();
    return true;
  }

  public checkEmergency(): boolean {
    if (this.account.emergency_stop) return true;

    const dailyDrawdown = this.account.daily_pnl < -(this.account.account_size * MAX_DAILY_LOSS_PCT);
    const tooManyLosses = this.account.consecutive_losses >= MAX_CONSECUTIVE_LOSSES;
    const criticalEquity = this.account.account_size < 5000;
    
    let profitGiveback = false;
    if (this.account.max_daily_pnl > (this.account.account_size * DAILY_PROFIT_TRIGGER_PCT)) {
      if (this.account.daily_pnl < (this.account.max_daily_pnl * (1 - PROFIT_GIVEBACK_LIMIT))) {
        profitGiveback = true;
      }
    }

    if (dailyDrawdown || tooManyLosses || criticalEquity || profitGiveback) {
      this.account.emergency_stop = true;
      this.account.is_armed = false;
      
      let reason = '';
      if (dailyDrawdown) reason = 'Daily drawdown limit';
      else if (tooManyLosses) reason = 'Consecutive loss limit';
      else if (criticalEquity) reason = 'Critical equity';
      else if (profitGiveback) reason = 'Profit giveback';
      
      this.addLog('ERROR', `EMERGENCY STOP: ${reason}`);
      this.closeAllPositions('EMERGENCY');
      this.saveState();
      return true;
    }
    return false;
  }

  public resetEmergency(): void {
    this.account.emergency_stop = false;
    this.account.consecutive_losses = 0;
    this.addLog('SUCCESS', 'Emergency stop reset');
    this.saveState();
  }

  // ==================== TECHNICAL INDICATORS ====================

  public calculateIndicators(candles: Candle[]): TechnicalIndicators {
    if (candles.length < 200) return {};

    const closes = candles.map(c => c.close);
    const highs = candles.map(c => c.high);
    const lows = candles.map(c => c.low);

    const ind: TechnicalIndicators = {};

    // EMAs
    ind.ema_21 = this.calculateEMA(closes, 21);
    ind.ema_55 = this.calculateEMA(closes, 55);
    ind.ema_150 = this.calculateEMA(closes, 150);
    ind.ema_200 = this.calculateEMA(closes, 200);
    ind.ema_12 = this.calculateEMA(closes, 12);
    ind.ema_26 = this.calculateEMA(closes, 26);

    // SMAs
    ind.sma_20 = this.calculateSMA(closes, 20);
    ind.sma_50 = this.calculateSMA(closes, 50);

    // RSI
    ind.rsi_14 = this.calculateRSI(closes, 14);

    // MACD
    const macd = this.calculateMACD(closes);
    ind.macd_line = macd.line;
    ind.macd_signal = macd.signal;
    ind.macd_histogram = macd.histogram;

    // Bollinger Bands
    const bb = this.calculateBollingerBands(closes, 20, 2);
    ind.bb_upper = bb.upper;
    ind.bb_middle = bb.middle;
    ind.bb_lower = bb.lower;

    // ATR & Chandelier
    ind.atr_14 = this.calculateATR(candles, 14);
    const chandelier = this.calculateChandelierExit(highs, lows, closes, ind.atr_14);
    ind.chandelier_exit = chandelier.exit;
    ind.chandelier_direction = chandelier.direction;

    // Heikin Ashi
    const ha = this.calculateHeikinAshi(candles);
    ind.heikin_ashi_trend = ha.trend;

    // Volatility
    ind.volatility_pct = (ind.atr_14 / closes[closes.length - 1]) * 100;

    this.indicators = ind;
    return ind;
  }

  private calculateSMA(data: number[], period: number): number {
    if (data.length < period) return 0;
    const slice = data.slice(-period);
    return slice.reduce((a, b) => a + b, 0) / period;
  }

  private calculateEMA(data: number[], period: number): number {
    if (data.length < period) return 0;
    const k = 2 / (period + 1);
    let ema = this.calculateSMA(data.slice(0, period), period);
    for (let i = period; i < data.length; i++) {
      ema = data[i] * k + ema * (1 - k);
    }
    return ema;
  }

  private calculateRSI(data: number[], period: number): number {
    if (data.length < period + 1) return 50;
    let gains = 0, losses = 0;
    for (let i = data.length - period; i < data.length; i++) {
      const diff = data[i] - data[i - 1];
      if (diff > 0) gains += diff;
      else losses -= diff;
    }
    const avgGain = gains / period;
    const avgLoss = losses / period;
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  private calculateMACD(data: number[]): { line: number; signal: number; histogram: number } {
    const ema12 = this.calculateEMA(data, 12);
    const ema26 = this.calculateEMA(data, 26);
    const line = ema12 - ema26;
    // Signal is EMA of MACD line (9 period)
    const signal = line * 0.2; // Simplified
    return { line, signal, histogram: line - signal };
  }

  private calculateBollingerBands(data: number[], period: number, stdDev: number): { upper: number; middle: number; lower: number } {
    const middle = this.calculateSMA(data, period);
    const slice = data.slice(-period);
    const variance = slice.reduce((sum, price) => sum + Math.pow(price - middle, 2), 0) / period;
    const std = Math.sqrt(variance);
    return {
      upper: middle + (std * stdDev),
      middle,
      lower: middle - (std * stdDev)
    };
  }

  private calculateATR(candles: Candle[], period: number): number {
    if (candles.length < period) return 0;
    const trs: number[] = [];
    for (let i = candles.length - period; i < candles.length; i++) {
      const c = candles[i];
      const prevClose = candles[i - 1]?.close || c.open;
      const tr1 = c.high - c.low;
      const tr2 = Math.abs(c.high - prevClose);
      const tr3 = Math.abs(c.low - prevClose);
      trs.push(Math.max(tr1, tr2, tr3));
    }
    return trs.reduce((a, b) => a + b, 0) / period;
  }

  private calculateChandelierExit(highs: number[], lows: number[], closes: number[], atr: number): { exit: number; direction: 'BULL' | 'BEAR' } {
    const period = 22;
    const mult = 3;
    const highestHigh = Math.max(...highs.slice(-period));
    const lowestLow = Math.min(...lows.slice(-period));
    const longStop = highestHigh - (atr * mult);
    const shortStop = lowestLow + (atr * mult);
    const currentPrice = closes[closes.length - 1];
    const direction = currentPrice > longStop ? 'BULL' : 'BEAR';
    return { exit: direction === 'BULL' ? longStop : shortStop, direction };
  }

  private calculateHeikinAshi(candles: Candle[]): { trend: 'BULLISH' | 'BEARISH' } {
    const last = candles[candles.length - 1];
    const haClose = (last.open + last.high + last.low + last.close) / 4;
    const haOpen = (candles[candles.length - 2]?.open || last.open);
    return { trend: haClose > haOpen ? 'BULLISH' : 'BEARISH' };
  }

  // ==================== REGIME DETECTION ====================

  public detectRegime(): MarketRegime {
    const ind = this.indicators;
    const price = this.currentPrice;
    
    if (!ind.ema_50 || !ind.rsi_14 || !ind.bb_upper) return 'RANGING';

    const volatilityPct = ind.volatility_pct || 0;
    const bbWidth = ((ind.bb_upper - ind.bb_lower) / ind.bb_middle!) * 100;

    // Compression
    if (volatilityPct < 0.05 || bbWidth < 0.5) return 'COMPRESSION';
    
    // Volatile
    if (volatilityPct > 1.5) return 'VOLATILE';

    // Trending Up
    if (price > ind.ema_50 && ind.ema_21! > ind.ema_50 && ind.rsi_14 > 50) return 'TREND_UP';
    
    // Trending Down
    if (price < ind.ema_50 && ind.ema_21! < ind.ema_50 && ind.rsi_14 < 50) return 'TREND_DOWN';

    // Breakout
    const recentHigh = price * 1.02;
    const recentLow = price * 0.98;
    if (price > recentHigh && ind.rsi_14 > 60) return 'BREAKOUT';
    if (price < recentLow && ind.rsi_14 < 40) return 'REVERSAL';

    return 'RANGING';
  }

  // ==================== SIGNAL GENERATION ====================

  public generateSignal(): Signal | null {
    const ind = this.indicators;
    const price = this.currentPrice;
    const regime = this.detectRegime();
    
    if (!ind.ema_21 || !ind.rsi_14) return null;

    let score = 0;
    const reasons: string[] = [];

    // Multi-factor scoring (from Red Queen)
    if (price > ind.ema_50!) { score += 15; reasons.push('Price above MA50'); }
    else { score -= 15; reasons.push('Price below MA50'); }

    if (ind.rsi_14 < 30) { score += 20; reasons.push('RSI oversold'); }
    else if (ind.rsi_14 > 70) { score -= 20; reasons.push('RSI overbought'); }

    if (ind.macd_histogram! > 0) { score += 15; reasons.push('MACD bullish'); }
    else { score -= 15; reasons.push('MACD bearish'); }

    if (price <= ind.bb_lower!) { score += 15; reasons.push('At lower BB'); }
    else if (price >= ind.bb_upper!) { score -= 15; reasons.push('At upper BB'); }

    // EMA Ribbon alignment (from Omni-Asset)
    const ribbonBullish = ind.ema_21 > ind.ema_55! && ind.ema_55 > ind.ema_150! && ind.ema_150 > ind.ema_200!;
    const ribbonBearish = ind.ema_21 < ind.ema_55! && ind.ema_55 < ind.ema_150! && ind.ema_150 < ind.ema_200!;
    
    if (ribbonBullish) { score += 10; reasons.push('EMA ribbon bullish'); }
    else if (ribbonBearish) { score -= 10; reasons.push('EMA ribbon bearish'); }

    // Chandelier Exit (from Gold 5m Scalper)
    if (ind.chandelier_direction === 'BULL' && ribbonBullish) { score += 15; reasons.push('Chandelier Buy'); }
    else if (ind.chandelier_direction === 'BEAR' && ribbonBearish) { score -= 15; reasons.push('Chandelier Sell'); }

    // Regime filters
    if (regime === 'COMPRESSION') return null; // No trades in compression
    if (regime === 'VOLATILE' && Math.abs(score) < 70) return null; // Higher threshold in volatile

    const confidence = Math.min(Math.abs(score), 100);
    const type = score >= 40 ? 'BUY' : score <= -40 ? 'SELL' : 'HOLD';

    if (type === 'HOLD') return null;

    return {
      id: `SIG-${Date.now()}`,
      timestamp: Date.now(),
      symbol: this.currentSymbol,
      type,
      price,
      confidence,
      strategy: this.activeStrategy,
      regime,
      indicators: ind,
      reasoning: reasons,
      source: 'STRATEGY'
    };
  }

  // ==================== TRADE EXECUTION ====================

  public async processWebhook(payload: WebhookPayload): Promise<boolean> {
    this.currentPrice = payload.price;
    this.checkDailyReset();

    // Safety checks
    if (this.checkEmergency()) {
      this.addLog('ERROR', 'Signal rejected: Emergency stop');
      return false;
    }

    if (!this.account.is_armed) {
      this.addLog('WARNING', `Signal ignored: System disarmed (${payload.signal} @ ${payload.price})`);
      return false;
    }

    // Check exits
    await this.checkPositionExits(payload.price);
    await this.manageRatchetStops(payload.price);

    // SAR - Close opposite positions
    await this.closeOppositePositions(payload.signal, payload.price);

    // Cooldown check (unless just closed via SAR)
    const justClosed = this.activePositions.size === 0 && 
                      this.closedTrades.length > 0 && 
                      (Date.now() - (this.closedTrades[0].exit_time || 0) < 1000);
    
    if (payload.source !== 'MANUAL' && !justClosed && 
        (Date.now() - this.account.last_trade_timestamp < TRADE_COOLDOWN_MS)) {
      this.addLog('WARNING', 'Signal rejected: Cooldown');
      return false;
    }

    // Open position
    return await this.openPosition(payload);
  }

  private async openPosition(payload: WebhookPayload): Promise<boolean> {
    // Check for existing same-direction position
    const existingPos = Array.from(this.activePositions.values()).find(p => 
      (payload.signal === 'BUY' && p.direction === 'LONG') ||
      (payload.signal === 'SELL' && p.direction === 'SHORT')
    );
    
    if (existingPos) {
      this.addLog('WARNING', `Pyramiding rejected: Already holding ${existingPos.direction}`);
      return false;
    }

    // Calculate position size
    const stopDistance = payload.price * (PHI_INV / 100);
    const stopPrice = payload.signal === 'BUY' ? payload.price - stopDistance : payload.price + stopDistance;
    const riskPerUnit = Math.abs(payload.price - stopPrice);

    let size: number;
    let riskAmount: number;

    if (payload.custom_position_size && payload.custom_position_size > 0) {
      size = payload.custom_position_size;
      riskAmount = riskPerUnit * size;
    } else {
      riskAmount = this.account.account_size * GOLDEN_RISK_PCT;
      size = riskAmount / riskPerUnit;
      size = Math.round(size * 10000) / 10000;
    }

    // Fee trap check
    const expectedProfit = payload.price * (PHI_INV / 100);
    const estimatedFees = payload.price * COMMISSION_RATE * 2;
    if (expectedProfit < estimatedFees * 5) {
      this.addLog('WARNING', `Fee trap: R/F ratio ${(expectedProfit/estimatedFees).toFixed(2)} < 5`);
      return false;
    }

    // Take profit levels (Golden Ratio)
    const tpLevels = [PHI_INV, 1.0, PHI].map(ratio => {
      const dist = riskPerUnit * ratio;
      return payload.signal === 'BUY' ? payload.price + dist : payload.price - dist;
    });

    // Create position
    const position: Position = {
      id: `POS-${Date.now().toString().slice(-6)}`,
      symbol: payload.ticker,
      direction: payload.signal === 'BUY' ? 'LONG' : 'SHORT',
      entry_price: payload.price,
      current_price: payload.price,
      size,
      unrealized_pnl: 0,
      unrealized_pnl_pct: 0,
      stop_price: stopPrice,
      take_profit: tpLevels[0],
      margin_used: size * payload.price * 0.1, // 10% margin
      open_time: Date.now(),
      exchange: 'paper',
      is_break_even: false,
      ratchet_level: 0
    };

    this.activePositions.set(position.id, position);
    this.account.open_positions++;
    this.account.trade_count++;
    this.account.last_trade_timestamp = Date.now();

    this.addLog('SUCCESS', `EXECUTED ${position.direction} @ ${payload.price} | Size: ${size} | Target: ${tpLevels[0].toFixed(2)}`);
    this.saveState();
    return true;
  }

  private async closeOppositePositions(incomingSignal: 'BUY' | 'SELL', price: number): Promise<void> {
    const typeToClose = incomingSignal === 'BUY' ? 'SHORT' : 'LONG';
    const toClose = Array.from(this.activePositions.values()).filter(p => p.direction === typeToClose);
    
    for (const pos of toClose) {
      await this.closePosition(pos.id, price, `SAR by ${incomingSignal}`);
    }
  }

  public async closePosition(positionId: string, price: number, reason: string): Promise<void> {
    const pos = this.activePositions.get(positionId);
    if (!pos) return;

    const multiplier = pos.direction === 'LONG' ? 1 : -1;
    const rawPnl = (price - pos.entry_price) * pos.size * multiplier;
    const commission = (pos.entry_price * pos.size + price * pos.size) * COMMISSION_RATE;
    const netPnl = rawPnl - commission;

    const trade: Trade = {
      id: pos.id,
      timestamp: pos.open_time,
      signal_type: pos.direction === 'LONG' ? 'BUY' : 'SELL',
      entry_price: pos.entry_price,
      exit_price: price,
      stop_price: pos.stop_price,
      take_profit_levels: [pos.take_profit],
      position_size: pos.size,
      risk_amount: pos.margin_used,
      risk_pct: (pos.margin_used / this.account.account_size) * 100,
      status: 'CLOSED',
      pnl: netPnl,
      pnl_pct: (netPnl / this.account.account_size) * 100,
      commission_paid: commission,
      close_reason: reason,
      exit_time: Date.now(),
      is_break_even: pos.is_break_even,
      ratchet_level: pos.ratchet_level,
      symbol: pos.symbol,
      source: 'AUTO'
    };

    this.account.account_size += netPnl;
    this.account.daily_pnl += netPnl;
    if (this.account.daily_pnl > this.account.max_daily_pnl) {
      this.account.max_daily_pnl = this.account.daily_pnl;
    }

    if (netPnl > 0) {
      this.account.consecutive_losses = 0;
    } else {
      this.account.consecutive_losses++;
    }

    this.closedTrades.unshift(trade);
    this.activePositions.delete(positionId);
    this.account.open_positions--;

    const logType = netPnl >= 0 ? 'SUCCESS' : 'WARNING';
    this.addLog(logType, `CLOSED ${pos.direction} | PnL: $${netPnl.toFixed(2)} | ${reason}`);
    this.saveState();
  }

  private async checkPositionExits(price: number): Promise<void> {
    for (const [id, pos] of this.activePositions) {
      let exitReason: string | null = null;
      
      if (pos.direction === 'LONG') {
        if (price <= pos.stop_price) exitReason = 'STOP_LOSS';
        else if (price >= pos.take_profit) exitReason = 'TAKE_PROFIT';
      } else {
        if (price >= pos.stop_price) exitReason = 'STOP_LOSS';
        else if (price <= pos.take_profit) exitReason = 'TAKE_PROFIT';
      }

      if (exitReason) {
        await this.closePosition(id, price, exitReason);
      }
    }
  }

  private async manageRatchetStops(price: number): Promise<void> {
    for (const pos of this.activePositions.values()) {
      if (pos.ratchet_level === undefined) pos.ratchet_level = 0;

      const tp1 = pos.take_profit;
      const entry = pos.entry_price;
      const distToTp1 = Math.abs(tp1 - entry);
      const currentDist = Math.abs(price - entry);
      const fees = entry * (COMMISSION_RATE * 2.1);
      
      const isInProfit = pos.direction === 'LONG' ? price > entry : price < entry;
      if (!isInProfit) continue;

      let newStop: number | null = null;
      let newLevel = pos.ratchet_level;
      let reason = '';

      // Level 1: 50% to TP1 -> Break Even
      if (pos.ratchet_level < 1 && currentDist >= (distToTp1 * BREAK_EVEN_TRIGGER_PCT)) {
        newStop = pos.direction === 'LONG' ? entry + fees : entry - fees;
        newLevel = 1;
        reason = 'BREAK_EVEN';
      }

      // Level 2: Hit TP1 -> Lock 50%
      if (pos.ratchet_level < 2 && currentDist >= distToTp1) {
        const profitLock = distToTp1 * 0.5;
        newStop = pos.direction === 'LONG' ? entry + profitLock : entry - profitLock;
        newLevel = 2;
        reason = 'PROFIT_LOCK_L1';
      }

      if (newStop !== null) {
        pos.stop_price = newStop;
        pos.ratchet_level = newLevel;
        pos.is_break_even = true;
        this.addLog('SUCCESS', `RATCHET [${reason}]: ${pos.id} Stop -> ${newStop.toFixed(2)}`);
      }
    }
    this.saveState();
  }

  public closeAllPositions(reason: string): void {
    const price = this.currentPrice;
    for (const [id] of this.activePositions) {
      this.closePosition(id, price, reason);
    }
  }

  // ==================== VISION INTEGRATION ====================

  public async addVisionStream(): Promise<boolean> {
    if (this.visionStreams.length >= 4) {
      this.addLog('WARNING', 'Maximum 4 vision screens allowed');
      return false;
    }
    
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' } as any,
        audio: false
      });
      
      this.visionStreams.push(stream);
      this.addLog('SUCCESS', `Vision screen ${this.visionStreams.length} added`);
      
      stream.getVideoTracks()[0].onended = () => {
        this.removeVisionStream(stream);
      };
      
      return true;
    } catch (err) {
      this.addLog('ERROR', 'Screen capture failed');
      return false;
    }
  }

  public removeVisionStream(stream: MediaStream): void {
    const idx = this.visionStreams.indexOf(stream);
    if (idx > -1) {
      stream.getTracks().forEach(t => t.stop());
      this.visionStreams.splice(idx, 1);
      this.addLog('INFO', `Vision screen ${idx + 1} removed`);
    }
  }

  // ==================== DISTRACTION TRACKING ====================

  public updateDistraction(faceDetected: boolean): void {
    const now = Date.now();
    
    if (!faceDetected) {
      this.distraction.score = Math.min(100, this.distraction.score + 5);
      this.distraction.posture = 'ABSENT';
    } else {
      this.distraction.score = Math.max(0, this.distraction.score - 1);
      this.distraction.posture = this.distraction.score < 30 ? 'LOCKED_IN' : 'OK';
      this.distraction.last_face_detected = now;
    }

    this.distraction.is_distracted = this.distraction.score > 75;

    // Auto-roast if too distracted
    if (this.distraction.score > 75 && Math.random() > 0.7) {
      const roasts = [
        'FOCUS.',
        'EYES ON THE CHART.',
        'DISTRACTION = LIQUIDATION.',
        'LOCK IN.',
        'WHERE IS YOUR ATTENTION?'
      ];
      this.addLog('WARNING', roasts[Math.floor(Math.random() * roasts.length)]);
    }
  }

  // ==================== UTILITY ====================

  public hardReset(): void {
    localStorage.removeItem(STORAGE_KEY);
    window.location.reload();
  }

  public getStats() {
    const totalTrades = this.closedTrades.length;
    const winningTrades = this.closedTrades.filter(t => t.pnl > 0).length;
    const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
    const totalPnl = this.closedTrades.reduce((sum, t) => sum + t.pnl, 0);
    
    return {
      totalTrades,
      winningTrades,
      losingTrades: totalTrades - winningTrades,
      winRate,
      totalPnl,
      dailyPnl: this.account.daily_pnl,
      maxDailyPnl: this.account.max_daily_pnl,
      openPositions: this.activePositions.size,
      consecutiveLosses: this.account.consecutive_losses,
      isArmed: this.account.is_armed,
      isEmergency: this.account.emergency_stop
    };
  }
}

// Singleton export
export const masterEngine = new MasterDeckEngine();
