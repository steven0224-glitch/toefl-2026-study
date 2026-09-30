#!/usr/bin/env bash
# start.sh — macOS 런처 (start.bat 대응, 2026-09-25). 표준 라이브러리만 쓰므로 시스템 python3 로 충분.
cd "$(dirname "$0")" && exec python3 server.py "$@"
