# Cloud WebGL Game Automation Architecture

> **用途声明 / Intended Use**
> 本仓库是**学习研究与授权安全测试**项目。它演示如何在无 GPU 的云服务器上研究与运行 WebGL 重度网页（以 Nader Dabit 公开的免费网页游戏 Return Offer 为研究对象），所有操作均针对我们自己启动的浏览器会话与游戏进程，不涉及任何第三方系统、不绕过任何安全机制、不访问或修改他人数据。
>
> **This repository is for education, research, and authorized security testing only.** It demonstrates how to run and study WebGL-heavy web apps on GPU-less cloud servers, using the free public browser game *Return Offer* as a case study. All techniques operate solely on browser sessions and processes we own and launch. It does not target third-party systems, does not bypass authentication or anti-abuse controls, and does not access or modify anyone else's data. Use it only on applications you own or are explicitly authorized to test.

## 安全性说明 / Safety Notes

- **无恶意能力**：本仓库只做三件事——用 CDP（Chrome DevTools Protocol，Chrome 官方调试接口）加载网页、注入只读的状态观察脚本、向页面派发合成键盘事件。这些都是浏览器自动化/无障碍测试的标准能力（与 Playwright、Selenium 同类）。
- **不包含**：漏洞利用、凭据窃取、绕过验证码/风控、网络攻击、批量抓取等任何攻击性代码。
- **合规**：请遵守目标站点的服务条款。Return Offer 是 Dabit 公开邀请大家游玩的免费游戏；本仓库仅作为架构研究样例。对其他应用使用前请确认获得授权。

## 核心思想

两层架构：

1. **通用层：无渲染全速执行（render-disabled headless execution）**
   - 无 GPU 云服务器上，Chrome 用 SwiftShader 软件渲染大型 3D 场景只有 0.3–1 FPS，游戏因帧率钳制进入慢动作。
   - 解法：headless Chrome + CDP Fetch 拦截，把游戏 JS bundle 中调用渲染器的一行剥掉，画面不绘制，但**游戏逻辑循环以真实速度运行**（实测逻辑帧 15–46/s）。
   - 适用任何"逻辑与渲染解耦、rAF 驱动"的 WebGL 应用的功能测试、性能测试与回归测试。

2. **特化层：状态驱动的自动化（autopilot）**
   - 通过读取应用暴露的调试状态（`?profile-campaign` 参数为游戏自带功能），决策并派发键盘事件完成操作——等价于无障碍/自动化测试机器人。

## 文件

| 文件 | 作用 |
|---|---|
| `fetch_daemon_generic.py` | CDP Fetch 拦截：替换游戏 bundle 为去渲染补丁版（研究用） |
| `autopilot.js` | 页面内自动化：读状态→决策→注入键盘事件 |
| `monitor.py` / `monitor2.py` | 进度监控与卡死自愈 |
| `hl_eval.py` / `hl_inject.py` | CDP evaluate 注入辅助 |
| `webgl_bench.html` | WebGL2 渲染 benchmark |
| `setup_gpu_node.sh` / `launch_chrome_gpu.sh` | GPU 云节点部署脚本（视觉流畅渲染路线） |

## 视觉流畅渲染路线（GPU 节点）

若需要真实画面流畅渲染（而非无头执行）：GPU 云实例（A16/L40S 等）+ NVIDIA 驱动 + headless Chrome `--use-angle=gl-egl`（无需 X server）+ 流媒体/远程拉帧。详见 `ARCHITECTURE.md`。

## License

MIT — 仅供学习与授权测试使用。
