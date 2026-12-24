# Return Offer 通关与高分手册

> 版本：2026-12-24 完成版  
> 本局结果：主线 **25/25**、支线 **15/15**、总分 **58,654,016,028**、active time **36m 3.224s**、errors **96**。  
> 注意：本次按用户要求是在原 career 内完成，页面明确显示 **local score**；它不是新的服务器验证公开成绩。若严格参加官方 X 活动，仍需要重新开 verified run 并分享 verified score link。

## 1. 核心机制

- 游戏：`https://www.returnoffergame.com/`
- 调试入口：`https://www.returnoffergame.com/?profile-campaign`，会暴露 `window.game`。
- 固定逻辑步长：`1/60` 秒。
- 服务端验证依赖输入回放；只改 localStorage/career state 不会生成合法 verified score。
- 输入帧核心字段：`forward/side/turn/lookX/lookY`、按键 bitmask、choice、sprint、dt。
- 单任务分数近似：`30000 * weight / (30000 + activeMs + errors * 10000)`。
- 每次 error 等价于 +10 秒虚拟时间；0 error 通常比极限快 1–2 秒更重要。
- 中断进行中的任务会 +1 error。
- 对话/部分过场不计 activeMs；重点优化交互阶段。
- 15 个支线全部完成会有巨大 completion bonus；本局页面显示 `+39,000,000,000 pts included`。

## 2. 运行环境与恢复

Devin 云电脑可使用 macOS/Apple Silicon 集成图形运行，不需要 NVIDIA T4。

可用 Chrome 参数：

```bash
--use-angle=metal --enable-gpu --ignore-gpu-blocklist \
--remote-debugging-port=29229 --remote-allow-origins=* \
--user-data-dir=/tmp/chrome-devin-profile
```

若白屏/WebGL context lost：

1. 降低游戏画质。
2. 重启 Chrome 并使用以上参数。
3. 确认 `requestAnimationFrame` 接近 60 FPS。
4. 页面重载后必须重新安装 BOT、fetch recorder、mission handlers。

## 3. 自动化架构

本交付包含完整控制器备份：

- `~/returnoffer_delivery/controllers/`：58 个 patch/controller 脚本。
- `~/returnoffer_delivery/missions/`：35 个逆向提取的 mission class。
- `~/returnoffer_delivery/career_dom_evidence.json`：最终 career state、summary、localStorage 证据。

核心模式：

```js
const b = window.BOT;
const { keyonce, nav } = b.util;
b.handlers[missionId] = (a) => {
  // 读取游戏暴露的实时状态 a，然后设置输入或按键
  b.forward = 1;
  b.side = 0;
  keyonce('KeyE', 'unique-key', 200);
  return true;
};
```

关键工具：

- `keyonce(key, label, ms)`：节流按键，避免同一帧/每帧重复触发。
- `nav(target,{sprint:true,stop:.3})`：双向模拟摇杆导航。一定要把目标向量分解到当前 yaw 的 forward/side 坐标系；不要永远 `forward=1`。
- `game.startScoredRun(id)`：可启动/传送到支线或重试。
- `game.active`：当前任务实例，包含 phase、destination、内部 minigame state。
- `game.career.summary`：最终分数和统计。
- `game.pause('career')`：直接打开 career 页面，便于截图取证。

## 4. 通用导航与驾驶经验

### 步行

- 使用 bidirectional `nav`：目标在后方时 `forward` 必须为负。
- 碰撞卡住时先横移/后退脱离，不要继续向前顶。
- 固定视角任务要把世界坐标换算到任务本地坐标系。

### 开车

- `forward`：W/S 轴，正值前进。
- `side`：D/A 轴，正值通常向右/顺时针修正。
- 目标 bearing：`atan2(target.x-car.x, car.z-target.z)`。
- 角度 wrap：`atan2(sin(x),cos(x))`。
- 直接瞄准 gate center 在急弯会穿墙；必须沿道路中心线 pure pursuit。
- 速度超过弯道限制时松油门并按 Space；不要全程满速。
- 碰撞后速度接近 0 且位置不动时，倒车约 1 秒再恢复。

## 5. 主线 25 个任务策略

### 1 localhost
教学任务；快进对话，交互阶段直接冲刺。

### 2 whiteboard
选择/对话类；正确选择优先，保持快速确认。

### 3 thermal
检查线缆。朝 `a.cable`/`a.task.destination` 导航，靠近后持续/节流按 E。

### 4 labels
拍摄标签。先到 `a.task.destination`，focus 阶段根据 `a.shot` 设置 choice 并按 E。

