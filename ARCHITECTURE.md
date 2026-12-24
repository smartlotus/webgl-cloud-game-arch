# 云端流畅运行重度 WebGL 网页（3D 浏览器游戏）的架构方案

> **用途声明**：本文档仅供学习研究与授权安全测试。所有方法均在自有浏览器会话与进程内执行，遵循 Chrome 官方调试协议（CDP），不涉及攻击、绕过或第三方数据访问。对其他任何应用使用前请获得明确授权并遵守其服务条款。

## 问题
在普通无 GPU 的云 VM 上运行 Return Offer 这类 Three.js 开放世界游戏：
- Chrome 只能用 SwiftShader（CPU 软件渲染）
- 实测：1280×800 下约 0.3–1 FPS，且 dt clamp 导致游戏进入慢动作（游戏时间流速只有真实时间的 ~1/12）
- 即使把渲染分辨率降到 0.05× 也无改善——瓶颈是顶点处理/场景复杂度，不是填充率

## 实测基线（本 Devin VM，8 vCPU，无 GPU）
- `WebGL renderer`: `ANGLE (Google, Vulkan (SwiftShader Device (Subzero)), SwiftShader driver)`
- 游戏内 rAF：~0.3–1 FPS；渲染分辨率缩放无效
- 绕过渲染（跳帧补丁）后逻辑循环可跑 60 FPS——证明瓶颈完全在 GPU 渲染路径

## 方案对比

| 方案 | 成本 | 可行性 | 结论 |
|---|---|---|---|
| 本机 SwiftShader | 免费 | 0.3-1 FPS，不可用 | 否决 |
| Vultr Cloud GPU (NVIDIA A16 1/4卡, 16GB VRAM, 6 vCPU, 60GB RAM) | $0.471/hr | 实测中 | 采用（测试） |
| Vultr L40S | $1.671/hr | 更强但贵 | 备选 |
| Kaggle 免费 T4 | 免费(30h/周) | 无公网入口、编排困难；适合纯自动化不适合交互 | 备选（批处理场景） |
| vast.ai / RunPod RTX 4090 | ~$0.3-0.5/hr | 需要额外账号 | 备选 |

## 架构（GPU 节点）
```
+--------------------+        CDP (9222)         +------------------+
| 控制端 (任意机器)   |  <--------------------->  | GPU 云节点        |
| Python/CDP 客户端   |   SSH 隧道或直接 TCP      | Ubuntu 24.04      |
| 自动驾驶/键盘输入   |                           | NVIDIA 驱动 570+  |
+--------------------+                           | headless Chrome   |
                                                 | --use-angle=gl-egl|
                                                 +------------------+
```
关键设计点：
1. **headless=new + `--use-angle=gl-egl`**：ANGLE 直接走 NVIDIA EGL（`EGL_PLATFORM_DEVICE`），完全不需要 X server / 桌面。这是无显示服务器环境 GPU 渲染的关键。
2. NVIDIA EGL 需要：`nvidia-driver` + `libnvidia-eglcore` + glvnd vendor json；`nvidia-modprobe` 创建 /dev/nvidia*。
3. 输入自动化：CDP `Input.dispatchKeyEvent`（trusted events），游戏无法分辨。
4. 若需要真人交互玩：可选叠加层——Xorg + Selkies-GStreamer (WebRTC 低延迟) 或 noVNC；GPU 渲染到 X 用 EGL/GLX。
5. 成本控制：按小时计费，测完即销毁。

## 验证指标
- `UNMASKED_RENDERER_WEBGL` 应为 NVIDIA 而非 SwiftShader
- WebGL benchmark FPS、实际游戏 FPS
