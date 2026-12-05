# Cushion Run · 发球交接单（轨垫台 ↔ 本班操作员 ↔ 远导槽）

- 交接单号：**CR-HANDOVER-467-1**
- 接班证号：**CR-SHIFT-TAKEOVER-467-1**
- 日期：2026-12-05（原钟 48 格/拍；本单所有"原钟"均指 48 钟格制整数格）
- 台规：位置以**左下角为原点**，台面宽 8、高 4；原起点 **(2,1)**；实交点/ dock **(6,3)**；一步 ⅛ 拍 = 6 原钟格。
- 物理规则：碰到轨垫即翻**相应方向**速度；角上同一时刻的两条触边合并为**一条原触记录、两个垫号**，同一轴只反一次；实到触点即记，不等下一次操作。
- 本单全部数字由同一套真实引擎（`src/rebound.mjs`、`src/bench.mjs`）跑出，证据在 `records/`，可 `node scripts/verify-evidence.mjs` 逐条复核，测试 `node --test` 共 **44 项全部通过**。

---

## 0. 本班结论速览

### 0.1 同一入口下发的两条合规路（在 `index.html` 同一页"发球交接单"区比较、选优、密封回执）

| 路 | 优先口径 | 发码 `(vx,vy,end)` | 完跑原钟 | 拍数 | 在途触垫 | 末端实位 | **末端实向** | 判定 |
|---|---|---|---|---|---|---|---|---|
| **交接路 A `hs-rush-n`** | 赶交优先（更快） | `(4, 4, 48)` | **48 格** | **1 拍**（8 个 ⅛ 步） | **1 垫次 / 1 触刻**：tick 36 触 **N 北垫 (5,4)**，来 `(+4,+4)` → 去 `(+4,−4)`（仅 y 轴翻一次） | (6,3) | **(+4, −4)** | ✅ 合规 |
| **交接路 B `hs-soft-direct`** | 护垫优先（台垫正换新，实际少碰） | `(2, 1, 96)` | **96 格** | **2 拍**（16 个 ⅛ 步） | **0 垫次 / 0 触刻**（(2,1)→(6,3) 原直线，与已验证 Ivory 同线、交接单新码独立留档） | (6,3) | **(+2, +1)** | ✅ 合规 |

两条都满足硬约束：完跑 ≤ 2 拍（≤96 格）、实际触垫量 ≤ 1 垫次、末端实到 (6,3)、触点落在整数原钟格。**选哪条由本班操作员在同一入口按本班优先项勾选并点"下发所选路线回执"**；页面会生成带 sha256 的密封回执、下载 JSON 并写入本机存档，回执文件可随时拖入"核验回执"复核。

已随证据包留存两枚走查密封回执（代表两种选择均可被采纳）：
- `records/handover/adoption-speed.receipt.json`（A 路，sha256 自封校验通过）
- `records/handover/adoption-cushion.receipt.json`（B 路，sha256 自封校验通过）
- 结论台账：`records/handover/shift-conclusion.json`、`records/handover/immutability-check.json`。

### 0.2 远导槽三张接卡走查结论（上游始终是同一份 Copper 完跑原件）

| 接卡 | 中站实读 q（t=¼, x=4 的槽心 y 偏移） | 全程最偏 | 连续越界 | 判定 |
|---|---|---|---|---|
| **G1 真实读高** | q = **3/4**（槽心 y=15/4=3.75） | 负侧 c=**−1/4** @ t=¼（x=4；球 y=7/2，槽 y=15/4），距 −3/8 下边余量 1/8 | 无 | **放行** |
| **G2 实读低** | q = **1/4**（槽心 y=13/4=3.25） | 正侧 c=**+1/4** @ t=¼（x=4） | **有**：c>+1/8 的连续区间 **t∈(1/8, 3/8)**，跨 S1/S2 两段 | **退回** |
| **G3 中站未读** | 无读数（不补值） | — | 无法判定 | **等读**；待校测范围 q∈**[3/8, 7/8]**（槽心绝对 y ∈ [27/8, 31/8]，两端等号放行） |

---

## 1. 旧终照与逐触原账：先原样保留，再谈区别

按要求，Copper、Slate 两枚实际发码各真实完跑一遍，旧终照（原生 12×8 ticket 像素编码的 PNG）与逐触 CSV、原档 JSON 全部留在 `records/original/`，**未在旧照里写入任何发码或垫号，也没有为让两张照片显得不同而改动照片**：

