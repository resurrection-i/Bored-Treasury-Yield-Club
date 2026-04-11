/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Cloud, 
  LayoutDashboard, 
  Wallet, 
  LineChart, 
  History, 
  Bell, 
  Settings, 
  TrendingUp, 
  AlertTriangle, 
  Zap, 
  ChevronDown, 
  Sparkles, 
  Building2, 
  Star, 
  CheckCircle2, 
  ShieldCheck, 
  ArrowRight,
  ArrowUpRight,
  RefreshCw,
  PauseCircle,
  FileText,
  ArrowUpRightFromSquare
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';

// --- Mock Data ---
const yieldData = [
  { name: '1', apy: 10.2 }, { name: '2', apy: 10.5 }, { name: '3', apy: 10.1 },
  { name: '4', apy: 10.8 }, { name: '5', apy: 11.2 }, { name: '6', apy: 11.0 },
  { name: '7', apy: 11.5 }, { name: '8', apy: 11.4 }, { name: '9', apy: 11.8 },
  { name: '10', apy: 11.6 }, { name: '11', apy: 12.1 }, { name: '12', apy: 11.85 },
];

const historyData = [
  {
    type: 'strategy',
    title: 'Yield Strategy Rebalanced',
    desc: 'System moved 450,000 USDC liquidity from Aave V3 to Stargate Finance to optimize yield efficiency by 2.4% APY.',
    time: 'Oct 24, 14:20 UTC',
    fee: '0.0042 ETH',
    icon: RefreshCw,
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20'
  },
  {
    type: 'governance',
    title: 'oSnap Proposal #42 Published',
    desc: 'A new optimistic governance proposal for monthly operating expenses has been broadcast. View details on Snapshot.',
    time: 'Oct 23, 09:12 UTC',
    fee: '0.0018 ETH',
    icon: FileText,
    color: 'text-secondary',
    bg: 'bg-secondary-container/20',
    border: 'border-secondary/20'
  },
  {
    type: 'security',
    title: 'Emergency Threshold Alert',
    desc: 'Asset \'LDO\' dropped below safety threshold (12% depth). Automatically triggered 25% liquidation to prevent cascading slippage.',
    time: 'Oct 22, 18:45 UTC',
    fee: '0.0089 ETH',
    icon: ArrowUpRightFromSquare,
    color: 'text-tertiary',
    bg: 'bg-tertiary-container/20',
    border: 'border-tertiary/20'
  }
];

// --- Components ---

const BackgroundBlobs = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-gradient-to-br from-purple-50 via-teal-50 to-orange-50">
    <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] rounded-full bg-tertiary-container/30 blur-[120px] animate-blob"></div>
    <div className="absolute bottom-[-5%] right-[-5%] w-[500px] h-[500px] rounded-full bg-primary-container/30 blur-[100px] animate-blob" style={{ animationDelay: '2s' }}></div>
    <div className="absolute top-[30%] left-[20%] w-[400px] h-[400px] rounded-full bg-secondary-container/20 blur-[110px] animate-blob" style={{ animationDelay: '4s' }}></div>
  </div>
);

