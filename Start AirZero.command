#!/bin/bash
# Doppelklick: startet den kleinen Server (falls er nicht läuft) und öffnet die Seite
cd "$(dirname "$0")"
curl -s -m 1 -o /dev/null http://127.0.0.1:8860/ || { nohup python3 server.py >/dev/null 2>&1 & sleep 1; }
open http://127.0.0.1:8860/
