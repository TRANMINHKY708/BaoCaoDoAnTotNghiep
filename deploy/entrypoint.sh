#!/bin/sh
set -eu

export PORT="${PORT:-7860}"
export BACKEND_HOST="127.0.0.1"
export BACKEND_PORT="8000"

envsubst '${PORT}' < /app/deploy/nginx.conf.template > /tmp/nginx.conf

python -m scripts.run_production &
BACKEND_PID=$!

cleanup() {
    kill -TERM "$BACKEND_PID" 2>/dev/null || true
    wait "$BACKEND_PID" 2>/dev/null || true
}
trap cleanup INT TERM

echo "Waiting for MK eAI backend on http://127.0.0.1:${BACKEND_PORT}/api/v1/health ..."
i=0
while [ "$i" -lt 180 ]; do
    if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
        echo "Backend exited prematurely during startup." >&2
        wait "$BACKEND_PID"
        exit 1
    fi
    if python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=2)" 2>/dev/null; then
        echo "Backend is healthy. Starting Nginx on port ${PORT}..."
        break
    fi
    i=$((i + 1))
    sleep 1
done

if [ "$i" -ge 180 ]; then
    echo "Timed out waiting for backend health check." >&2
    cleanup
    exit 1
fi

nginx -c /tmp/nginx.conf -g "daemon off;" &
NGINX_PID=$!

trap 'kill -TERM "$NGINX_PID" "$BACKEND_PID" 2>/dev/null || true' INT TERM

wait "$NGINX_PID"
EXIT_CODE=$?
cleanup
exit "$EXIT_CODE"