const NavBar = ({ activeTab, setActiveTab }: { activeTab: string, setActiveTab: (t: string) => void }) => {
  const [walletConnected, setWalletConnected] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center px-8 py-3 bg-white/40 backdrop-blur-xl rounded-full mt-4 mx-auto w-[95%] max-w-7xl border border-white/50 shadow-[0_20px_50px_rgba(0,103,93,0.08)]">
      <div className="flex items-center gap-8">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-on-primary shadow-sm">
            <Cloud size={18} fill="currentColor" />
          </div>
          <span className="text-xl font-extrabold tracking-tighter text-slate-900">Aurora Treasury</span>
        </div>
        <div className="hidden md:flex items-center gap-6 font-medium text-[11px] tracking-widest">
          {['Dashboard', 'Strategy', 'Assets', 'History'].map((tab) => (
            <button 
              key={tab}
              onClick={() => setActiveTab(tab.toLowerCase())}
              className={`uppercase transition-all duration-300 hover:scale-105 ${
                activeTab === tab.toLowerCase() 
                  ? 'text-primary font-bold border-b-2 border-primary pb-1' 
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-4 text-on-surface-variant mr-2">
          <Bell size={20} className="cursor-pointer hover:text-primary transition-colors" />
          <Settings size={20} className="cursor-pointer hover:text-primary transition-colors" />
        </div>
        <button 
          onClick={() => setWalletConnected(!walletConnected)}
          className="bg-gradient-to-r from-primary to-primary-dim text-white px-6 py-2.5 rounded-full font-bold text-sm hover:scale-105 active:scale-95 transition-all shadow-lg shadow-primary/20"
        >
          {walletConnected ? '0x12...4F8a' : 'Connect Wallet'}
        </button>
      </div>
    </nav>
  );
};

const LiFiWidget = () => {
  const [executing, setExecuting] = useState(false);

  return (
    <div className="glass-panel p-8 rounded-3xl relative overflow-hidden group">
      {/* Subtle LiFi branding background */}
      <div className="absolute -right-10 -top-10 w-40 h-40 bg-purple-500/5 rounded-full blur-2xl group-hover:bg-purple-500/10 transition-colors"></div>
      
      <div className="flex justify-between items-start mb-8 relative z-10">
        <div>
          <h3 className="text-2xl font-extrabold text-slate-900">Cross-Chain Yield Builder</h3>
          <p className="text-sm text-on-surface-variant font-medium mt-1">Route liquidity across chains for optimal APY.</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-white/50 rounded-full border border-white/60">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">Powered by</span>
          <span className="text-sm font-black text-purple-700 tracking-tighter">LI.FI</span>
        </div>
      </div>

      <div className="space-y-4 relative z-10">
        {/* Source */}
        <div className="bg-surface-container-lowest/60 rounded-2xl p-4 border border-white/50 hover:border-primary/30 transition-colors">
          <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-2 block">From (Source)</label>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-600 text-xs">ARB</div>
              <span className="font-bold text-slate-900">Arbitrum USDC</span>
            </div>
            <div className="text-right">
              <input type="text" defaultValue="50,000" className="bg-transparent text-right font-bold text-lg text-slate-900 w-24 outline-none" />
              <p className="text-[10px] text-on-surface-variant font-medium">Balance: 124,500 USDC</p>
            </div>
          </div>
        </div>

        {/* Arrow */}
        <div className="flex justify-center -my-2 relative z-20">
          <div className="w-8 h-8 rounded-full bg-white border border-surface-container-high flex items-center justify-center shadow-sm text-slate-400">
            <ArrowRight size={16} />
          </div>
        </div>

        {/* Destination */}
        <div className="bg-surface-container-lowest/60 rounded-2xl p-4 border border-white/50 hover:border-primary/30 transition-colors">
          <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-2 block">To (Target Yield Vault)</label>
          <div className="flex items-center justify-between cursor-pointer">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center font-bold text-red-600 text-xs">OP</div>
              <div>
                <span className="font-bold text-slate-900 block">Aave V3 Supply</span>
                <span className="text-[10px] text-on-surface-variant font-medium">Optimism Network</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-right">
                <span className="text-primary font-extrabold block">8.42% APY</span>
                <span className="text-[10px] text-on-surface-variant uppercase tracking-widest">Est. Yield</span>
              </div>
              <ChevronDown size={16} className="text-slate-400" />
            </div>
          </div>
        </div>

        {/* Routing Info */}
        <div className="px-2 py-3 flex justify-between items-center text-xs font-medium text-on-surface-variant">
          <span className="flex items-center gap-1"><Sparkles size={12} className="text-purple-500"/> Best Route Found via LI.FI</span>
          <span>Est. Gas: $0.45 • Time: ~2m</span>
        </div>

        <button 
          onClick={() => {
            setExecuting(true);
            setTimeout(() => setExecuting(false), 2000);
          }}
          className="w-full py-4 bg-gradient-to-r from-primary to-primary-dim text-white font-extrabold rounded-2xl shadow-[0_10px_30px_rgba(0,103,93,0.3)] hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          {executing ? 'Executing...' : 'Execute Cross-Chain Strategy'}
          {!executing && <ArrowUpRight size={18} />}
        </button>
      </div>
    </div>
  );
};

const DashboardView = () => {
  const [initializing, setInitializing] = useState(false);
  const [payloadReady, setPayloadReady] = useState(false);

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
    {/* Top Stats */}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="glass-panel p-8 rounded-3xl flex flex-col justify-center">
        <p className="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold mb-2">Total Treasury Assets</p>
        <h2 className="text-4xl font-extrabold text-slate-900">$1,250,000.00</h2>
        <div className="mt-4 flex items-center gap-2 text-primary font-bold text-sm">
          <TrendingUp size={16} />
          <span>+2.4% vs last month</span>
        </div>
      </div>
      <div className="glass-panel p-8 rounded-3xl border-l-4 border-secondary">
        <p className="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold mb-2">Idle Funds</p>
        <h2 className="text-4xl font-extrabold text-secondary">$500,000.00</h2>
        <p className="mt-4 text-secondary-dim font-bold text-sm flex items-center gap-2">
          <AlertTriangle size={16} />
          0% yield - Inactive
        </p>
      </div>
      <div className="glass-panel p-8 rounded-3xl border-l-4 border-primary">
        <p className="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold mb-2">Yielding Funds</p>
        <h2 className="text-4xl font-extrabold text-primary">$750,000.00</h2>
        <p className="mt-4 text-primary-dim font-bold text-sm flex items-center gap-2">
          <Zap size={16} />
          Active Allocation
        </p>
      </div>
    </div>

    <div className="grid grid-cols-1 xl:grid-cols-12 gap-10">
      {/* Left Column: LiFi Builder */}
      <div className="xl:col-span-7">
        <LiFiWidget />
      </div>

      {/* Right Column: Execution Pipeline */}
      <div className="xl:col-span-5">
        <div className="glass-panel p-8 rounded-3xl h-full">
          <h3 className="text-2xl font-extrabold mb-8 text-slate-900">Execution Pipeline</h3>
          <div className="relative">
            <div className="absolute left-6 top-8 bottom-8 w-px bg-surface-container-high"></div>
            
            {/* Step 1 */}
            <div className="relative flex gap-6 mb-10 group">
              <div className="z-10 w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                <FileText size={20} />
              </div>
              <div className="flex-1 pt-1">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-extrabold text-slate-900">1. Generate oSnap</h4>
                  <span className="px-3 py-1 bg-primary/10 text-primary text-[10px] font-bold rounded-full uppercase tracking-widest">Current</span>
                </div>
                <p className="text-sm text-on-surface-variant font-medium mb-4">Drafting transaction payload for optimistic execution.</p>
                <button 
                  onClick={() => {
                    setInitializing(true);
                    setTimeout(() => {
                      setInitializing(false);
                      setPayloadReady(true);
                    }, 1500);
                  }}
                  disabled={payloadReady || initializing}
                  className={`px-5 py-2 border font-bold rounded-xl text-sm transition-colors shadow-sm ${
                    payloadReady 
                      ? 'bg-green-50 text-green-700 border-green-200' 
                      : 'bg-white border-surface-container-high text-slate-700 hover:bg-surface-container-lowest'
                  }`}
                >
                  {initializing ? 'Initializing...' : payloadReady ? 'Payload Ready' : 'Initialize Payload'}
                </button>
              </div>
            </div>

            {/* Step 2 */}
            <div className="relative flex gap-6 mb-10 opacity-50 grayscale">
              <div className="z-10 w-12 h-12 rounded-full bg-surface-container-highest text-on-surface-variant flex items-center justify-center">
                <CheckCircle2 size={20} />
              </div>
              <div className="flex-1 pt-1">
                <h4 className="font-bold text-slate-900 mb-1">2. Snapshot Vote</h4>
                <p className="text-sm text-on-surface-variant font-medium">Community voting period (Requires 24h window).</p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="relative flex gap-6 opacity-50 grayscale">
              <div className="z-10 w-12 h-12 rounded-full bg-surface-container-highest text-on-surface-variant flex items-center justify-center">
                <ShieldCheck size={20} />
              </div>
              <div className="flex-1 pt-1">
                <h4 className="font-bold text-slate-900 mb-1">3. Trustless Execution</h4>
                <p className="text-sm text-on-surface-variant font-medium">Funds autonomously deployed to target protocol.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
};

const StrategyView = () => {
  const [depositing, setDepositing] = useState<number | null>(null);

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
      <div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 mb-3">Vault Strategies</h1>
        <p className="text-on-surface-variant font-medium max-w-2xl">Automated cross-chain yield strategies managed by oSnap and LI.FI routing.</p>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[
        { name: 'Stablecoin Optimizer', risk: 'Low Risk', apy: '8.5%', tvl: '$2.4M', protocols: ['Aave', 'Curve'], color: 'bg-blue-500' },
        { name: 'ETH Maximizer', risk: 'Medium Risk', apy: '12.4%', tvl: '$5.1M', protocols: ['Lido', 'Pendle'], color: 'bg-purple-500' },
        { name: 'Delta-Neutral Farming', risk: 'High Risk', apy: '24.2%', tvl: '$840K', protocols: ['GMX', 'Uniswap'], color: 'bg-orange-500' }
      ].map((strat, i) => (
        <div key={i} className="glass-panel p-8 rounded-3xl relative overflow-hidden group hover:scale-[1.02] transition-all cursor-pointer">
          <div className={`absolute top-0 right-0 w-32 h-32 ${strat.color}/5 rounded-full -mr-16 -mt-16 group-hover:${strat.color}/10 transition-colors`}></div>
          <div className="flex justify-between items-start mb-6">
            <div className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-widest ${strat.risk === 'Low Risk' ? 'bg-green-100 text-green-700' : strat.risk === 'Medium Risk' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
              {strat.risk}
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-primary block">{strat.apy}</span>
              <span className="text-[10px] text-on-surface-variant uppercase tracking-widest">Est. APY</span>
            </div>
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">{strat.name}</h3>
          <div className="flex gap-2 mb-6">
            {strat.protocols.map(p => (
              <span key={p} className="text-xs font-bold text-slate-600 bg-surface-container-high px-2 py-1 rounded-md">{p}</span>
            ))}
          </div>
          <div className="flex justify-between items-center pt-4 border-t border-surface-container-highest">
            <div>
              <span className="text-[10px] text-on-surface-variant uppercase tracking-widest block">TVL</span>
              <span className="font-bold text-slate-900">{strat.tvl}</span>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setDepositing(i);
                setTimeout(() => setDepositing(null), 2000);
              }}
              className="px-4 py-2 bg-slate-900 text-white text-sm font-bold rounded-xl hover:bg-primary transition-colors w-24 flex justify-center"
            >
              {depositing === i ? '...' : 'Deposit'}
            </button>
          </div>
        </div>
      ))}
    </div>
    </div>
  );
};

const AssetsView = () => {
  const [timeframe, setTimeframe] = useState('30D');
  const [optimizing, setOptimizing] = useState(false);

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
      <div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 mb-3">Asset Intelligence</h1>
        <p className="text-on-surface-variant font-medium max-w-2xl">Deep dive into portfolio performance and protocol yields with automated management.</p>
      </div>
    </div>

    {/* Core Positions */}
    <section>
      <div className="flex items-center justify-between mb-6 px-2">
        <h3 className="text-2xl font-extrabold text-slate-900">Core Positions</h3>
        <span className="text-sm text-primary font-bold flex items-center gap-1 cursor-pointer hover:underline">View All <ArrowRight size={16}/></span>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[
          { name: 'USDC', desc: 'USD Coin', bal: '42,000.00', venue: 'Stargate', pnl: '+$12.40', color: 'bg-blue-500', icon: 'M' },
          { name: 'ETH', desc: 'Ethereum', bal: '12.50', venue: 'Lido Finance', pnl: '+$8.12', color: 'bg-purple-500', icon: 'E' },
          { name: 'WBTC', desc: 'Wrapped Bitcoin', bal: '0.45', venue: 'Aave V3', pnl: '-$4.20', color: 'bg-orange-500', icon: 'B', isLoss: true }
        ].map((asset, i) => (
          <div key={i} className="glass-panel p-8 rounded-3xl relative overflow-hidden group hover:scale-[1.02] transition-all cursor-pointer">
            <div className={`absolute top-0 right-0 w-32 h-32 ${asset.color}/5 rounded-full -mr-16 -mt-16 group-hover:${asset.color}/10 transition-colors`}></div>
            <div className="flex items-center gap-4 mb-8">
              <div className={`w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-inner text-xl font-black ${asset.color.replace('bg-', 'text-')}`}>
                {asset.icon}
              </div>
              <div>
                <h4 className="font-bold text-lg text-slate-900">{asset.name}</h4>
                <p className="text-xs text-on-surface-variant font-medium">{asset.desc}</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <p className="text-on-surface-variant text-sm font-medium">Balance</p>
                <p className="font-extrabold text-xl text-slate-900">{asset.bal}</p>
              </div>
              <div className="flex justify-between items-center">
                <p className="text-on-surface-variant text-sm font-medium">Yield Venue</p>
                <div className="bg-surface-container-high px-3 py-1 rounded-full text-xs font-bold text-slate-700">{asset.venue}</div>
              </div>
              <div className="flex justify-between items-center">
                <p className="text-on-surface-variant text-sm font-medium">24h PnL</p>
                <p className={`font-bold ${asset.isLoss ? 'text-error' : 'text-primary'}`}>{asset.pnl}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>

    {/* Charts & Status */}
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
      <div className="xl:col-span-3 glass-panel p-8 rounded-3xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">Yield Performance</h3>
            <p className="text-on-surface-variant text-xs font-medium mt-1">Portfolio APY over 30 days</p>
          </div>
          <div className="flex bg-surface-container-low p-1 rounded-xl">
            <button 
              onClick={() => setTimeframe('30D')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${timeframe === '30D' ? 'bg-white shadow-sm text-slate-900' : 'text-on-surface-variant hover:text-slate-900'}`}
            >
              30D
            </button>
            <button 
              onClick={() => setTimeframe('90D')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${timeframe === '90D' ? 'bg-white shadow-sm text-slate-900' : 'text-on-surface-variant hover:text-slate-900'}`}
            >
              90D
            </button>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={yieldData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorApy" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00675d" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#00675d" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e9eb" />
              <Tooltip 
                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}
                itemStyle={{ color: '#00675d', fontWeight: 'bold' }}
                formatter={(value: number) => [`${value}%`, 'APY']}
                labelStyle={{ display: 'none' }}
              />
              <Area type="monotone" dataKey="apy" stroke="#00675d" strokeWidth={3} fillOpacity={1} fill="url(#colorApy)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="xl:col-span-2 glass-panel p-8 rounded-3xl">
        <h3 className="text-xl font-extrabold mb-8 text-slate-900">Yield Status</h3>
        <div className="space-y-6">
          {[
            { name: 'DAI Optimizer', desc: 'Auto-compound', status: 'Optimized', icon: Zap, color: 'text-primary', bg: 'bg-primary/10', badge: 'bg-primary-container/30 text-primary-dim' },
            { name: 'LINK Staking', desc: 'Chainlink Pool', status: 'Rebalancing', icon: RefreshCw, color: 'text-secondary', bg: 'bg-secondary-container/30', badge: 'bg-secondary-container/50 text-secondary-dim' },
            { name: 'Idle Balances', desc: 'Unallocated Capital', status: 'Idle', icon: PauseCircle, color: 'text-slate-500', bg: 'bg-surface-container-high', badge: 'bg-surface-container-highest text-slate-600' }
          ].map((item, i) => (
            <div key={i} className="flex items-center justify-between group cursor-pointer">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full ${item.bg} flex items-center justify-center`}>
                  <item.icon size={18} className={item.color} />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{item.name}</p>
                  <p className="text-[10px] text-on-surface-variant font-medium">{item.desc}</p>
                </div>
              </div>
              <span className={`px-2 py-1 ${item.badge} text-[10px] font-extrabold rounded uppercase tracking-widest`}>{item.status}</span>
            </div>
          ))}
        </div>
        <div className="mt-10">
          <button 
            onClick={() => {
              setOptimizing(true);
              setTimeout(() => setOptimizing(false), 2000);
            }}
            className="w-full py-4 rounded-2xl bg-white/50 border border-white/60 text-sm font-bold text-slate-700 hover:bg-primary hover:text-white hover:border-primary transition-all shadow-sm"
          >
            {optimizing ? 'Optimizing...' : 'Optimize All Assets'}
          </button>
        </div>
      </div>
    </div>
    </div>
  );
};

