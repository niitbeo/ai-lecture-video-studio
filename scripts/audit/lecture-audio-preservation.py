"""Compare every half-second of speech in an exported lecture with its source recording."""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import correlate, correlation_lags


def decode(path, rate):
    result = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar",
        str(rate), "-f", "f32le", "pipe:1",
    ])
    return np.frombuffer(result, dtype="<f4").astype(np.float64)


def compare(reference, export, rate=16000):
    if min(reference.size, export.size) < rate // 2:
        raise ValueError("Audio is too short for a half-second comparison")
    correlation = correlate(export, reference, mode="full", method="fft")
    lags = correlation_lags(export.size, reference.size)
    near = np.abs(lags) <= rate // 4
    offset = int(lags[near][np.argmax(correlation[near])])
    aligned = np.zeros_like(reference)
    start = max(0, -offset)
    end = min(reference.size, export.size - offset)
    aligned[start:end] = export[start + offset:end + offset]
    windows = []
    half_second = rate // 2
    for i in range(0, reference.size, half_second):
        a = reference[i:i + half_second]
        b = aligned[i:i + half_second]
        if np.mean(a ** 2) < 1e-7:
            continue
        score = np.dot(a, b) / max(np.linalg.norm(a) * np.linalg.norm(b), 1e-12)
        windows.append({"startSeconds": i / rate, "correlation": round(float(score), 5)})
    return {"referenceSeconds": reference.size / rate, "exportSeconds": export.size / rate,
            "offsetMs": offset * 1000 / rate, "speechWindows": windows,
            "passed": bool(windows and min(w["correlation"] for w in windows) >= 0.95)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("export", type=Path)
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    result = compare(decode(args.source, 16000), decode(args.export, 16000))
    args.report.write_text(json.dumps(result, indent=2) + "\n")
    raise SystemExit(0 if result["passed"] else 1)
