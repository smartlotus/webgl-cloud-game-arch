#!/bin/bash
# Launch headless Chrome with NVIDIA GPU acceleration (ANGLE over EGL, no X server needed)
export DISPLAY=""
exec google-chrome \
  --headless=new \
  --no-sandbox \
  --disable-dev-shm-usage \
  --use-angle=gl-egl \
  --enable-gpu \
  --ignore-gpu-blocklist \
  --enable-unsafe-webgpu \
  --remote-debugging-port=9222 \
  --window-size=1600,900 \
  --user-data-dir=/tmp/chrome-gpu-profile \
  "$@"
