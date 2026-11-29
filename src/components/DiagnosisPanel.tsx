import React from 'react';
import { AlertCircle, CheckCircle2, Cpu, Info, ShieldAlert, Wrench } from 'lucide-react';
import type { AIDiagnosis } from '../types/telemetry';

interface DiagnosisPanelProps {
  diagnosis: AIDiagnosis;
}

export const DiagnosisPanel: React.FC<DiagnosisPanelProps> = ({ diagnosis }) => {
  const isFallback = diagnosis.status === 'AI_UNAVAILABLE_FALLBACK';

  return (
    <div className="hud-panel hud-corner p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#223242] pb-3">
        <div className="flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-[#00D9FF]" />
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00D9FF]">
              AUTONOMOUS MAINTENANCE DIAGNOSIS REPORT
            </div>
            <div className="font-display text-lg font-bold text-white">
              ROOT CAUSE & CORRECTIVE ENGINEERING BRIEF
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 bg-[#18232D] border border-[#283B4E] font-mono text-[11px] text-[#B8C7D6]">
            ENGINE: {diagnosis.provider.toUpperCase()} ({diagnosis.model})
          </span>
          <span
            className={`px-2.5 py-1 border font-mono text-[11px] ${
              isFallback
                ? 'border-[#FFB020]/60 bg-[#FFB020]/10 text-[#FFB020]'
                : 'border-[#39FF88]/50 bg-[#39FF88]/10 text-[#39FF88]'
            }`}
          >
            {isFallback ? 'AI UNAVAILABLE // DETERMINISTIC' : diagnosis.status}
          </span>
        </div>
      </div>

      {/* Fallback or Provider Notice */}
      {diagnosis.fallback_reason && (
        <div
          className={`p-3 border flex items-start gap-2.5 text-xs ${
            isFallback
              ? 'border-[#FFB020]/50 bg-[#FFB020]/10 text-[#FDE68A]'
              : 'border-[#223242] bg-[#0D131A] text-[#9EB2C6]'
          }`}
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#00D9FF]" />
          <div>
            <span className="font-mono font-semibold uppercase">Diagnostic Grounding Notice: </span>
            {diagnosis.fallback_reason}
          </div>
        </div>
      )}

      {/* Executive Summary */}
      <div className="p-3.5 bg-[#0D131A] border border-[#223242]">
        <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#6B8096] mb-1">
          EXECUTIVE DIAGNOSTIC SUMMARY
        </div>
        <p className="text-sm text-[#E6EDF5] leading-relaxed">{diagnosis.executive_summary}</p>
      </div>

      {/* Root Causes & Corrective Actions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Potential Root Causes */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-white">
            <ShieldAlert className="w-4 h-4 text-[#FFB020]" />
            <span>Identified Root Causes</span>
          </div>
          {diagnosis.root_causes.map((rc, idx) => (
            <div key={idx} className="p-3 bg-[#0D131A] border border-[#223242] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-white">{rc.title}</span>
                <span className="px-2 py-0.5 bg-[#18232D] border border-[#283B4E] font-mono text-[10px] text-[#00D9FF] shrink-0">
                  {rc.likelihood}
                </span>
              </div>
              <p className="text-xs text-[#9EB2C6] leading-relaxed">{rc.mechanism}</p>
              <div className="pt-1 border-t border-[#18232D] font-mono text-[11px] text-[#B8C7D6]">
                <span className="text-[#6B8096]">EVIDENCE: </span>
                {rc.evidence}
              </div>
            </div>
          ))}
        </div>

        {/* Recommended Corrective Actions */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-white">
            <Wrench className="w-4 h-4 text-[#39FF88]" />
            <span>Corrective Maintenance Actions</span>
          </div>
          {diagnosis.corrective_actions.map((act, idx) => {
            const pColor =
              act.priority === 'IMMEDIATE'
                ? 'text-[#FF4545] border-[#FF4545]/50 bg-[#FF4545]/10'
                : act.priority === 'HIGH'
                  ? 'text-[#FFB020] border-[#FFB020]/50 bg-[#FFB020]/10'
                  : 'text-[#39FF88] border-[#39FF88]/50 bg-[#39FF88]/10';
            return (
              <div key={idx} className="p-3 bg-[#0D131A] border border-[#223242] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2 py-0.5 border font-mono text-[10px] font-bold ${pColor}`}>
                    {act.priority}
                  </span>
                  <span className="font-mono text-[11px] text-[#00D9FF] truncate">
                    {act.target_component}
                  </span>
                </div>
                <div className="text-xs font-medium text-white">{act.action}</div>
                <div className="text-[11px] text-[#8FA4B8]">{act.rationale}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Verified Quantitative Evidence & Calibration / Uncertainty */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-3 bg-[#0D131A] border border-[#223242] space-y-2">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#00D9FF]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Verified Statistical Evidence</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#C6D4E1] font-mono">
            {diagnosis.observed_evidence.map((ev, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-[#00D9FF]">›</span>
                <span>{ev}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-3 bg-[#0D131A] border border-[#223242] space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#FFB020]">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Confidence Calibration & Uncertainty</span>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 border border-[#283B4E] bg-[#18232D] text-[#E6EDF5]">
              {diagnosis.confidence_assessment.calibrated ? 'CALIBRATED' : 'UNCALIBRATED'}
            </span>
          </div>
          <div className="font-mono text-xs text-white">
            Level: {diagnosis.confidence_assessment.level}
          </div>
          <p className="text-xs text-[#9EB2C6] leading-relaxed">
            {diagnosis.confidence_assessment.explanation}
          </p>
          <ul className="space-y-1 pt-1 border-t border-[#18232D] text-[11px] text-[#8FA4B8]">
            {diagnosis.uncertainty_notes.map((u, i) => (
              <li key={i}>• {u}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
