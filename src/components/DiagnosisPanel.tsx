import React from 'react';
import { AlertCircle, CheckCircle2, Cpu, Info, ShieldAlert, Wrench } from 'lucide-react';
import type { AIDiagnosis } from '../types/telemetry';

interface DiagnosisPanelProps {
  diagnosis: AIDiagnosis;
}

export const DiagnosisPanel: React.FC<DiagnosisPanelProps> = ({ diagnosis }) => {
  const isFallback = diagnosis.status === 'AI_UNAVAILABLE_FALLBACK';

  return (
    <div className="hud-panel p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242832] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-[#191C23] border border-[#2A2F3B] flex items-center justify-center">
            <Cpu className="w-4 h-4 text-[#38BDF8]" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Diagnostic Brief & Root Cause Analysis
            </h2>
            <p className="text-[11px] text-[#8B95A5]">
              Automated telemetry assessment and recommended corrective actions
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-md bg-[#191C23] border border-[#2A2F3B] font-mono text-[11px] text-[#94A0B2]">
            {diagnosis.provider.toUpperCase()} ({diagnosis.model})
          </span>
          <span
            className={`px-2.5 py-1 rounded-md border font-mono text-[11px] font-medium ${
              isFallback
                ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                : 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
            }`}
          >
            {isFallback ? 'Deterministic Fallback' : diagnosis.status}
          </span>
        </div>
      </div>

      {diagnosis.fallback_reason && (
        <div
          className={`p-3 rounded-md border flex items-start gap-2.5 text-xs ${
            isFallback
              ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FDE68A]'
              : 'border-[#242832] bg-[#0E1014] text-[#94A0B2]'
          }`}
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#38BDF8]" />
          <div>
            <span className="font-semibold text-white">Diagnostic Grounding: </span>
            {diagnosis.fallback_reason}
          </div>
        </div>
      )}

      <div className="p-3.5 rounded-md bg-[#0E1014] border border-[#242832]">
        <div className="text-[11px] font-medium text-[#8B95A5] mb-1">
          Executive Summary
        </div>
        <p className="text-sm text-[#E4E7EC] leading-relaxed">{diagnosis.executive_summary}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
            <span>Identified Root Causes</span>
          </div>
          {diagnosis.root_causes.map((rc, idx) => (
            <div
              key={idx}
              className="p-3 rounded-md bg-[#0E1014] border border-[#242832] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-xs text-white">{rc.title}</span>
                <span className="px-2 py-0.5 rounded bg-[#191C23] border border-[#2A2F3B] font-mono text-[10px] text-[#38BDF8] shrink-0">
                  {rc.likelihood}
                </span>
              </div>
              <p className="text-xs text-[#94A0B2] leading-relaxed">{rc.mechanism}</p>
              <div className="pt-1.5 border-t border-[#20242D] font-mono text-[11px] text-[#B8C4D4]">
                <span className="text-[#647082]">Evidence: </span>
                {rc.evidence}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Wrench className="w-4 h-4 text-[#22C55E]" />
            <span>Corrective Maintenance Actions</span>
          </div>
          {diagnosis.corrective_actions.map((act, idx) => {
            const pColor =
              act.priority === 'IMMEDIATE'
                ? 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10'
                : act.priority === 'HIGH'
                  ? 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10'
                  : 'text-[#22C55E] border-[#22C55E]/40 bg-[#22C55E]/10';
            return (
              <div
                key={idx}
                className="p-3 rounded-md bg-[#0E1014] border border-[#242832] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${pColor}`}>
                    {act.priority}
                  </span>
                  <span className="font-mono text-[11px] text-[#38BDF8] truncate">
                    {act.target_component}
                  </span>
                </div>
                <div className="text-xs font-medium text-white">{act.action}</div>
                <div className="text-[11px] text-[#8B95A5]">{act.rationale}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-3.5 rounded-md bg-[#0E1014] border border-[#242832] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Verified Statistical Evidence</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#C6D0DC] font-mono">
            {diagnosis.observed_evidence.map((ev, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-[#38BDF8]">›</span>
                <span>{ev}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-3.5 rounded-md bg-[#0E1014] border border-[#242832] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <AlertCircle className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Confidence & Uncertainty</span>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-[#2A2F3B] bg-[#191C23] text-[#94A0B2]">
              {diagnosis.confidence_assessment.calibrated ? 'Calibrated' : 'Uncalibrated'}
            </span>
          </div>
          <div className="font-mono text-xs text-white">
            Level: {diagnosis.confidence_assessment.level}
          </div>
          <p className="text-xs text-[#94A0B2] leading-relaxed">
            {diagnosis.confidence_assessment.explanation}
          </p>
          <ul className="space-y-1 pt-1.5 border-t border-[#20242D] text-[11px] text-[#8B95A5]">
            {diagnosis.uncertainty_notes.map((u, i) => (
              <li key={i}>• {u}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};