### 5 driver
驾驶教学。ready/sign 按 E；drive 中 `forward=1`，`a.brakeNow` 时 Space；横向偏差大时反向修正。

### 6 alignment
重物 + 线缆。

- 重物：选择安全且高 size 的板，不要过度保守。
- 线缆避免自交，固定非交叉路线：

```text
(0,-1.5) -> (0,-4.9) -> (-2.12,-4.9) -> (-1.75,-2.7)
-> (-2.25,-6.15) -> (2.18,-6.15) -> (2.18,-3.3) -> (1.75,-3.3)
```

- 坐标控制使用速度比例，避免惯性过冲。

### 7 found
混合任务。

- quit/ready/unmute：按 E。
- name：`choice=0` 后按 E。
- collect/attach：朝 `a.target` 冲刺，靠近按 E。
- code：`choice=1`。
- pilot：`forward=1`，根据 hurdle 提前变道。

### 8 podcast
- onFoot：走到 aisle，靠近且无语音时按 E。
- cue/live/rehearsal：`side=a.direction`。

### 9 pitch
滑块座位谜题可使用内置 BFS：`a.demo.game.route.first`。方向映射：

```js
{U:'KeyW',D:'KeyS',L:'KeyA',R:'KeyD',Z:'KeyZ'}
```

bidding 快速完成可获得高 bonus；terms 阶段选 index 1（4m for 20%）通常现金更高。

### 10 firsthire
两阶段：先推 2 个机器人进门，再躲避第 3 个机器人 3 次冲锋。

- 推车时站在机器人后方约 1.5–1.8m，侧向对齐。
- 不要进入机器人碰撞体；卡住时先横移绕到背后。
- 冲锋阶段站门口边缘 `forward≈6.25, side≈±2.5`，lock/charge 后立刻外侧移动。

### 11 publicbeta
弹射邀请。对象暴露 `run.aim`、`run.landing`、`run.step`。

- `side` 修正 x。
- `forward` 负值增加 range，正值减少 range。
- x 误差 `<0.22` 且 range 误差 `<0.24` 时按 E。

### 12 boardbudget
三窗口人手调度。

- wave1 雇 lane1 Support。
- wave2 雇 lane2 Refunds。
- 自己跑 lane0。
- tour bus 来时用 reserve credit 给受冲击 staffed lane 补员。
- 固定视角约 `-PI/2`，需要专门坐标映射。

### 13 incidentreview
安全策略：

1. 先左移刹住 ticket feed。
2. 再右移到 rollback switch。
3. 按住 E 并左移 rollback。

刹车约 2.8s，rollback 约 1.8s 加清票时间；慢一点但避免 jam/error。

### 14 morningafter
真原因有 3 个：

1. Stale dispatch（昨天午餐）
2. Same parcel（重复派送）
3. No owner（无人回复）

decoy 不要拍：`right day`、`one robot`。推荐拍摄 local spots：`(7.1,1.3)`、`(4.6,1.8)`、`(-2.15,3.7)`。到点按 E 举相机，`hint` 为空再按 E 拍照。

### 15 paidpilot
回程关键：中央缝隙穿行并等待咖啡顾客空隙。

```js
if (a.phase === 'return') {
  const fwd = loc(game.runner.position).f;
  const futureOpen = Math.abs(.94 * Math.cos(2.5 * (a.clock + 1.3))) > .7;
  if (fwd > 17.4 && fwd < 20.7 && !futureOpen) {
    b.forward = 0; b.side = 0; return true;
  }
  const dest = fwd < 18 ? vC(18.2,0) : fwd < 23.2 ? vC(24.3,.05) : a.contact.position;
  nav(dest,{sprint:true,stop:.35});
}
```

右侧宽绕路容易被 queue/props 堵住；中央缝隙更可靠。

### 16 renewal
快速策略：invoice phone first（+4 秒），然后 Dispatch，最后 risk remaining Shift crew for 90 days。handler 顺序：`billing -> dispatch -> board.pending`。

### 17 notafeature
无人机任务。选择 slots：`shift`、`buyer`，然后返回 H pad。

速度比例控制：

```js
let vx=dx*1.9, vz=dz*1.9;
const max = dist < 1.2 ? 2.1 : 7.5;
// side = vx/9, forward = -vz/9，均 clamp 到 [-1,1]
```

### 18 runwayweather
选择 `Flex cloud`（choice=1）。不要把 burst 用在单个长队；只在至少两条不同 line 排队或某 line 接近 walkout 时触发，否则月初就会耗光。

