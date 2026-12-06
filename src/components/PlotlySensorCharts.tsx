import React, { useEffect, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';
import type { AbnormalInterval, SensorThresholds } from '../types/telemetry';

interface SingleSensorChartProps {
  title: string;
  unit: string;
  timestamps: string[];
  values: number[];
  severities: string[];
  color: string;
  warnHigh?: number;
  critHigh?: number;
  warnLow?: number;
  critLow?: number;
  abnormalIntervals?: AbnormalInterval[];
  height?: number;
}

const SinglePlotlyChart: React.FC<SingleSensorChartProps> = ({
  title,
  unit,
  timestamps,
  values,
  severities,
  color,
  warnHigh,
  critHigh,
  warnLow,
  critLow,
  abnormalIntervals,
  height = 250,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    return () => {
      if (el) {
        Plotly.purge(el);
      }
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const anomX: string[] = [];
    const anomY: number[] = [];
    const anomText: string[] = [];

    for (let i = 0; i < timestamps.length; i++) {
      const sev = severities[i];
      if (sev && sev !== 'NOMINAL') {
        anomX.push(timestamps[i]);
        anomY.push(values[i]);
        anomText.push(`${sev}: ${values[i]} ${unit}`);
      }
    }

    const traces: Array<Record<string, unknown>> = [
      {
        x: timestamps,
        y: values,
        type: 'scatter',
        mode: 'lines',
        name: title,
        line: { color, width: 1.75 },
        hovertemplate: `%{y:.2f} ${unit}<br>%{x}<extra></extra>`,
      },
    ];

    if (anomX.length > 0) {
      traces.push({
        x: anomX,
        y: anomY,
        text: anomText,
        type: 'scatter',
        mode: 'markers',
        name: 'Abnormal',
        marker: { color: '#EF4444', size: 5.5, symbol: 'circle' },
        hovertemplate: '%{text}<br>%{x}<extra></extra>',
      });
    }

    const shapes: Array<Record<string, unknown>> = [];

    if (abnormalIntervals && abnormalIntervals.length > 0) {
      for (const iv of abnormalIntervals) {
        shapes.push({
          type: 'rect',
          xref: 'x',
          yref: 'paper',
          x0: iv.start_time,
          x1: iv.end_time,
          y0: 0,
          y1: 1,
          fillcolor:
            iv.severity === 'CRITICAL'
              ? 'rgba(239, 68, 68, 0.14)'
              : 'rgba(245, 158, 11, 0.12)',
          line: {
            color:
              iv.severity === 'CRITICAL'
                ? 'rgba(239, 68, 68, 0.4)'
                : 'rgba(245, 158, 11, 0.35)',
            width: 1,
          },
          layer: 'below',
        });
      }
    }

    const addHLine = (yVal: number | undefined, lineColor: string) => {
      if (yVal === undefined || yVal === null || yVal <= 0) return;
      shapes.push({
        type: 'line',
        xref: 'paper',
        yref: 'y',
        x0: 0,
        x1: 1,
        y0: yVal,
        y1: yVal,
        line: { color: lineColor, width: 1, dash: 'dot' },
      });
    };

    addHLine(warnHigh, '#F59E0B');
    addHLine(critHigh, '#EF4444');
    addHLine(warnLow, '#F59E0B');
    addHLine(critLow, '#EF4444');

    const layout: Record<string, unknown> = {
      height,
      margin: { l: 48, r: 16, t: 10, b: 32 },
      paper_bgcolor: '#13151A',
      plot_bgcolor: '#0C0D10',
      font: { family: 'JetBrains Mono, monospace', size: 10, color: '#8B95A5' },
      showlegend: false,
      xaxis: {
        gridcolor: '#1E222B',
        zeroline: false,
        tickfont: { size: 9 },
      },
      yaxis: {
        gridcolor: '#1E222B',
        zeroline: false,
        title: { text: unit, font: { size: 10, color: '#647082' } },
      },
      shapes,
      hovermode: 'x unified',
      hoverlabel: {
        bgcolor: '#191C23',
        bordercolor: '#343A48',
        font: { family: 'JetBrains Mono, monospace', size: 11, color: '#E4E7EC' },
      },
    };

    Plotly.react(el, traces, layout, {
      responsive: true,
      displayModeBar: 'hover',
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
    });

    const ro = new ResizeObserver(() => {
      if (containerRef.current) {
        Plotly.Plots.resize(containerRef.current);
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
    };
  }, [
    title,
    unit,
    timestamps,
    values,
    severities,
    color,
    warnHigh,
    critHigh,
    warnLow,
    critLow,
    abnormalIntervals,
    height,
  ]);

  return (
    <div className="hud-panel p-3.5">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-xs font-semibold text-white">{title}</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[10px] text-[#647082]">
          {warnHigh !== undefined && warnHigh > 0 && (
            <span className="text-[#F59E0B]">
              Warn {warnHigh}
              {unit}
            </span>
          )}
          {critHigh !== undefined && critHigh > 0 && (
            <span className="text-[#EF4444]">
              Crit {critHigh}
              {unit}
            </span>
          )}
        </div>
      </div>
      <div ref={containerRef} className="w-full" />
    </div>
  );
};

interface SensorChartGridProps {
  timestamps: string[];
  temperature: number[];
  vibration: number[];
  rpm: number[];
  current: number[];
  severities: string[];
  thresholds: SensorThresholds;
  abnormalIntervals?: AbnormalInterval[];
  height?: number;
}

export const PlotlySensorCharts: React.FC<SensorChartGridProps> = ({
  timestamps,
  temperature,
  vibration,
  rpm,
  current,
  severities,
  thresholds,
  abnormalIntervals,
  height = 240,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <SinglePlotlyChart
        title="Motor Temperature"
        unit="°C"
        timestamps={timestamps}
        values={temperature}
        severities={severities}
        color="#38BDF8"
        warnHigh={thresholds.temperature?.warn_high}
        critHigh={thresholds.temperature?.crit_high}
        abnormalIntervals={abnormalIntervals}
        height={height}
      />
      <SinglePlotlyChart
        title="Vibration RMS"
        unit="mm/s"
        timestamps={timestamps}
        values={vibration}
        severities={severities}
        color="#F59E0B"
        warnHigh={thresholds.vibration?.warn_high}
        critHigh={thresholds.vibration?.crit_high}
        abnormalIntervals={abnormalIntervals}
        height={height}
      />
      <SinglePlotlyChart
        title="Spindle / Joint RPM"
        unit="RPM"
        timestamps={timestamps}
        values={rpm}
        severities={severities}
        color="#22C55E"
        warnHigh={thresholds.rpm?.warn_high}
        critHigh={thresholds.rpm?.crit_high}
        warnLow={thresholds.rpm?.warn_low}
        critLow={thresholds.rpm?.crit_low}
        abnormalIntervals={abnormalIntervals}
        height={height}
      />
      <SinglePlotlyChart
        title="Motor Current"
        unit="A"
        timestamps={timestamps}
        values={current}
        severities={severities}
        color="#A78BFA"
        warnHigh={thresholds.current?.warn_high}
        critHigh={thresholds.current?.crit_high}
        abnormalIntervals={abnormalIntervals}
        height={height}
      />
    </div>
  );
};