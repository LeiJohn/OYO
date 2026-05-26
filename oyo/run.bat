@echo off
title OYO Hotel Replica Server
echo ===================================================
echo   OYO Hotel Replica Local Web Server
echo ===================================================
echo.
echo   [+] Starting Python HTTP server on port 8000...
echo   [+] Access the website at: http://localhost:8000
echo.
echo   (Press Ctrl+C to stop the server at any time)
echo ===================================================
echo.
python -m http.server 8000
