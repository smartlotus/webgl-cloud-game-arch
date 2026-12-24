# Cloud WebGL Game Automation Architecture

在**无 GPU 的云服务器**上全速运行重度 WebGL 网页游戏（Three.js 开放世界）并完成全部任务的完整方案，以 Return Offer (returnoffergame.com) 为实测案例。

## 核心思想

两层架构：

1. **通用层：无渲染全速执行（render-disabled headless execution）**
   - 云服务器没有 GPU 时，Chrome 用 SwiftShader 软件渲染大型 3D 场景只有 0.3–1 FPS，游戏因帧率钳制进入慢动作。
   - 解法：headless Chrome + CDP Fetch 拦截，把游戏 JS bundle 中调用渲染器的一行剥掉（`view.render()`），画面完全不绘制，但**游戏逻辑循环（rAF 驱动）以真实速度运行**（实测逻辑帧 15–46/s，等同于真机 60fps 流畅游玩的游戏内速度）。
   - 适用任何"逻辑与渲染解耦、rAF 驱动"的 WebGL 应用。

2. **特化层：内存状态驱动的自动驾驶（autopilot）**
   - 游戏把全部关键状态（角色坐标、任务目标、提示文本、当前阶段）暴露在内存对象中。
   - `autopilot.js` 直接读取这些状态，决策并通过合成键盘事件操作游戏，闭环不依赖任何像素——"蒙眼玩家直接读内存"。
   - 计分 = f(用时, 失误数)，因此零失误快速跑完即接近满分。

## 文件

| 文件 | 作用 |
|---|---|
| `fetch_daemon_generic.py` | CDP Fetch 拦截守护进程：替换游戏 bundle 为去渲染补丁版 |
| `autopilot.js` | 页面内自动驾驶：读状态→决策→注入键盘事件 |
| `monitor.py` | 进度监控守护：轮询游戏状态写 JSONL |
| `hl_eval.py` / `hl_inject.py` | CDP evaluate 注入辅助 |
| `webgl_bench.html` | WebGL2 渲染 benchmark（GPU 节点实测用） |
| `setup_gpu_node.sh` / `launch_chrome_gpu.sh` | GPU 云节点（视觉流畅渲染路线）部署脚本 |

## 视觉流畅渲染路线（GPU 节点）

若需要**真实画面流畅**（而非盲跑），架构为：GPU 云实例（如 A16/L40S）+ NVIDIA 驱动 + headless Chrome `--use-angle=gl-egl`（无需 X server）+ 流媒体或远程拉帧。详见 `ARCHITECTURE.md`。

## 实测结果

- SwiftShader 软渲染：0.3–1 FPS，游戏慢动作 10 倍以上，不可用。
- 无渲染 headless：游戏逻辑真实速度运行，自动完成主线任务（已验证前 3/25 个任务全自动通关）。