### 19 secondshift
完美 backup rotation：`0 -> 1 -> 2 -> 0`。利用任务暴露的位置常量与 backup 状态轮换，不要临时追人。

### 20 showyourwork
3×3 mask grid。private cells：`(0,0)`、`(1,0)`、`(0,1)`、`(0,2)`、`(2,2)`。

已解 BFS 序列：

```text
KeyW KeyW Space KeyA KeyA Space KeyS KeyS
```

教训：不要过快连续输入；必须等 mask transition 稳定，否则会出现大量 invalid-move errors。本局此任务仍有 28 errors，是最主要可优化点之一。

### 21 seriesaroom
使用 `game.controls.lookX` 让 projector aim 瞬间重定向，并始终瞄准 interest 较低的 table：

```js
const t = a.tables[0].interest <= a.tables[1].interest ? a.tables[0] : a.tables[1];
game.controls.lookX = (t.x - a.aim) / 4.5;
```

### 22 acquihirerumor
直接冲刺追 `a.next.actor.position`；不需要交互键：

```js
if (a.phase === 'chase' && a.next) {
  nav(a.next.actor.position,{sprint:true,stop:.2});
}
```

### 23 thekeynote
四种镜头：`pan`、`block`、`walk`、`cut`。

- pan：不要用 `lookX`（实测 shot yaw 不动），用 `BOT.side` 控制 steering。
- block：导航到 `a.world(s.copy)`。
- walk：`side=s.circle || 1`，`forward=0`。
- cut：必须先按一次 E 让 `s.live` 变为 true，然后再持续/节流按 E；只按住 E 而不触发 go-live 会卡住。

### 24 termsheetwar
核心坐标：

```js
const dj={x:256.2,z:-4807.5,yaw:-1.44};
```

阶段：

- extension：去 founder terms 扩展点并 E。
- bids：朝当前 target bidder 冲刺，nearby 后 E。
- papers：去 `a.contact.position`，距离 `<1.55` 按 E。
- close：选择独立 Series B 方向 bidder 并 E。

律师碰撞可能造成 errors；未来可加入预测闪避。

### 25 returnoffer
最终任务，已 0 error 完成。

- chase：去 `a.cutoff`，`a.canFlag` 按 E。
- dance：`a.onBeat(a.clock)` 且 hits<3 时按 E。
- trunk：去 `a.trunk`，clock>=1.1 且距离 `<1.45` 按 E。
- return：去 `a.intern.position`，距离 `<1.9` 按 E。
- bell：去 bell stand，`a.internAt===59` 且距离 `<2.15` 按 E。

## 6. 支线 15 个任务策略

### attendance / Return to Office
- code 阶段分两段：先选择 Wi-Fi 项，再 merge。
- 选择索引用 A/D，确认用 E。
- read/open 且 verified 时按 E 开门。
- 教训：handler 安装太晚会导致错误选择；本局 2 errors。

### tip / Tip of the Cap Table
最简单：confirm 且 `a.hit` 时立即 E。最终 1.233s、0 errors。

### burrito / Contactless
- chase：sensor 是 `warning` 或 `scanning` 时停住；否则冲刺追 robot。
- `a.inReach` 按 E 拦截。
- locked 且无语音时按 E 呼叫。

### chairs / Exit Velocity
竞速椅子。障碍完全在 `a.course.clutter`，可提前规划 lane cost：

- lanes：`[-4,-2.65,-1.3,0,1.3,2.65,4]`
- 对未来 `look=a.at+max(8,speed*1.15)` 内障碍计算 cost。
- `side` 朝最低 cost lane 修正。
- 本局 17.167s、0 errors。

### routine / Four Blocks
流程自动化：

- stops：导航到 `a.stops[a.phase].point`，nearby 按 E。
- wardrobe：E。
- ride：`clock>4.55` 跳过。
- arrival：cyclist 不经过且无语音时下车。
- climb：等 `cursor` 进入 center tolerance 内再按 E。

本局 16.930s、0 errors。

### dinner / Table for Two
- patio：去 aisle 并坐下。
- reservation/send：选 index 1。
- topic/access：选 index 0。
- 所有选择操作必须节流，等 speech 结束。

本局 1.180s、0 errors。

### theft / Local Changes
- photo：E。
- return：去 window，atWindow 按 E。
- lock/offline：无语音按 E。
- locate：去 drop，range `<2.1` 按 E。
- identify：选 index 0。

本局 8.437s、0 errors。

### exit / First Check
- chase/return：直接导航 `a.task.destination`。
- return 且 nearIsaac：E 交协议。
- lost：E 重试。
- books 选 index 2；wire 选 index 1；post 直接 E。