| 原件 | Copper | Slate |
|---|---|---|
| 发码 | `(+8,+2)`，end=48 | `(−8,+2)`，end=48 |
| 旧终照 | `records/original/copper/end-ticket.png` | `records/original/slate/end-ticket.png` |
| 终照 sha256（前 24） | `f6f4e6687859e3580c99bb0c…` | `f6f4e6687859e3580c99bb0c…`（**与 Copper 字节完全相同**） |
| 逐触原账 | `records/original/copper/contacts.csv` | `records/original/slate/contacts.csv` |
| 可续作原档 | `records/original/copper/run.json`（`cushion-run-v1`） | `records/original/slate/run.json` |
| 起落/时间/触数 | 起 (2,1)、落 (6,3)、tick 48（1 拍）、1 垫次 | 完全一样 |

两张旧终照编码的信息只有：起点格 (3,4)、落点评格 (7,2)（均为 `[x+1, 5−y]` 映射）、`y=6` 的垫数格（各 1 格）、`y=7` 的时间戳格（各 1 格 = tick/48）。**终照没有提供、而逐触原账与新界面点看可查的区别项**（详见 `records/original/photo-vs-ledger.json`）：

| 终照缺失项 | Copper 逐触原账 | Slate 逐触原账 |
|---|---|---|
| 原触时（原钟格） | **tick 36**（0.75 拍） | **tick 12**（0.25 拍） |
| 垫号（具体轨垫） | **E 东轨垫（右，x=8）** | **W 西轨垫（左，x=0）** |
| 原触位 | **(8, 2.5)** | **(0, 1.5)** |
| 来件方向（触前） | `inVx:inVy = 8:2` | `−8:2` |
| 去件方向（触后） | `vx:vy = −8:2` | `8:2` |

**回到各自实际轨迹并点看**：打开 `index.html`（`python3 -m http.server 8000` 后访问 `http://127.0.0.1:8000`），在交接单区点"回放 Copper 原件 / 回放 Slate 原件"，原台画布即按真实 `launch→finish` 回到该次完跑轨迹（金线路径含真实触顶点，橙点为触垫）；点击右侧 Cushion log 的触条（或画布上的橙色触圆点），即弹出"原触 #n · 原钟格 · 垫号（中英文）· 原触位 · 来件方向 · 去件方向"详情。CSV 仍由原"Contact CSV"按钮导出，行格式与既有测试一致（如 Copper 行 `36,8,2.5,E,8:2,-8,2`、末行 `48,6,3,end,,-8,2`）。

> 这一区别作为**独立可查原件证**保存：照片哈希相同是事实，差异在两份互不相同的 CSV/trajectory 与本单第 2 节的核验记录里；照片本身保持原样。

---

## 2. 当前 Ash 角试单：角上两轴真的都翻；触点存接不漏、不重、不改向

Ash 原码 `(6,3)`、end=48，真实完跑结果（`records/original/ash/corner-check.json`、`trajectory.json`）：

- 唯一触刻 **tick 48**，位置 **(8, 4) = 东北角**，同一时刻两条触边合并记录 **pads = ["E","N"]**（1 个触刻、2 个垫次）。
- x 轴：E 边，来 `inVx=+6` → 去 `vx=−6`，**恰好反一次**；
- y 轴：N 边，来 `inVy=+3` → 去 `vy=−3`，**恰好反一次**；
- 末端实向 `(−6,−3)`，终位 (8,4) ≠ (6,3)，所以 Ash 是**角核验试单，不是下发路**（其 2 垫次也超过新单"最多一"）。

**停在触点保存再接的实证**（脚本与页面按钮各跑一遍，记录在案）：

1. `records/original/ash/ash-corner-contact.save.json`：用 8 次 ⅛ 步（6×8=48）停在角点 tick 48 存档；`archive.resume` 重开与原状态深等，触账完全一致——仍只有 **1 条 E+N 合并原触**、count=2；对已完跑状态再发 step 被正确拒绝。证据：`records/original/ash/save-resume-proof-ash-corner-contact.json`（`bothAxesFlippedOnce: true`）。
2. `records/original/ash/ash-one-cell-before-corner.save.json`：7 步停在 tick 42（角前一格）存档→重开→单步进入 tick 48 角点，仍只产生同一条 E+N 记录。证据：`save-resume-proof-ash-one-cell-before-corner.json`。
3. 原班中途触点同样验证：Copper 用 6 步精确停在 E 触刻 tick 36（`copper-at-e36-contact.save.json`），重开后触账不变，再 `finish` 续完，最终状态/触账与一次性完跑**深等**，唯一 E 触不丢不重（`save-resume-proof-copper-at-e36-contact.json`）；Slate 半拍（4 步到 tick 24，已过 W@12）存接续完同理（`slate-halfbeat.save.json` + proof）。

