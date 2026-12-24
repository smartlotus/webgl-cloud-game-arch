# Headless WebGL Performance Testing Harness

> **Intended use / 用途**: Education, research, and authorized testing only. This repository is a reference implementation of a **performance-testing and QA-automation harness** for WebGL-heavy web applications running on GPU-less cloud servers. It uses only standard, documented browser-automation capabilities (Chrome DevTools Protocol, synthetic input events — the same class of technology as Playwright, Puppeteer and Selenium). Run it only against applications you own or are explicitly authorized to test. The bundled case study uses *Return Offer*, a free public browser game its author openly invites people to play.
>
> 本仓库仅供学习、研究与获得授权的测试使用。这是一套面向无 GPU 云服务器的 WebGL 重度网页**性能测试与 QA 自动化 harness** 参考实现，只使用浏览器官方文档化的自动化能力（CDP 调试协议、合成输入事件，与 Playwright/Puppeteer/Selenium 同类）。请仅对你拥有或明确获得授权的应用使用。

## What it does / 功能

Two-layer architecture for automated end-to-end testing of GPU-heavy web apps on cheap CPU-only cloud VMs:

1. **Render-throttled headless execution layer** — when software rendering (SwiftShader) makes a WebGL app run in slow-motion (<1 FPS), a small CDP request-interception service serves a modified copy of the app's script with the paint call skipped. The application's logic loop (requestAnimationFrame-driven simulation, timers, network) then executes at full real-time speed. This is a standard technique for CI performance testing: visuals are irrelevant to logic-level QA.
2. **State-driven automation layer** — an in-page test driver reads the application's own published debug state (the case-study game exposes it intentionally via its `?profile-campaign` flag) and emits keyboard events, enabling full end-to-end scenario testing without pixel scraping, OCR, or computer vision.

A watchdog service detects stalled application states and reloads/resumes automatically, so long test campaigns run unattended.

## Repository layout / 文件说明

| File | Purpose |
|---|---|
| `fetch_daemon_generic.py` | CDP interception service: serves the render-throttled script copy |
| `autopilot.js` | In-page test driver (state reader + input emitter) |
| `monitor.py` / `monitor2.py` | Progress logger + stall-detection watchdog |
| `hl_eval.py` / `hl_inject.py` | CDP evaluation helpers |
| `webgl_bench.html` | WebGL2 throughput benchmark for node selection |
| `setup_gpu_node.sh` / `launch_chrome_gpu.sh` | Optional GPU-node provisioning for real-time visual rendering |
| `ARCHITECTURE.md` | Full design document, measurements, and GPU streaming path |

## When to use which mode / 两种模式

- **Logic QA / soak testing**: CPU-only headless, render-throttled — cheapest, full simulation speed.
- **Visual validation / demo capture**: GPU cloud node + EGL-accelerated headless Chrome (`--use-angle=gl-egl`, no X server) + frame streaming. See `ARCHITECTURE.md`.

## Compliance / 合规

No exploits, no credential access, no anti-abuse bypass, no third-party systems. Authorized use only; respect each target site's terms of service.

## License

MIT — for educational and authorized testing use.
