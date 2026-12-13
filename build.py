#!/usr/bin/env python3
"""
build.py — scan assets/music/ and write assets/music/tracks.json
Run after adding/removing audio files:
    python build.py
    (or double-click build.bat on Windows)
"""

import json, os, pathlib, urllib.parse, datetime

MUSIC_DIR = pathlib.Path(__file__).resolve().parent / "assets" / "music"
EXTS = {".mp3", ".m4a", ".ogg", ".wav", ".flac", ".opus", ".aac", ".weba"}

def main():
    tracks = []
    for f in sorted(MUSIC_DIR.iterdir()):
        if f.suffix.lower() in EXTS and f.is_file():
            title = f.stem                              # filename without extension
            rel   = "./assets/music/" + urllib.parse.quote(f.name, safe="")
            tracks.append({"src": rel, "title": title})

    out = MUSIC_DIR / "tracks.json"
    payload = {
        "_generatedAt": datetime.datetime.now().isoformat(timespec="seconds"),
        "tracks": tracks
    }
    out.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[build] wrote {len(tracks)} track(s) → {out}")

if __name__ == "__main__":
    main()
