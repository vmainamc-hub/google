import React, { useState } from 'react';
import { OpportunityCandidate } from '../types/sentinel';
import { DBotHandoffEngine } from '../lib/dbot-handoff';
import { X, Copy, Check, Download, Bot, Target, Shield, Clock, ArrowRight } from 'lucide-react';

interface DBotHandoffModalProps {
  candidate: OpportunityCandidate | null;
  onClose: () => void;
}

export const DBotHandoffModal: React.FC<DBotHandoffModalProps> = ({ candidate, onClose }) => {
  const [stake, setStake] = useState<number>(2.0);
  const [copiedXML, setCopiedXML] = useState(false);
  const [copiedJSON, setCopiedJSON] = useState(false);

  if (!candidate) return null;

  const plan = DBotHandoffEngine.generatePlan(candidate, stake);

  const handleCopyXML = () => {
    navigator.clipboard.writeText(plan.xmlSnippet);
    setCopiedXML(true);
    setTimeout(() => setCopiedXML(false), 2000);
  };

  const handleCopyJSON = () => {
    navigator.clipboard.writeText(plan.jsonConfig);
    setCopiedJSON(true);
    setTimeout(() => setCopiedJSON(false), 2000);
  };

  const handleDownloadXML = () => {
    const element = document.createElement('a');
    const file = new Blob([plan.xmlSnippet], { type: 'text/xml' });
    element.href = URL.createObjectURL(file);
    element.download = `ApexSentinel_${candidate.market}_${candidate.contract}.xml`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 p-0.5 flex items-center justify-center shadow-lg">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center text-cyan-400">
                <Bot className="w-5 h-5" />
              </div>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100 uppercase">
                DBot Execution Handoff & Plan
              </h3>
              <p className="text-xs font-mono text-slate-400">
                {plan.marketDisplayName} • {plan.contractType}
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

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Quick Execution Checklist */}
          <div className="p-4 rounded-xl bg-slate-950 border border-cyan-800/60 space-y-2.5 text-xs font-mono">
            <div className="flex items-center justify-between text-slate-300 font-bold border-b border-slate-800 pb-2">
              <span className="text-cyan-400 uppercase">1. EXACT BOT PARAMETERS</span>
              <span>100% SYNCHRONIZED</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <span className="text-slate-500 text-[10px]">MARKET</span>
                <div className="font-bold text-slate-200">{plan.market}</div>
              </div>
              <div>
                <span className="text-slate-500 text-[10px]">CONTRACT</span>
                <div className="font-bold text-slate-200">{plan.contractType}</div>
              </div>
              <div>
                <span className="text-slate-500 text-[10px]">PREDICTION</span>
                <div className="font-bold text-slate-200">{plan.predictionBarrier}</div>
              </div>
              <div>
                <span className="text-slate-500 text-[10px]">ENTRY DIGIT</span>
                <div className="font-bold text-cyan-400 text-sm">Digit {plan.entryDigit}</div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-slate-400">
              <span>TRIGGER INSTRUCTION:</span>
              <strong className="text-cyan-300 font-bold uppercase">{plan.triggerInstruction}</strong>
            </div>
          </div>

          {/* Stake & Risk Control */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">UNIT STAKE ($):</span>
              <input
                type="number"
                min="0.35"
                max="500"
                step="0.5"
                value={stake}
                onChange={(e) => setStake(parseFloat(e.target.value) || 2.0)}
                className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 font-bold text-center"
              />
            </div>
            <div className="text-right">
              <span className="text-slate-500 text-[10px]">TARGET PROFIT: </span>
              <strong className="text-emerald-400">+${plan.targetProfit}</strong>
              <span className="text-slate-600 mx-1">|</span>
              <span className="text-slate-500 text-[10px]">STOP LOSS: </span>
              <strong className="text-red-400">-${plan.stopLoss}</strong>
            </div>
          </div>

          {/* Code Tabs & Snippet */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400">
              <span>READY-TO-IMPORT DBOT XML BLOCK</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyXML}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors text-[11px]"
                >
                  {copiedXML ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedXML ? 'COPIED' : 'COPY XML'}</span>
                </button>
                <button
                  onClick={handleDownloadXML}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors text-[11px]"
                >
                  <Download className="w-3 h-3 text-cyan-400" />
                  <span>DOWNLOAD .XML</span>
                </button>
              </div>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-400 overflow-x-auto max-h-40 scrollbar-thin">
              <pre>{plan.xmlSnippet}</pre>
            </div>
          </div>

          {/* JSON Config */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400">
              <span>STRUCTURED JSON STRATEGY PAYLOAD</span>
              <button
                onClick={handleCopyJSON}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors text-[11px]"
              >
                {copiedJSON ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedJSON ? 'COPIED' : 'COPY JSON'}</span>
              </button>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-400 overflow-x-auto max-h-32 scrollbar-thin">
              <pre>{plan.jsonConfig}</pre>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between text-xs font-mono text-slate-400">
          <span>VALIDITY: {plan.validitySeconds} SECONDS</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