**不能拿新发码改掉走到一半的方向**：存档只记录原发码 id 与动作序列，重放走 `setup(原id)+actions`；界面在 `moving` 时禁用发码下拉，且 change 处理器对飞行中切换做了回退保护，换码只会创建新的 ready 状态。浏览器内"Ash 角点存接校验"按钮实测通过（无头 Chromium 159 + CDP 走查，无页面异常）。

---

## 3. 本班两条合规路：同一入口真正比较与下发

### 3.1 比选是真实搜索，不是手挑

`src/handover.mjs` 的 `enumerateCandidateCodes()` 对整数发码 `vx,vy ∈ [−16,16]`、`end ∈ {48,96}` 做钟格对齐穷举（所有触刻必须是整数原钟格），再用同一物理引擎逐条 `evaluateRoute`。满足"≤2 拍、≤1 垫次、实到 (6,3)"的共 **10 条**，全部写入 `records/handover/route-search.json` 与交接单 JSON 的 `exhaustiveClockAlignedSearch`。点名试跑台账（含 8 条同族合规备选与 6 条不合规路及**计算得出的原因**）在页面表格和 `records/handover/handover-sheet.json` 的 `triedRoutes` 中：

合规备选（均实跑）：`hs-direct-1beat-zero (4,2,48)` 一拍零触直走；`hs-rush-e-copper-line (8,2,48)`（与 Copper 同几何，仅作交接编码，**不**用作导槽输入）；`hs-rush-w-slate-line (−8,2,48)`；`hs-south-single (4,−4,48)`（S@12 (3,0)）；`hs-2beat-east (4,1,96)`（E@72 (8,2.5)）；`hs-2beat-west (−4,1,96)`（W@24 (0,1.5)）；`hs-2beat-north (2,2,96)`（N@72 (5,4)）；`hs-2beat-south (2,−2,96)`（S@24 (3,0)）。

保留的**不合规实际试路及原因**（新单允许留存）：

| 试路 | 发码 | 实跑结果 | 不合规原因（引擎判定） |
|---|---|---|---|
| `trial-ash-corner` | (6,3,48) | tick48 角 E+N @(8,4)，末向 (−6,−3) | 垫次 2 > 1；末端 (8,4) 未到交点 |
| `trial-corner-en` | (8,4,48) | tick36 角 E+N @(8,4)，tick48 回到 (6,3) | 同一刻两边 → 垫次 2 > 1 |
| `trial-two-separate` | (8,−4,48) | S@12 (4,0) + E@36 (8,2) | 2 个触刻 2 垫次 > 1 |
| `trial-miss-dock` | (3,2,48) | 零触，末端 (5,3) | 未实到 (6,3)，交接未达成 |
| `trial-over-two-beats` | (2,1,144) | 144 格=3 拍；tick144 角 E+N @(8,4) | 超过两拍；垫次 2；未到交点 |
| `trial-wild-bounce` | (16,8,48) | tick18 角 E+N、tick42 角 W+S；末端回到 (2,1) | 4 垫次、多次折返、未到交点 |

### 3.2 下发的两条路与操作员选择权

页面两张路卡实时显示：发码、原钟/拍数/⅛ 步数、在途垫次与触刻、末端实位与**末端实向**、逐触明细表、四项合规检查（拍数/垫量/交点/钟格对齐）和按真实轨迹绘制的 SVG。操作员勾选优先口径后点"下发所选路线回执"，`buildAdoptionReceipt` 生成含两条下发路摘要、所选路全部在途触账与末端实向的回执，并用 SHA-256 自封（`receiptSha256`，规范序列化见 `receiptCanonicalText`）；页面下载 `handover-adoption-<route>.json`、写入 `localStorage`，刷新后自动核验；"核验回执"可载入任意回执文件复核哈希。

**半拍存局真续完（新单路）**：`hs-rush-n` 用 4 个 ⅛ 步走到 tick 24（恰半拍，位 (4,3)，尚未触 N），存 `records/handover/hs-rush-n-halfbeat.save.json`（`cushion-handover-v1`），`resumeHandover` 重开与原状态深等，再 `finish` 真续完：tick 48 到 (6,3)、末向 (4,−4)、唯一 N@36 触账与直接完跑的下发评估完全一致。证据：`records/handover/halfbeat-resume-proof.json`（`reopenedStateDeepEqual:true`、`equalsIssuedEvaluation:true`）。

