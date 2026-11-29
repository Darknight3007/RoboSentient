import React, { useState } from 'react';
import type { AffectedComponent, OperatingStatus } from '../types/telemetry';

interface RobotDigitalTwinProps {
  robotId: string;
  healthScore: number;
  operatingStatus: OperatingStatus;
  temperature: number;
  vibration: number;
  rpm: number;
  current: number;
  components?: AffectedComponent[];
}

type JointKey = 'temperature' | 'vibration' | 'rpm' | 'current';

export const RobotDigitalTwin: React.FC<RobotDigitalTwinProps> = ({
  robotId,
  healthScore,
  operatingStatus,
  temperature,
  vibration,
  rpm,
  current,
  components,
}) => {
  const [selectedJoint, setSelectedJoint] = useState<JointKey>('vibration');

  const overallColor =
    healthScore < 40 || operatingStatus === 'CRITICAL'
      ? '#FF4545'
      : healthScore < 75 || operatingStatus === 'WARNING' || operatingStatus === 'DEGRADED'
        ? '#FFB020'
        : '#39FF88';

  const getJointStatus = (sensor: JointKey): 'NOMINAL' | 'WARNING' | 'CRITICAL' => {
    const match = components?.find((c) => c.sensor === sensor);
    if (match) return match.status;
    if (sensor === 'temperature') return temperature >= 88 ? 'CRITICAL' : temperature >= 75 ? 'WARNING' : 'NOMINAL';
    if (sensor === 'vibration') return vibration >= 6.5 ? 'CRITICAL' : vibration >= 4.0 ? 'WARNING' : 'NOMINAL';
    if (sensor === 'rpm') return rpm <= 600 || rpm >= 2050 ? 'CRITICAL' : rpm <= 900 || rpm >= 1800 ? 'WARNING' : 'NOMINAL';
    return current >= 26 ? 'CRITICAL' : current >= 20 ? 'WARNING' : 'NOMINAL';
  };

  const colorFor = (status: 'NOMINAL' | 'WARNING' | 'CRITICAL') =>
    status === 'CRITICAL' ? '#FF4545' : status === 'WARNING' ? '#FFB020' : '#39FF88';

  const jointMeta: Record<
    JointKey,
    { label: string; code: string; value: string; subsystem: string }
  > = {
    vibration: {
      label: 'Axis-1 Base Bearing',
      code: 'J1-BRG',
      value: `${vibration.toFixed(2)} mm/s`,
      subsystem: 'Mechanical Bearing & Pedestal',
    },
    temperature: {
      label: 'Axis-2 Shoulder Servo',
      code: 'J2-MTR',
      value: `${temperature.toFixed(1)} °C`,
      subsystem: 'Primary Servo Stator Thermal',
    },
    rpm: {
      label: 'Axis-3 Elbow Drive',
      code: 'J3-HD',
      value: `${rpm.toFixed(0)} RPM`,
      subsystem: 'Harmonic Gearbox Speed',
    },
    current: {
      label: 'Axis-5 Wrist Actuator',
      code: 'J5-PWR',
      value: `${current.toFixed(2)} A`,
      subsystem: 'Power Bus & Torque Current',
    },
  };

  const sVib = getJointStatus('vibration');
  const sTemp = getJointStatus('temperature');
  const sRpm = getJointStatus('rpm');
  const sCurr = getJointStatus('current');

  return (
    <div className="hud-panel hud-corner bg-blueprint-panel p-4 flex flex-col h-full">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-[#223242] pb-3 mb-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00D9FF]">
            DIGITAL TWIN // KINEMATIC DIAGNOSTIC SCHEMATIC
          </div>
          <div className="font-display font-bold text-lg tracking-wide text-white mt-0.5">
            {robotId} — 6-AXIS ARTICULATED MANIPULATOR
          </div>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-[#090D12] border border-[#223242]">
          <span
            className="w-2.5 h-2.5 rounded-full animate-telemetry-pulse"
            style={{ backgroundColor: overallColor, boxShadow: `0 0 10px ${overallColor}` }}
          />
          <span className="font-mono text-xs font-semibold" style={{ color: overallColor }}>
            {operatingStatus} ({healthScore.toFixed(1)}%)
          </span>
        </div>
      </div>

      {/* Main SVG Digital Twin + Interactive Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 flex-1 items-center">
        <div className="xl:col-span-8 relative bg-[#090D12]/90 border border-[#1E2C3A] p-2 scanlines">
          {/* HUD corner labels */}
          <div className="flex justify-between font-mono text-[10px] text-[#4F657A] px-1">
            <span>VIEW: XZ-KINEMATIC ELEVATION</span>
            <span>SCALE 1:12 // LIVE SENSOR BINDING</span>
          </div>

          <svg viewBox="0 0 560 320" className="w-full h-64 md:h-72 select-none">
            <defs>
              <pattern id="twinGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="rgba(0,217,255,0.08)"
                  strokeWidth="0.7"
                />
              </pattern>
              <filter id="glowNode" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <rect width="560" height="320" fill="url(#twinGrid)" />

            {/* Floor datum line */}
            <line x1="30" y1="286" x2="530" y2="286" stroke="#283B4E" strokeWidth="1.5" strokeDasharray="6 4" />
            <text x="34" y="302" fill="#4F657A" fontSize="9" fontFamily="JetBrains Mono, monospace">
              DATUM Z=0.000m // FLOOR ANCHOR PLATE
            </text>

            {/* Reach envelope arc */}
            <path
              d="M 105 280 A 255 255 0 0 1 495 160"
              fill="none"
              stroke="rgba(0,217,255,0.16)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />

            {/* Pedestal Base (J1) */}
            <polygon points="118,286 222,286 208,246 132,246" fill="#18232D" stroke="#354B60" strokeWidth="1.5" />
            <rect x="142" y="218" width="56" height="28" fill="#111820" stroke="#00D9FF" strokeOpacity="0.45" strokeWidth="1.2" />

            {/* Shoulder Housing */}
            <rect x="148" y="182" width="44" height="36" fill="#1D2B38" stroke="#45607A" strokeWidth="1.5" />

            {/* Upper Arm Link (J2 -> J3) */}
            <polygon
              points="160,188 182,198 258,92 236,80"
              fill="#18232D"
              stroke="#45607A"
              strokeWidth="1.8"
            />
            {/* Hydraulic/servo strut */}
            <line x1="186" y1="192" x2="246" y2="108" stroke="#00D9FF" strokeOpacity="0.4" strokeWidth="2" />

            {/* Forearm Link (J3 -> J5) */}
            <polygon
              points="242,76 254,96 404,122 398,104"
              fill="#18232D"
              stroke="#45607A"
              strokeWidth="1.8"
            />
            <line x1="262" y1="84" x2="386" y2="108" stroke="#00D9FF" strokeOpacity="0.35" strokeWidth="1.5" />

            {/* Wrist & End-Effector Gripper */}
            <rect x="398" y="101" width="32" height="24" rx="2" fill="#111820" stroke="#45607A" strokeWidth="1.5" />
            <polygon points="430,104 468,94 474,101 440,111" fill="#223242" stroke="#00D9FF" strokeWidth="1.2" />
            <polygon points="430,122 468,132 474,125 440,115" fill="#223242" stroke="#00D9FF" strokeWidth="1.2" />
            <line x1="472" y1="113" x2="494" y2="113" stroke={overallColor} strokeWidth="1.2" strokeDasharray="3 2" />

            {/* Leader lines to callout coordinates */}
            <polyline points="170,236 90,236 74,218" fill="none" stroke={colorFor(sVib)} strokeOpacity="0.7" strokeWidth="1" />
            <polyline points="170,194 94,148 64,148" fill="none" stroke={colorFor(sTemp)} strokeOpacity="0.7" strokeWidth="1" />
            <polyline points="247,86 247,42 292,42" fill="none" stroke={colorFor(sRpm)} strokeOpacity="0.7" strokeWidth="1" />
            <polyline points="412,113 412,188 446,188" fill="none" stroke={colorFor(sCurr)} strokeOpacity="0.7" strokeWidth="1" />

            {/* Interactive Joint Hotspots */}
            {[
              { key: 'vibration' as JointKey, cx: 170, cy: 236, r: 13, status: sVib, tag: 'J1' },
              { key: 'temperature' as JointKey, cx: 170, cy: 194, r: 15, status: sTemp, tag: 'J2' },
              { key: 'rpm' as JointKey, cx: 247, cy: 86, r: 14, status: sRpm, tag: 'J3' },
              { key: 'current' as JointKey, cx: 412, cy: 113, r: 13, status: sCurr, tag: 'J5' },
            ].map((node) => {
              const col = colorFor(node.status);
              const isSel = selectedJoint === node.key;
              return (
                <g
                  key={node.key}
                  onClick={() => setSelectedJoint(node.key)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r={node.r + 6}
                    fill="none"
                    stroke={col}
                    strokeOpacity={isSel ? 0.9 : 0.3}
                    strokeWidth={isSel ? 1.5 : 1}
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r={node.r}
                    fill="#090D12"
                    stroke={col}
                    strokeWidth="2.2"
                    filter="url(#glowNode)"
                  />
                  <circle cx={node.cx} cy={node.cy} r={4} fill={col} />
                  <text
                    x={node.cx}
                    y={node.cy - node.r - 8}
                    textAnchor="middle"
                    fill={col}
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.tag}
                  </text>
                </g>
              );
            })}

            {/* Callout Badges */}
            <text x="16" y="210" fill={colorFor(sVib)} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              VIB {vibration.toFixed(2)} mm/s
            </text>
            <text x="16" y="142" fill={colorFor(sTemp)} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              TEMP {temperature.toFixed(1)} °C
            </text>
            <text x="298" y="45" fill={colorFor(sRpm)} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              DRIVE {rpm.toFixed(0)} RPM
            </text>
            <text x="450" y="191" fill={colorFor(sCurr)} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
              LOAD {current.toFixed(2)} A
            </text>
          </svg>
        </div>

        {/* Right Side: Joint Component Telemetry Matrix */}
        <div className="xl:col-span-4 space-y-2.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6B8096]">
            SUBSYSTEM NODE INSPECTOR
          </div>
          {(['vibration', 'temperature', 'rpm', 'current'] as JointKey[]).map((key) => {
            const meta = jointMeta[key];
            const status = getJointStatus(key);
            const col = colorFor(status);
            const active = selectedJoint === key;
            return (
              <button
                key={key}
                onClick={() => setSelectedJoint(key)}
                className={`w-full text-left p-2.5 border transition-colors ${
                  active
                    ? 'bg-[#18232D] border-[#00D9FF]/60'
                    : 'bg-[#0D131A] border-[#223242] hover:border-[#354B60]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold text-white">
                    {meta.code} // {meta.label}
                  </span>
                  <span className="font-mono text-[10px] font-bold" style={{ color: col }}>
                    {status}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[11px] text-[#8FA4B8]">{meta.subsystem}</span>
                  <span className="font-mono text-xs font-semibold text-[#00D9FF] tabular-nums">
                    {meta.value}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
