#!/bin/bash
# Setup script for GPU-accelerated headless Chrome WebGL node (Ubuntu 24.04, NVIDIA)
set -ex
export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y wget curl gnupg ca-certificates python3 python3-pip unzip xdg-utils

# NVIDIA driver (headless EGL capable)
apt-get install -y ubuntu-drivers-common
ubuntu-drivers install || apt-get install -y nvidia-driver-570-server || apt-get install -y nvidia-driver-550-server
nvidia-smi -pm 1 || true

# Google Chrome
if ! command -v google-chrome >/dev/null; then
  wget -q https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb -O /tmp/chrome.deb
  apt-get install -y /tmp/chrome.deb
fi

# libs Chrome needs for GL/EGL
apt-get install -y libegl1 libgl1 libgles2 libglvnd0 libvulkan1 mesa-utils vulkan-tools

echo "SETUP_DONE"
nvidia-smi || true