**出箱后不变**：`records/handover/immutability-check.json` 记录了密封回执后把原台四个发码全部重新 `setup`、并真实另跑一次 Slate 的动作；Copper 原档文件 sha256 不变、仍能 resume 出同一见证，两枚回执哈希仍验通。已采纳的真实记录（`records/` 原件 + 密封回执）与本班结论不随发码重设改变。

---

## 4. 独立测量的远导槽：接台放行走查

### 4.1 速度只从 Copper 完跑原件取，且只取这一次到达

导槽 t=0 钉在 **Copper 完跑原件的实交点 (6,3)**。生成器先写 `records/original/copper/run.json`，再用原档管线 `resume()` + `read()` 从**那份完跑原件**取出末端真实速度 **`(vx,vy)=(−8,+2)`**（即 tick 48 末行 `48,6,3,end,,-8,2`；也是 tick36 E 反弹后的去件方向；**不是**发射初速 (8,2)，也**不是** E 触前来向 `8:2`）。见证封存于 `records/groove/copper-witness.json`（含 run.json sha256 `3e7b871b…`），三张接卡引用同一 `witnessId` 与同一哈希，上游实件在三张卡中保持同一。

由此定出导槽原时（单位=拍，48 钟格/拍）下的同 x 站与球线（符号按题面，未填反）：

- 槽站 x：`x(t)=6 + vx·t = 6 − 8t`（沿原 x 负向，每单位时间 8 个原位置单位）；
- 球线 y：`y球(t)=3 + vy·t = 3 + 2t`（沿原 y 正向，每单位时间 2）。

三个站时刻 **t=0, 1/4, 1/2**（钟格 0/12/24）对应同 x 站 **x=6, 4, 2**。实测槽心是另台独立读数，以相对交点 y=3 的有号偏移 q 给出：头站 q₀=**0**（槽心 y=3）、尾站 q₂=**1**（槽心 y=4），中站 q₁ 三卡分别为 **3/4（实高）/ 1/4（实低）/ 未读**；三段之间按直线连接（S1：0→¼；S2：¼→½）。容隙定义为同 x 站真实有号差 **c = y球 − y槽**，允许带 **[−3/8, +1/8]，碰等号可**。全部计算用 `src/rat.mjs` 精确分数完成，边界判定不依赖浮点。

### 4.2 三张接卡的全程走查（不是只查头尾）

**卡 G1 · 真实读高 q=3/4 → 放行（`records/groove/card-high-read.json`，图 `clearance-high.svg`）**

| t（拍/钟格） | x | y球 | y槽 | c |
|---|---|---|---|---|
| 0 / 0 | 6 | 3 | 3 | **0** |
| 1/4 / 12 | 4 | 7/2 | 15/4 | **−1/4** |
| 1/2 / 24 | 2 | 4 | 4 | **0** |

S1 内 c(t)=−t（0→−¼），S2 内 c(t)=t−½（−¼→0）；两段均单调，全局最偏在中站 **负侧 c=−1/4**，比下容差 −3/8 高 **1/8**（余量 1/8），全程不越带 → **放行**。

**卡 G2 · 实读低 q=1/4 → 退回（`card-low-read.json`，图 `clearance-low.svg`）**

| t（拍/钟格） | x | y球 | y槽 | c |
|---|---|---|---|---|
| 0 / 0 | 6 | 3 | 3 | **0** |
| 1/4 / 12 | 4 | 7/2 | 13/4 | **+1/4**（超上带 +1/8） |
| 1/2 / 24 | 2 | 4 | 4 | **0** |

S1 内 c(t)=t：在 **t=1/8（导槽第 6 原钟格；接 Copper 完跑 tick48 后连续原钟 tick 54）** 第一次碰 +1/8 等号，位置 **x=5、y球=13/4=3.25、y槽=25/8=3.125**（等号放行点）；此后 c>+1/8。S2 内 c(t)=½−t：在 **t=3/8（第 18 格；连续 tick 66）** 再次碰 +1/8，位置 **x=3、y球=15/4=3.75、y槽=29/8=3.625**。故越界是跨两段的连续开区间 **t∈(1/8, 3/8)**（不是仅中站一点，也不是仅头尾）；最深点在中站 **t=1/4、x=4**：y球=7/2=3.5、y槽=13/4=3.25、**c=+1/4**，超出上容差 1/8 达 1/8 → **退回**。页面越界框与 SVG 上的金色等号点完整标出这四个位置。

