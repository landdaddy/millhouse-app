#!/bin/bash
# Millhouse Built — Local Server Launcher
# Double-click this file to start the app server

cd "$(dirname "$0")"

# Find local IP
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "unknown")
PORT=8080

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  MILLHOUSE BUILT — Operations"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "  Desktop:  http://localhost:$PORT"
echo "  Phone:    http://$IP:$PORT"
echo ""
echo "  Both devices must be on the same WiFi."
echo "  Press Ctrl+C to stop the server."
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Open in browser automatically
sleep 1
open "http://localhost:$PORT"

# Start server
python3 -m http.server $PORT
