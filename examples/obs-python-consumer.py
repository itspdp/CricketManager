"""
CricPulse OS — Python Live Score API Consumer Example
Writes plain-text feed files for OBS Studio 'Text (GDI+)' sources.
Usage: python obs-python-consumer.py "https://your-site.pages.dev/api/v1/live/MATCH_ID?token=TOKEN"
"""
import json
import sys
import time
import urllib.request
from pathlib import Path

OUT_DIR = Path("./obs_text_feeds")
OUT_DIR.mkdir(exist_ok=True)


def poll_score(api_url: str, interval_sec: float = 1.5) -> None:
    last_nonce = None
    print(f"Listening to CricPulse Live API: {api_url}")
    while True:
        try:
            with urllib.request.urlopen(api_url, timeout=5) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            bat = data.get("batting_team", {})
            score = data.get("score_summary", {})
            striker = data.get("striker") or {}
            bowler = data.get("bowler") or {}

            score_line = f"{bat.get('short_code', 'BAT')} {score.get('runs', 0)}/{score.get('wickets', 0)} ({score.get('overs_str', '0.0')})"
            (OUT_DIR / "score.txt").write_text(score_line, encoding="utf-8")
            (OUT_DIR / "striker.txt").write_text(f"{striker.get('name', '-')} {striker.get('runs', 0)}({striker.get('balls', 0)})", encoding="utf-8")
            (OUT_DIR / "bowler.txt").write_text(f"{bowler.get('name', '-')} {bowler.get('wickets', 0)}-{bowler.get('runs', 0)} ({bowler.get('overs', '0.0')})", encoding="utf-8")
            (OUT_DIR / "equation.txt").write_text(data.get("equation", ""), encoding="utf-8")

            ev = data.get("last_event") or {}
            if ev.get("nonce") and ev["nonce"] != last_nonce:
                last_nonce = ev["nonce"]
                print(f"[EVENT] {ev.get('type')} -> {score_line} | {ev.get('label', '')}")
        except Exception as exc:
            print(f"[WARN] Fetch failed: {exc}")
        time.sleep(interval_sec)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Provide full API URL with ?token=...")
        sys.exit(1)
    poll_score(sys.argv[1])