**卡 G3 · 中站未读 → 等读（`card-mid-unread.json`，图 `clearance-unread.svg`）**

中站 q 缺测，**不得**用头尾直线 q=½ 冒充实读，接卡挂起为**等读**。由于两段折线的 c 都只在站间线性、且三站 c 分别为 0、½−q、0，全程入带当且仅当中站值满足 `−3/8 ≤ 1/2−q ≤ +1/8`，解出**待校测范围 q ∈ [3/8, 7/8]**，即中站槽心绝对 y ∈ **[27/8=3.375, 31/8=3.875]**（q=3/8 时 c=+1/8 碰等号放行；q=7/8 时 c=−3/8 碰等号放行）。已读的高值 3/4 落在范围内（放行），低值 1/4=2/8 落在范围外（退回）——三张卡的结论与该校测范围互相印证。

### 4.3 接台与接班证

`records/groove/shift-takeover-certificate.json`（接班证，sha `db44dda8…`）把以下原件连成一条可查链：

- **原来件**：Copper `run.json`（v1 存档 + sha）、`contacts.csv`（sha）、旧终照 PNG（sha）、`copper-witness.json` 中的到达见证（(6,3)、(−8,+2)、E@36 来去）；
- **另台实读**：G1 放行卡（含 record sha 与最偏值）、G2 退回卡（含越界区间/交点/最深点）、G3 等读卡（含待校测范围 [3/8,7/8]）；
- **独立性声明与证据索引**：轨垫台的原终照、逐触 CSV、`cushion-run-v1` 存档不依赖导槽或另台读数，`src/archive.mjs` 可随时从原档独立打开、步进、完跑；六份存接续完证明（Copper 触点、Slate 半拍、Ash 角点 ×2、新单半拍、不可变性检查）一并列入。

---

## 5. 交付物与复核方式

```
/workspace
├── index.html / src/panel.mjs / src/style.css     # 原台 + 同一入口交接单/接卡界面
├── src/handover.mjs        # 两条下发路、试跑台账、钟格搜索、交接存档、密封回执
├── src/groove.mjs          # Copper 见证、三段折线、精确容隙、三卡走查、SVG
├── src/rat.mjs             # 精确分数
├── src/png.mjs             # 原生 ticket 像素 → 真实 PNG
├── src/rebound.mjs         # 原物理引擎（新增 code 级 API，原 id 行为不变）
├── test/cushion.test.mjs   # 原有 30 项（全部保持通过）
├── test/handover.test.mjs  # 新增 14 项（路由/角/槽/回执/PNG/证据树）
├── scripts/build-evidence.mjs   # 一键生成 records/
├── scripts/verify-evidence.mjs  # 独立校验 MANIFEST 哈希与全部关键数字
├── HANDOVER.md             # 本交接单
└── records/                # 45 个证据文件 + MANIFEST.json（每个文件字节数与 sha256）
    ├── original/{copper,slate,ivory,ash}/…   # 旧终照、逐触 CSV、原档、轨迹、存接证明
    ├── handover/…                             # 交接单 JSON、对比、搜索、半拍证明、两枚回执、不可变性
    └── groove/…                              # 见证、三张接卡、三张 SVG、全分析、接班证
```

复核命令：

```bash
node --test                 # 44/44 通过（含原 30 项与新增 14 项）
node scripts/build-evidence.mjs   # 重新生成全部原件证据（确定性数值；时间戳为运行时刻）
node scripts/verify-evidence.mjs  # 45 个文件哈希 + 24 项关键结论全部 PASS
python3 -m http.server 8000       # 浏览器打开 http://127.0.0.1:8000 使用同一入口
```

浏览器实测（无头 Chromium 159 + CDP）：页面加载无页面异常；两张路卡、三张接卡（徽章 放行/退回/等读）、15 行试跑表、5 张 SVG 均渲染；回放 Copper 后触条/画布触圆点点开详情字段齐全；Ash 存接按钮返回 proof-ok；选择 B 路下发后回执 sha256 64 位自封并写入本机存档、JSON 成功下载。

**本班待操作员完成的最后一个动作**：在同一入口按本班优先项勾选 A（赶交）或 B（护垫）并下发本班正式回执；证据包中两枚走查回执与 `shift-conclusion.json` 已把两条合规路的原钟、在途触数与末端实向全部留好，可供选择与审计。
