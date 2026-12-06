from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

import pymupdf 

from .database import REPORTS_DIR, ensure_dirs, save_report, utc_now_iso

C_DARK_BG = (0.05, 0.06, 0.08)
C_PANEL = (0.10, 0.11, 0.14)
C_BORDER = (0.18, 0.21, 0.26)
C_TEXT = (0.10, 0.12, 0.16)
C_MUTED = (0.38, 0.43, 0.50)
C_WHITE = (1.0, 1.0, 1.0)
C_ACCENT = (0.22, 0.62, 0.88)
C_GREEN = (0.13, 0.65, 0.34)
C_AMBER = (0.85, 0.54, 0.05)
C_RED = (0.86, 0.22, 0.22)
C_LIGHT_BG = (0.96, 0.97, 0.98)


def _risk_color(risk: str) -> tuple[float, float, float]:
    r = risk.upper()
    if r == "CRITICAL":
        return C_RED
    if r in ("HIGH", "MODERATE"):
        return C_AMBER
    return C_GREEN


def _draw_sensor_chart(
    page: pymupdf.Page,
    rect: pymupdf.Rect,
    title: str,
    unit: str,
    values: List[float],
    severities: List[str],
    warn_high: float | None,
    crit_high: float | None,
    line_color: tuple[float, float, float],
) -> None:
    page.draw_rect(rect, color=C_BORDER, fill=C_LIGHT_BG, width=0.8)
    page.insert_text(
        pymupdf.Point(rect.x0 + 8, rect.y0 + 13),
        f"{title} ({unit})",
        fontsize=8.5,
        fontname="helv",
        color=C_TEXT,
    )

    if not values:
        return

    plot = pymupdf.Rect(rect.x0 + 36, rect.y0 + 20, rect.x1 - 10, rect.y1 - 14)
    vals = list(values)
    vmin = min(vals)
    vmax = max(vals)
    if warn_high is not None and warn_high > 0:
        vmax = max(vmax, warn_high * 1.05)
    if crit_high is not None and crit_high > 0:
        vmax = max(vmax, crit_high * 1.05)
    if vmax <= vmin:
        vmax = vmin + 1.0
    pad = (vmax - vmin) * 0.08
    ymin = vmin - pad
    ymax = vmax + pad

    def to_xy(idx: int, val: float) -> pymupdf.Point:
        px = plot.x0 + (idx / max(1, len(vals) - 1)) * plot.width
        py = plot.y1 - ((val - ymin) / (ymax - ymin)) * plot.height
        return pymupdf.Point(px, max(plot.y0, min(plot.y1, py)))

    for frac in (0.0, 0.5, 1.0):
        gy = plot.y1 - frac * plot.height
        gval = ymin + frac * (ymax - ymin)
        page.draw_line(
            pymupdf.Point(plot.x0, gy),
            pymupdf.Point(plot.x1, gy),
            color=(0.86, 0.89, 0.92),
            width=0.5,
        )
        page.insert_text(
            pymupdf.Point(rect.x0 + 4, gy + 3),
            f"{gval:.1f}",
            fontsize=6.5,
            color=C_MUTED,
        )

    n = len(vals)
    col_w = max(1.0, plot.width / max(1, n - 1))
    for i, sev in enumerate(severities):
        if sev in ("CRITICAL", "WARNING", "ANOMALY"):
            sx = plot.x0 + (i / max(1, n - 1)) * plot.width
            fill_c = (1.0, 0.88, 0.88) if sev == "CRITICAL" else (1.0, 0.94, 0.82)
            band = pymupdf.Rect(sx - col_w * 0.5, plot.y0, sx + col_w * 0.5, plot.y1)
            page.draw_rect(band, color=None, fill=fill_c, width=0)

    if warn_high is not None and ymin <= warn_high <= ymax:
        wy = to_xy(0, warn_high).y
        page.draw_line(
            pymupdf.Point(plot.x0, wy),
            pymupdf.Point(plot.x1, wy),
            color=C_AMBER,
            width=0.6,
            dashes="[3 2] 0",
        )
    if crit_high is not None and ymin <= crit_high <= ymax:
        cy = to_xy(0, crit_high).y
        page.draw_line(
            pymupdf.Point(plot.x0, cy),
            pymupdf.Point(plot.x1, cy),
            color=C_RED,
            width=0.6,
            dashes="[3 2] 0",
        )

    step = max(1, n // 250)
    pts = [to_xy(i, vals[i]) for i in range(0, n, step)]
    if (n - 1) % step != 0:
        pts.append(to_xy(n - 1, vals[-1]))

    for a, b in zip(pts[:-1], pts[1:]):
        page.draw_line(a, b, color=line_color, width=1.1)

    page.draw_rect(plot, color=(0.76, 0.80, 0.85), width=0.6)


def generate_pdf_report(analysis: Dict[str, Any]) -> Dict[str, Any]:
    ensure_dirs()
    report_id = (
        f"RPT-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:5].upper()}"
    )
    filename = f"RoboSentinel_{analysis['robot_id']}_{report_id}.pdf"
    file_path = REPORTS_DIR / filename

    doc = pymupdf.open()
    try:
        page = doc.new_page(width=595, height=842)
        margin = 34

        banner = pymupdf.Rect(0, 0, 595, 86)
        page.draw_rect(banner, color=None, fill=C_DARK_BG)
        page.draw_line(pymupdf.Point(0, 86), pymupdf.Point(595, 86), color=C_ACCENT, width=2.0)

        page.insert_text(
            pymupdf.Point(margin, 32),
            "RoboSentinel — Maintenance Engineering Report",
            fontsize=14,
            fontname="helv",
            color=C_WHITE,
        )
        page.insert_text(
            pymupdf.Point(margin, 50),
            f"UNIT: {analysis['robot_id']}   |   REPORT ID: {report_id}   |   SOURCE: {analysis['source_type'].upper()}",
            fontsize=8.5,
            fontname="cour",
            color=(0.45, 0.78, 0.98),
        )
        page.insert_text(
            pymupdf.Point(margin, 66),
            f"GENERATED UTC: {utc_now_iso()}   |   ANALYSIS ID: {analysis['id']}",
            fontsize=7.8,
            fontname="cour",
            color=(0.72, 0.77, 0.83),
        )

        y = 104

        card_w = (595 - 2 * margin - 18) / 4
        kpis = [
            ("HEALTH SCORE", f"{analysis['health_score']:.1f} / 100", _risk_color(analysis["risk_classification"])),
            ("RISK LEVEL", analysis["risk_classification"], _risk_color(analysis["risk_classification"])),
            ("OPERATING STATUS", analysis["operating_status"], C_TEXT),
            ("ANOMALIES / TOTAL", f"{analysis['abnormal_readings']} / {analysis['total_readings']}", C_ACCENT),
        ]
        for idx, (label, val, col) in enumerate(kpis):
            x0 = margin + idx * (card_w + 6)
            box = pymupdf.Rect(x0, y, x0 + card_w, y + 48)
            page.draw_rect(box, color=C_BORDER, fill=C_LIGHT_BG, width=0.8)
            page.insert_text(pymupdf.Point(x0 + 8, y + 16), label, fontsize=7, fontname="helv", color=C_MUTED)
            page.insert_text(pymupdf.Point(x0 + 8, y + 36), val, fontsize=11.5, fontname="helv", color=col)

        y += 64

        page.insert_text(
            pymupdf.Point(margin, y),
            "1. SENSOR TELEMETRY TRENDS & ANOMALY WINDOWS",
            fontsize=10.5,
            fontname="helv",
            color=C_TEXT,
        )
        y += 8

        series = analysis.get("telemetry_series", {})
        thresholds = analysis.get("ml_summary", {}).get("thresholds_applied", {})
        sevs = series.get("severity", [])

        chart_w = (595 - 2 * margin - 10) / 2
        chart_h = 108
        chart_specs = [
            ("temperature", "Motor Temperature", "°C", (0.14, 0.55, 0.82)),
            ("vibration", "Vibration RMS", "mm/s", (0.85, 0.48, 0.06)),
            ("rpm", "Drive RPM", "RPM", (0.12, 0.62, 0.34)),
            ("current", "Motor Current", "A", (0.52, 0.34, 0.78)),
        ]
        for i, (key, title, unit, col) in enumerate(chart_specs):
            row = i // 2
            col_i = i % 2
            cx = margin + col_i * (chart_w + 10)
            cy = y + row * (chart_h + 8)
            tcfg = thresholds.get(key, {})
            _draw_sensor_chart(
                page=page,
                rect=pymupdf.Rect(cx, cy, cx + chart_w, cy + chart_h),
                title=title,
                unit=unit,
                values=series.get(key, []),
                severities=sevs,
                warn_high=tcfg.get("warn_high"),
                crit_high=tcfg.get("crit_high"),
                line_color=col,
            )

        y += 2 * chart_h + 24

        page.insert_text(
            pymupdf.Point(margin, y),
            "2. STATISTICAL SENSOR SUMMARY",
            fontsize=10.5,
            fontname="helv",
            color=C_TEXT,
        )
        y += 8

        cols_x = [margin, margin + 125, margin + 185, margin + 245, margin + 305, margin + 365, margin + 430, margin + 485]
        headers = ["Sensor", "Mean", "Min", "Max", "P95", "Trend", "Warn", "Crit"]
        hdr_rect = pymupdf.Rect(margin, y, 595 - margin, y + 18)
        page.draw_rect(hdr_rect, color=None, fill=C_PANEL)
        for hx, htxt in zip(cols_x, headers):
            page.insert_text(pymupdf.Point(hx + 4, y + 12), htxt, fontsize=7.5, fontname="helv", color=C_WHITE)
        y += 18

        stats = analysis.get("sensor_stats", {})
        for s_key in ("temperature", "vibration", "rpm", "current"):
            if s_key not in stats:
                continue
            st = stats[s_key]
            row_rect = pymupdf.Rect(margin, y, 595 - margin, y + 17)
            page.draw_rect(row_rect, color=(0.85, 0.88, 0.91), fill=C_WHITE, width=0.5)
            row_vals = [
                f"{st['label']} ({st['unit']})",
                f"{st['mean']:.2f}",
                f"{st['min']:.2f}",
                f"{st['max']:.2f}",
                f"{st['p95']:.2f}",
                st["trend_direction"],
                str(st["warning_breaches"]),
                str(st["critical_breaches"]),
            ]
            for rx, rtxt in zip(cols_x, row_vals):
                page.insert_text(pymupdf.Point(rx + 4, y + 12), rtxt[:24], fontsize=7.5, fontname="cour", color=C_TEXT)
            y += 17

        y += 16

        page.insert_text(
            pymupdf.Point(margin, y),
            "3. DETECTED ABNORMAL TIME INTERVALS",
            fontsize=10.5,
            fontname="helv",
            color=C_TEXT,
        )
        y += 12
        intervals = analysis.get("abnormal_intervals", [])
        if not intervals:
            page.insert_text(
                pymupdf.Point(margin + 6, y),
                "No abnormal intervals detected during this telemetry window.",
                fontsize=8.5,
                color=C_GREEN,
            )
            y += 16
        else:
            for iv in intervals[:6]:
                if y > 770:
                    page = doc.new_page(width=595, height=842)
                    y = 44
                line = (
                    f"[{iv['severity']}] {iv['start_time'][:19]}Z -> {iv['end_time'][:19]}Z "
                    f"({iv['reading_count']} pts, {iv['duration_seconds']:.0f}s) | "
                    f"Peak T:{iv['peak_temperature']}°C V:{iv['peak_vibration']}mm/s I:{iv['peak_current']}A"
                )
                page.insert_text(pymupdf.Point(margin + 4, y), line[:102], fontsize=7.6, fontname="cour", color=C_TEXT)
                y += 12

        page2 = doc.new_page(width=595, height=842)
        y = 42
        page2.draw_rect(pymupdf.Rect(0, 0, 595, 30), color=None, fill=C_DARK_BG)
        page2.insert_text(
            pymupdf.Point(margin, 20),
            f"RoboSentinel — Technical Diagnosis & Corrective Plan ({report_id})",
            fontsize=9,
            fontname="helv",
            color=C_WHITE,
        )

        diag = analysis.get("ai_diagnosis", {})
        page2.insert_text(
            pymupdf.Point(margin, y + 10),
            "4. PREDICTIVE DIAGNOSTIC SUMMARY",
            fontsize=10.5,
            fontname="helv",
            color=C_TEXT,
        )
        y += 18
        page2.insert_text(
            pymupdf.Point(margin, y),
            f"Engine: {diag.get('provider', 'deterministic').upper()} ({diag.get('model', 'RoboSentinel')}) | Status: {diag.get('status', 'ACTIVE')}",
            fontsize=8,
            fontname="cour",
            color=C_ACCENT,
        )
        y += 14

        exec_box = pymupdf.Rect(margin, y, 595 - margin, y + 60)
        page2.draw_rect(exec_box, color=C_BORDER, fill=C_LIGHT_BG, width=0.8)
        page2.insert_textbox(
            pymupdf.Rect(margin + 8, y + 6, 595 - margin - 8, y + 56),
            diag.get("executive_summary", ""),
            fontsize=8.5,
            fontname="helv",
            color=C_TEXT,
        )
        y += 74

        page2.insert_text(
            pymupdf.Point(margin, y),
            "5. POTENTIAL ROOT CAUSES & EVIDENCE",
            fontsize=10.5,
            fontname="helv",
            color=C_TEXT,
        )
        y += 12
        for rc in diag.get("root_causes", [])[:5]:
            if y > 710:
                page2 = doc.new_page(width=595, height=842)
                y = 44
            block = pymupdf.Rect(margin, y, 595 - margin, y + 58)
            page2.draw_rect(block, color=(0.82, 0.85, 0.89), fill=C_WHITE, width=0.6)
            page2.insert_text(
                pymupdf.Point(margin + 6, y + 13),
                f"[{rc.get('likelihood', 'MODERATE')}] {rc.get('title', 'Finding')}",
                fontsize=8.8,
                fontname="helv",
                color=C_TEXT,
            )
            page2.insert_textbox(
                pymupdf.Rect(margin + 6, y + 17, 595 - margin - 6, y + 55),
                f"Mechanism: {rc.get('mechanism', '')}\nEvidence: {rc.get('evidence', '')}",
                fontsize=7.6,
                fontname="helv",
                color=C_MUTED,
            )
            y += 64

        y += 6
        if y > 670:
            page2 = doc.new_page(width=595, height=842)
            y = 44

        page2.insert_text(
            pymupdf.Point(margin, y),
            "6. RECOMMENDED CORRECTIVE ACTIONS",
            fontsize=10.5,
            fontname="helv",
            color=C_TEXT,
        )
        y += 12
        for act in diag.get("corrective_actions", [])[:6]:
            if y > 730:
                page2 = doc.new_page(width=595, height=842)
                y = 44
            ablock = pymupdf.Rect(margin, y, 595 - margin, y + 40)
            page2.draw_rect(ablock, color=(0.82, 0.85, 0.89), fill=C_LIGHT_BG, width=0.6)
            page2.insert_text(
                pymupdf.Point(margin + 6, y + 12),
                f"[{act.get('priority', 'HIGH')}] Target: {act.get('target_component', 'Subsystem')}",
                fontsize=8.2,
                fontname="helv",
                color=C_TEXT,
            )
            page2.insert_textbox(
                pymupdf.Rect(margin + 6, y + 16, 595 - margin - 6, y + 38),
                f"{act.get('action', '')} — {act.get('rationale', '')}",
                fontsize=7.6,
                fontname="helv",
                color=C_MUTED,
            )
            y += 45

        y += 8
        if y > 710:
            page2 = doc.new_page(width=595, height=842)
            y = 44

        conf = diag.get("confidence_assessment", {})
        page2.insert_text(
            pymupdf.Point(margin, y),
            "7. DIAGNOSTIC CONFIDENCE & UNCERTAINTY",
            fontsize=10.5,
            fontname="helv",
            color=C_TEXT,
        )
        y += 12
        unc_text = (
            f"Confidence Level: {conf.get('level', 'Uncalibrated')}\n"
            f"{conf.get('explanation', '')}\n"
            + "\n".join(f"- {u}" for u in diag.get("uncertainty_notes", [])[:4])
        )
        ubox = pymupdf.Rect(margin, y, 595 - margin, y + 92)
        page2.draw_rect(ubox, color=C_BORDER, fill=C_WHITE, width=0.6)
        page2.insert_textbox(
            pymupdf.Rect(margin + 8, y + 6, 595 - margin - 8, y + 88),
            unc_text,
            fontsize=7.6,
            fontname="helv",
            color=C_TEXT,
        )

        total_pages = len(doc)
        for idx, p in enumerate(doc):
            p.insert_text(
                pymupdf.Point(margin, 824),
                f"RoboSentinel Predictive Maintenance Console  |  {analysis['robot_id']}  |  Page {idx + 1} of {total_pages}",
                fontsize=7.2,
                fontname="cour",
                color=C_MUTED,
            )

        doc.save(str(file_path))
    finally:
        doc.close()

    report_meta = {
        "id": report_id,
        "analysis_id": analysis["id"],
        "source_type": analysis["source_type"],
        "robot_id": analysis["robot_id"],
        "title": f"{analysis['robot_id']} Maintenance Report ({analysis['source_type'].upper()})",
        "health_score": analysis["health_score"],
        "risk_classification": analysis["risk_classification"],
        "filename": filename,
        "file_path": str(file_path),
        "created_at": utc_now_iso(),
    }
    save_report(report_meta)
    return report_meta