const HistoryView = () => {
  const [loading, setLoading] = useState(false);

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-4xl mx-auto">
    <header className="mb-12 text-center">
      <h1 className="text-5xl font-extrabold tracking-tight text-slate-900 mb-3">Execution History</h1>
      <p className="text-lg font-medium text-on-surface-variant">A complete trustless log of all treasury operations.</p>
    </header>

    <div className="space-y-8 relative">
      {/* Timeline Line */}
      <div className="absolute left-10 top-4 bottom-4 w-px bg-gradient-to-b from-primary/30 via-slate-300 to-transparent"></div>
      
      {historyData.map((item, i) => (
        <div key={i} className="relative pl-20 group">
          <div className={`absolute left-8 top-12 -translate-x-1/2 w-4 h-4 rounded-full ${item.color.replace('text-', 'bg-')} border-4 border-white shadow-sm z-20 group-hover:scale-125 transition-transform`}></div>
          <div className="glass-panel p-8 rounded-3xl shadow-sm hover:shadow-xl transition-all duration-500">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <item.icon size={20} className={item.color} />
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">{item.title}</h3>
                </div>
                <p className="text-on-surface-variant font-medium leading-relaxed">{item.desc}</p>
                <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-bold uppercase tracking-widest text-slate-500">
                  <span>{item.time}</span>
                  <span>{item.fee}</span>
                  <a href="#" className="flex items-center gap-1 text-primary hover:text-primary-dim transition-colors">
                    <ArrowUpRightFromSquare size={14} /> View on Explorer
                  </a>
                </div>
              </div>
              <div className={`shrink-0 flex items-center justify-center w-12 h-12 rounded-2xl ${item.bg} ${item.color}`}>
                <CheckCircle2 size={24} />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
    
    <div className="mt-16 flex justify-center">
      <button 
        onClick={() => {
          setLoading(true);
          setTimeout(() => setLoading(false), 1500);
        }}
        className="flex items-center gap-2 px-8 py-3 rounded-full border border-white/60 bg-white/40 backdrop-blur-md text-slate-700 font-bold hover:bg-white/60 transition-all active:scale-95"
      >
        {loading ? 'Loading...' : 'Load Older Records'}
        {!loading && <ChevronDown size={18} />}
      </button>
    </div>
  </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="min-h-screen relative pb-20">
      <BackgroundBlobs />
      <NavBar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="pt-32 px-6 max-w-7xl mx-auto">
        {activeTab === 'dashboard' && <DashboardView />}
        {activeTab === 'strategy' && <StrategyView />}
        {activeTab === 'assets' && <AssetsView />}
        {activeTab === 'history' && <HistoryView />}
      </main>
    </div>
  );
}
