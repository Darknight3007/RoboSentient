from __future__ import annotations

import io
from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd


def generate_sample_telemetry_csv(robot_id: str = "RB-001") -> str:
    """
    Generate a deterministic, realistic industrial robot telemetry CSV
    with nominal baseline, bearing vibration anomaly, and thermal/overload episode.
    """
    rng = np.random.default_rng(42)
    n = 360
    start = datetime(2026, 11, 29, 8, 0, 0, tzinfo=timezone.utc)
    timestamps = [(start + timedelta(seconds=10 * i)).isoformat() for i in range(n)]

    temp = 54.0 + rng.normal(0.0, 0.7, n)
    vib = 1.65 + rng.normal(0.0, 0.14, n)
    rpm = 1450.0 + rng.normal(0.0, 14.0, n)
    current = 12.4 + rng.normal(0.0, 0.35, n)
    load_pct = 58.0 + rng.normal(0.0, 1.8, n)

    # Episode 1: Progressive Bearing Degradation & Harmonic Vibration (idx 130..195)
    for i in range(130, 195):
        prog = (i - 130) / 64.0
        envelope = np.sin(np.pi * prog)
        vib[i] += 4.9 * envelope + rng.normal(0.0, 0.35)
        temp[i] += 9.5 * prog + rng.normal(0.0, 0.4)
        current[i] += 2.6 * envelope + rng.normal(0.0, 0.2)
        rpm[i] -= 75.0 * envelope

    # Episode 2: Excessive Motor Load + Overheating Surge (idx 245..325)
    for i in range(245, 325):
        prog = (i - 245) / 79.0
        ramp = min(1.0, prog * 1.4) if prog < 0.75 else max(0.25, 1.0 - (prog - 0.75) * 3.0)
        load_pct[i] += 36.0 * ramp
        current[i] += 13.8 * ramp + rng.normal(0.0, 0.5)
        temp[i] += 33.0 * ramp + rng.normal(0.0, 0.6)
        rpm[i] -= 520.0 * ramp + rng.normal(0.0, 18.0)
        vib[i] += 1.5 * ramp

    df = pd.DataFrame(
        {
            "timestamp": timestamps,
            "robot_id": [robot_id] * n,
            "temperature": np.round(temp, 2),
            "vibration": np.round(np.clip(vib, 0.1, 25.0), 3),
            "rpm": np.round(np.clip(rpm, 100.0, 3000.0), 1),
            "current": np.round(np.clip(current, 0.5, 60.0), 2),
            "load_percentage": np.round(np.clip(load_pct, 5.0, 100.0), 1),
        }
    )

    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue()