注意：返程坐标 `(4960,-2412)` 附近容易卡进碰撞体。若完全嵌入，普通 nav 无法脱离；正式 run 应提前绕开，不要依赖调试传送。

### coffeerun / VC Coffee Run
步行冲刺 checkpoint。开始按 E，然后持续 `nav(a.task.destination,{sprint:true})`。本局 8.784s。

### scooter-slalom / E-Scooter Slalom
同 footrace 逻辑，跟随 destination 冲刺。本局 5.862s。

### zero-disengagement
车门/闸门式汽车挑战。通用 car controller 可完成：瞄准下一个 gate，急弯减速，直道满速。本局 14.634s、0 errors。

### ferry-dash / Embarcadero Ferry Dash
7 arches 车赛。通用 car controller 可完成，但第一拱后易撞物体丢 clean bonus。本局 23.150s、0 mission errors。

### deck-drop / Stealth Deck Drop
汽车计时。不要下车步行；直接按 car race 处理。本局 33.784s、0 errors，接近 35s 上限。

### lombard-trial / Lombard Hairpin Time Trial
不能直接瞄准 gate center，会切进发卡弯墙。必须沿 crooked street `8448000` centerline pure pursuit：

```js
const st = game.city.streets.get('8448000');
const close = st.closest(car), s = close.s;
const target = st.sample(Math.min(st.length, s + 4.2 + Math.abs(car.speed)*.42));
```

- lookahead 约 4–8m。
- 曲率大限速 3–5，直道 8+。
- 本局因前期试错累计 3 errors/93s；单次干净跑策略本身可在约 18s 完成。

### twin-peaks-drift / Twin Peaks Sunset Drift
6 个 ring，32 秒限时。不能直接追 gate；需要沿道路链中心线：

```js
['12768000','12767000','12765000','12764000','12763000']
```

方向均为沿 `s` 递减。构造全局 race distance 后 pure pursuit：

- lookahead：约 `6 + speed * .25`。
- 一般限速 14–22。
- race 575–625 急弯限速约 10.5。
- race 705–805 连续弯限速约 13.8。
- 若卡住，倒车约 1 秒。

确切 rings：

```js
[
 {x:396.59,z:490.83,yaw:1.253},
 {x:418.2,z:460,yaw:-0.204},
 {x:308,z:437.8,yaw:-0.73},
 {x:253.75,z:347,yaw:-0.529},
 {x:197,z:286.55,yaw:-0.546},
 {x:153.29,z:225,yaw:-0.469},
]
```

最终完成成绩 31.95s。因为多次试错，career 记录累计 8 errors/288s；若要高分，必须在干净 attempt 一次完成。

## 7. 本局最终结果

```text
Score: 58,654,016,028
Rank: Series B founder
Missions: 25/25
Side jobs: 15/15
Active time: 36m 3.224s
Errors: 96
Career earnings: $1,679,142
Bonus: $786,161
Outcome: independent / founder terms
Company: OOO Labs
```

主要失分点：

- `alignment`: 27 errors
- `showyourwork`: 28 errors
- `driver`: 8 errors
- `paidpilot`: 8 errors
- `twin-peaks-drift`: 8 errors（多次 retry 累积）
- `localhost`: 5 errors
- `lombard-trial`: 3 errors（多次 retry 累积）

## 8. 若要进一步提高分数

优先级从高到低：

1. 重跑/优化 `showyourwork`，消除 28 errors。
2. 优化 `alignment`，减少重物/线缆失误。
3. 优化 `paidpilot` 碰撞。
4. 干净跑 Lombard 与 Twin Peaks，避免 retry 累积 activeMs/errors。
5. 修补 `attendance`、`termsheetwar` 的小错误。
6. 保持所有 0-error 任务不变；不要为了快 1 秒增加 error。

## 9. 发 X 凭证建议

可使用：

- `~/returnoffer_delivery/career_completion_top.png`：总分、25/25、15/15 的核心截图。
- `~/returnoffer_delivery/career_completion_sidejobs.png` 与 `career_completion_sidejobs_bottom.png`：任务列表/支线证据。
- `~/returnoffer_delivery/career_dom_evidence.json`：机器可读完整证据。

建议文案：

```text
I completed Return Offer: 25/25 missions + 15/15 side jobs.
Score: 58,654,016,028 pts
Active time: 36m 3.224s
Rank: Series B founder
```

如果严格按比赛规则需要 verified score link，必须重新进行服务器验证 run；本手册和 controllers 可用于复现/优化。
