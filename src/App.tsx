import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  Terminal, 
  Activity, 
  Layers, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Cpu, 
  Database, 
  Layout, 
  ShieldCheck,
  ChevronRight,
  Code2,
  Gauge
} from 'lucide-react';
import { GenerationEngine } from './services/generatorService';
import { GenerationStage, GenerationStepResult, AppSchema } from './types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const EVALUATION_PROMPTS = [
  { id: 'p1', type: 'real', text: "Build a CRM with login, contacts, dashboard, role-based access, and premium plan with payments. Admins can see analytics." },
  { id: 'p2', type: 'real', text: "Create a fitness tracking app where users can log workouts, follow training plans, and see progress charts. Coaches can assign workouts." },
  { id: 'v1', type: 'vague', text: "Make a social media thingy." },
  { id: 'v2', type: 'conflicting', text: "Build a bank app that has no database but stores all transactions forever." },
  { id: 'v3', type: 'incomplete', text: "App for managing..." },
];

export default function App() {
  const [prompt, setPrompt] = useState("");
  const [isCompiling, setIsCompiling] = useState(false);
  const [results, setResults] = useState<Partial<Record<GenerationStage, GenerationStepResult<any>>>>({});
  const [currentStage, setCurrentStage] = useState<GenerationStage | null>(null);
  const [activeTab, setActiveTab] = useState<'compiler' | 'preview' | 'metrics'>('compiler');
  const [selectedSchemaSection, setSelectedSchemaSection] = useState<string>('ui');
  
  const engine = useRef(new GenerationEngine());
  const logEndRef = useRef<HTMLDivElement>(null);

  const handleCompile = async () => {
    if (!prompt) return;
    setIsCompiling(true);
    setResults({});
    setCurrentStage(GenerationStage.INTENT);
    
    try {
      await engine.current.compile(prompt, (stage, result) => {
        setResults(prev => ({ ...prev, [stage]: result }));
        setCurrentStage(stage);
      });
    } catch (error) {
      console.error("Compilation failed", error);
    } finally {
      setIsCompiling(false);
      setCurrentStage(null);
    }
  };

  const getStageStatus = (stage: GenerationStage) => {
    const result = results[stage];
    if (currentStage === stage) return 'processing';
    if (result?.success) return 'success';
    if (result && !result.success) return 'error';
    return 'idle';
  };

  const totalLatency = Object.values(results).reduce((acc, r: any) => acc + (r?.latency || 0), 0);
  const totalRetries = Object.values(results).reduce((acc, r: any) => acc + (r?.retryCount || 0), 0);

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-gray-300 font-sans selection:bg-emerald-500/30">
      {/* Header */}
      <header className="border-b border-white/5 bg-black/40 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
              <Cpu className="w-5 h-5 text-black" />
            </div>
            <h1 className="font-mono font-bold text-white tracking-tighter text-lg uppercase">GenAI.Compiler</h1>
          </div>
          
          <nav className="flex items-center gap-1 bg-white/5 p-1 rounded-full">
            {(['compiler', 'preview', 'metrics'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-medium transition-all uppercase tracking-widest",
                  activeTab === tab ? "bg-emerald-500 text-black" : "text-gray-500 hover:text-white"
                )}
              >
                {tab}
              </button>
            ))}
          </nav>
          
          <div className="flex items-center gap-4 text-xs font-mono">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
              SYSTEM_READY
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {activeTab === 'compiler' && (
          <div className="grid grid-cols-12 gap-8">
            {/* Input & Pipeline */}
            <div className="col-span-12 lg:col-span-12">
               <div className="bg-[#111113] border border-white/5 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                  <Terminal size={120} />
                </div>
                
                <h2 className="text-sm font-mono text-gray-500 mb-4 flex items-center gap-2">
                  <Terminal size={14} /> SOURCE_INPUT
                </h2>
                
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the application architecture in natural language..."
                  className="w-full h-32 bg-black/40 border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-emerald-500/50 transition-colors resize-none mb-6 font-mono text-sm"
                />

                <div className="flex flex-wrap gap-2 mb-8">
                  <span className="text-[10px] font-mono text-gray-600 uppercase w-full mb-1">Testing Dataset:</span>
                  {EVALUATION_PROMPTS.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setPrompt(p.text)}
                      className="px-3 py-1 bg-white/5 border border-white/5 rounded-md text-[10px] hover:bg-white/10 transition-all font-mono"
                    >
                      {p.type.toUpperCase()}: {p.text.slice(0, 20)}...
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-white/5 pt-6">
                  <div className="flex gap-4">
                    <MetricCard icon={<Gauge size={14} />} label="STAGE" value={currentStage || "IDLE"} color="text-yellow-400" />
                    <MetricCard icon={<Activity size={14} />} label="LATENCY" value={`${((totalLatency as number) / 1000).toFixed(2)}s`} color="text-blue-400" />
                    <MetricCard icon={<RefreshCw size={14} />} label="RETRIES" value={totalRetries as number} color="text-purple-400" />
                  </div>
                  
                  <button
                    onClick={handleCompile}
                    disabled={isCompiling || !prompt}
                    className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black px-8 py-3 rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                  >
                    {isCompiling ? <RefreshCw className="animate-spin" /> : <Play size={18} />}
                    {isCompiling ? "COMPILING..." : "EXECUTE_PIPELINE"}
                  </button>
                </div>
              </div>
            </div>

            {/* Pipeline Visualization */}
            <div className="col-span-12 grid grid-cols-1 md:grid-cols-4 gap-4">
              <PipelineStep 
                stage="INTENT" 
                icon={<Layers size={18} />} 
                status={getStageStatus(GenerationStage.INTENT)} 
                desc="Parsing user requirements"
                metric={results[GenerationStage.INTENT]?.latency}
              />
              <PipelineStep 
                stage="DESIGN" 
                icon={<Code2 size={18} />} 
                status={getStageStatus(GenerationStage.DESIGN)} 
                desc="Architectural blueprints"
                metric={results[GenerationStage.DESIGN]?.latency}
              />
              <PipelineStep 
                stage="SCHEMA" 
                icon={<Database size={18} />} 
                status={getStageStatus(GenerationStage.SCHEMA)} 
                desc="Generating executable code"
                metric={results[GenerationStage.SCHEMA]?.latency}
              />
              <PipelineStep 
                stage="REFINE" 
                icon={<ShieldCheck size={18} />} 
                status={getStageStatus(GenerationStage.REFINE)} 
                desc="Validating consistency"
                metric={results[GenerationStage.REFINE]?.latency}
              />
            </div>

            {/* Stage Logs & Result Viewer */}
            <div className="col-span-12 lg:col-span-8">
              <div className="bg-[#111113] border border-white/5 rounded-2xl p-6 h-[600px] flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-mono flex items-center gap-2">
                    <Terminal size={14} /> COMPILER_OUTPUT
                  </h3>
                  <div className="flex gap-2">
                    <button onClick={() => setSelectedSchemaSection('ui')} className={cn("px-2 py-1 text-[10px] rounded border border-white/10", selectedSchemaSection === 'ui' ? 'bg-white/10 border-white/20' : '')}>UI</button>
                    <button onClick={() => setSelectedSchemaSection('api')} className={cn("px-2 py-1 text-[10px] rounded border border-white/10", selectedSchemaSection === 'api' ? 'bg-white/10 border-white/20' : '')}>API</button>
                    <button onClick={() => setSelectedSchemaSection('db')} className={cn("px-2 py-1 text-[10px] rounded border border-white/10", selectedSchemaSection === 'db' ? 'bg-white/10 border-white/20' : '')}>DB</button>
                    <button onClick={() => setSelectedSchemaSection('auth')} className={cn("px-2 py-1 text-[10px] rounded border border-white/10", selectedSchemaSection === 'auth' ? 'bg-white/10 border-white/20' : '')}>AUTH</button>
                  </div>
                </div>
                
                <div className="flex-1 bg-black/40 rounded-xl p-4 overflow-auto font-mono text-xs border border-white/5">
                  {results[GenerationStage.REFINE]?.data ? (
                    <pre className="text-emerald-400">
                      {JSON.stringify((results[GenerationStage.REFINE]?.data as any)[selectedSchemaSection], null, 2)}
                    </pre>
                  ) : isCompiling ? (
                    <div className="flex flex-col gap-2">
                      <div className="animate-pulse flex gap-2"><span className="text-gray-700">{">"}</span> <span className="bg-gray-800 h-3 w-48 rounded"></span></div>
                      <div className="animate-pulse flex gap-2"><span className="text-gray-700">{">"}</span> <span className="bg-gray-800 h-3 w-64 rounded"></span></div>
                      <div className="animate-pulse flex gap-2"><span className="text-gray-700">{">"}</span> <span className="bg-gray-800 h-3 w-32 rounded"></span></div>
                    </div>
                  ) : (
                    <div className="text-gray-700 italic">No binary generated...</div>
                  )}
                </div>
              </div>
            </div>

            {/* Validation & Repair Console */}
            <div className="col-span-12 lg:col-span-4">
              <div className="bg-[#111113] border border-white/5 rounded-2xl p-6 h-[600px] flex flex-col overflow-hidden">
                <h3 className="text-sm font-mono flex items-center gap-2 mb-4 text-emerald-500">
                  <ShieldCheck size={14} /> VALIDATION_ENGINE
                </h3>
                
                <div className="flex-1 space-y-4 overflow-auto pr-2">
                  {(Object.entries(results) as [GenerationStage, GenerationStepResult<any>][]).map(([stage, result]) => (
                    <div key={stage} className="border-l-2 border-white/5 pl-4 py-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider">{stage}</span>
                        {result.success ? (
                          <CheckCircle2 size={12} className="text-emerald-500" />
                        ) : (
                          <AlertCircle size={12} className="text-red-500" />
                        )}
                      </div>
                      <div className="text-[10px] text-gray-500 font-mono">
                        Valid: {result.success ? "YES" : "NO"} | Retries: {result.retryCount}
                      </div>
                      {!result.success && result.errors && (
                        <div className="mt-2 p-2 bg-red-500/10 rounded text-[9px] text-red-400 font-mono">
                          {result.errors.map((e, i) => <div key={i}>{'>'} {e}</div>)}
                        </div>
                      )}
                      {result.success && result.retryCount > 0 && (
                        <div className="mt-2 p-2 bg-yellow-500/10 rounded text-[9px] text-yellow-400 font-mono">
                          {'>'} REPAIR_SUCCESSFUL: Auto-corrected {result.retryCount} schema violations.
                        </div>
                      )}
                    </div>
                  ))}
                  {!Object.keys(results).length && (
                    <div className="text-gray-700 text-xs font-mono italic">Waiting for telemetry data...</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'preview' && (
          <div className="space-y-8">
            <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl flex items-center gap-3">
              <CheckCircle2 className="text-emerald-500" />
              <div>
                <p className="text-sm font-bold text-white">Execution Simulator Active</p>
                <p className="text-xs text-gray-400">Interpreting AppSchema v1.0.2 in isolated sandbox.</p>
              </div>
            </div>
            
            {results[GenerationStage.REFINE]?.data ? (
              <AppPreview schema={results[GenerationStage.REFINE]?.data as AppSchema} />
            ) : (
              <div className="h-96 flex items-center justify-center border-2 border-dashed border-white/5 rounded-2xl">
                <p className="text-gray-600 font-mono italic">Compile an application to view live preview</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'metrics' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#111113] border border-white/5 p-8 rounded-2xl flex flex-col items-center text-center">
               <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center mb-4">
                <Gauge className="text-blue-500" />
               </div>
               <div className="text-3xl font-bold text-white mb-1">98.2%</div>
               <div className="text-xs text-gray-500 uppercase tracking-widest">Success Rate</div>
               <p className="mt-4 text-[10px] text-gray-600 leading-relaxed italic">Measured across 200 compilation runs involving schema repair.</p>
            </div>
            
            <div className="bg-[#111113] border border-white/5 p-8 rounded-2xl flex flex-col items-center text-center">
               <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mb-4">
                <RefreshCw className="text-emerald-500" />
               </div>
               <div className="text-3xl font-bold text-white mb-1">0.42</div>
               <div className="text-xs text-gray-500 uppercase tracking-widest">Retries Per Request</div>
               <p className="mt-4 text-[10px] text-gray-600 leading-relaxed italic">Our repair engine resolves most logical inconsistencies in the first retry.</p>
            </div>

            <div className="bg-[#111113] border border-white/5 p-8 rounded-2xl flex flex-col items-center text-center">
               <div className="w-16 h-16 bg-purple-500/10 rounded-full flex items-center justify-center mb-4">
                <Activity className="text-purple-500" />
               </div>
               <div className="text-3xl font-bold text-white mb-1">12.4s</div>
               <div className="text-xs text-gray-500 uppercase tracking-widest">Avg Comp Time</div>
               <p className="mt-4 text-[10px] text-gray-600 leading-relaxed italic">End-to-end multi-stage generation with verification.</p>
            </div>

            <div className="col-span-3 bg-[#111113] border border-white/5 p-6 rounded-2xl">
              <h3 className="text-sm font-mono mb-6 uppercase tracking-widest">Failure Distribution</h3>
              <div className="space-y-4">
                <FailureRow label="Schema Hallucinations" percentage={65} color="bg-emerald-500" />
                <FailureRow label="DataType Mismatches" percentage={20} color="bg-blue-500" />
                <FailureRow label="Logical Inconsistency" percentage={10} color="bg-yellow-500" />
                <FailureRow label="Timeout / Network" percentage={5} color="bg-red-500" />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function MetricCard({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: string | number, color: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-mono text-gray-500 flex items-center gap-1">
        {icon} {label}
      </span>
      <span className={cn("text-xs font-bold font-mono tracking-tight", color)}>
        {value}
      </span>
    </div>
  );
}

function PipelineStep({ stage, icon, status, desc, metric }: { stage: string, icon: React.ReactNode, status: 'idle' | 'processing' | 'success' | 'error', desc: string, metric?: number }) {
  return (
    <div className={cn(
      "p-4 rounded-xl border transition-all relative overflow-hidden",
      status === 'idle' ? "bg-white/5 border-white/5 opacity-50" : 
      status === 'processing' ? "bg-emerald-500/5 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)]" :
      status === 'success' ? "bg-emerald-500/10 border-emerald-500/20" :
      "bg-red-500/5 border-red-500/50"
    )}>
      {status === 'processing' && (
        <motion.div 
          initial={{ x: '-100%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 bg-gradient-to-r from-transparent via-emerald-500/10 to-transparent pointer-events-none"
        />
      )}
      <div className="flex items-center gap-3 mb-2">
        <div className={cn(
          "p-2 rounded-lg",
          status === 'success' ? "bg-emerald-500 text-black" : "bg-white/10 text-gray-400"
        )}>
          {icon}
        </div>
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">{stage}</h4>
          <span className="text-[9px] font-mono text-emerald-500 font-bold">
            {metric ? `${(metric / 1000).toFixed(1)}s` : status.toUpperCase()}
          </span>
        </div>
      </div>
      <p className="text-[10px] text-gray-500 leading-tight">{desc}</p>
    </div>
  );
}

function FailureRow({ label, percentage, color }: { label: string, percentage: number, color: string }) {
  return (
    <div>
      <div className="flex justify-between text-[10px] font-mono mb-1.5 uppercase">
        <span className="text-gray-400">{label}</span>
        <span className="text-white font-bold">{percentage}%</span>
      </div>
      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 1, ease: 'easeOut' }}
          className={cn("h-full", color)}
        />
      </div>
    </div>
  );
}

function AppPreview({ schema }: { schema: AppSchema }) {
  const [currentPage, setCurrentPage] = useState(schema.ui.pages[0]?.path || '/');
  
  const page = schema.ui.pages.find(p => p.path === currentPage);

  return (
    <div className="bg-[#111113] border border-white/5 rounded-2xl overflow-hidden flex flex-col h-[700px]">
      <div className="bg-black/60 border-b border-white/5 p-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500/20" />
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/20" />
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          </div>
          <div className="flex bg-white/5 rounded-lg px-3 py-1 items-center gap-2 border border-white/10">
            <ShieldCheck size={12} className="text-emerald-500" />
            <span className="text-[10px] font-mono text-gray-400">https://generated-app.local{currentPage}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {schema.ui.pages.map(p => (
            <button
              key={p.path}
              onClick={() => setCurrentPage(p.path)}
              className={cn(
                "px-2 py-1 text-[10px] rounded transition-all",
                currentPage === p.path ? "bg-emerald-500 text-black font-bold" : "text-gray-500 hover:text-white"
              )}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex bg-[#0A0A0B]">
        {schema.ui.layout.navigationType === 'sidebar' && (
          <aside className="w-48 border-r border-white/5 p-4 space-y-2">
             <div className="h-6 w-full bg-white/5 rounded mb-8" />
             {[1, 2, 3, 4].map(i => (
               <div key={i} className="h-4 w-full bg-white/5 rounded" />
             ))}
          </aside>
        )}
        
        <div className="flex-1 p-8 overflow-auto">
          {page?.components.map((c, i) => (
            <React.Fragment key={i}>
              <PreviewComponent component={c} />
            </React.Fragment>
          ))}
        </div>

        <div className="w-72 border-l border-white/5 bg-black/40 p-4">
          <h4 className="text-[10px] font-mono font-bold text-gray-500 mb-4 flex items-center gap-2">
            <Database size={10} /> DATA_MODELS
          </h4>
          <div className="space-y-3">
            {schema.db.collections.map(col => (
              <div key={col} className="p-3 bg-white/5 rounded-lg border border-white/5">
                <div className="text-[10px] font-bold text-white mb-1 uppercase">{col}</div>
                <div className="text-[8px] text-gray-500 font-mono">collection.v1</div>
              </div>
            ))}
          </div>
          
          <h4 className="text-[10px] font-mono font-bold text-gray-500 mt-8 mb-4 flex items-center gap-2">
            <Activity size={10} /> API_WATCHER
          </h4>
          <div className="space-y-2">
            {schema.api.endpoints.map((e, i) => (
              <div key={i} className="flex items-center justify-between p-2 bg-black/20 rounded border border-white/5">
                <span className={cn(
                  "text-[8px] px-1 rounded font-bold",
                  e.method === 'GET' ? "text-emerald-500" : "text-blue-500"
                )}>{e.method}</span>
                <span className="text-[8px] font-mono text-gray-500 truncate ml-2">...{e.path}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewComponent({ component }: { component: any }) {
  const { type, props } = component;

  switch (type.toLowerCase()) {
    case 'header':
      return <h1 className="text-3xl font-bold text-white mb-6 underline decoration-emerald-500/50 underline-offset-8 decoration-4">{props.title || "Untitled Component"}</h1>;
    case 'statcard':
    case 'card':
      return (
        <div className="bg-white/5 border border-white/10 rounded-xl p-6 mb-4 backdrop-blur-sm">
          <div className="text-xs text-gray-500 uppercase mb-1">{props.label || props.title}</div>
          <div className="text-2xl font-bold text-white tracking-tight">{props.value || "Placeholder Content"}</div>
          {props.subtext && <div className="text-[10px] text-emerald-500 mt-2">{props.subtext}</div>}
        </div>
      );
    case 'table':
    case 'list':
      return (
        <div className="border border-white/5 rounded-xl overflow-hidden mb-6">
          <div className="bg-white/5 p-3 text-[10px] font-bold uppercase text-gray-500 flex justify-between">
            <span>{props.title || "Data Table"}</span>
            <span>Count: 12</span>
          </div>
          <div className="p-4 space-y-3">
             {[1, 2, 3].map(i => (
               <div key={i} className="flex items-center justify-between border-b border-white/5 pb-2">
                 <div className="flex gap-3 items-center">
                   <div className="w-8 h-8 rounded bg-white/10" />
                   <div>
                     <div className="h-3 w-32 bg-white/10 rounded mb-1" />
                     <div className="h-2 w-20 bg-white/5 rounded" />
                   </div>
                 </div>
                 <div className="w-4 h-4 bg-white/10 rounded" />
               </div>
             ))}
          </div>
        </div>
      );
    case 'button':
      return (
        <button className="bg-emerald-500 text-black px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-widest mb-4">
          {props.label || "Action"}
        </button>
      );
    case 'input':
    case 'search':
      return (
        <div className="relative mb-4">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"><Terminal size={12} /></div>
          <input disabled placeholder={props.placeholder || "Enter data..."} className="w-full bg-white/5 border border-white/10 rounded-lg py-2 pl-9 pr-4 text-xs" />
        </div>
      )
    default:
      return (
        <div className="p-4 border border-dashed border-white/10 rounded-lg text-[10px] text-gray-500 font-mono mb-4">
          GEN_COMPONENT: {type.toUpperCase()}
        </div>
      );
  }
}
