<!-- Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
Licensed under the GuiYuan Four Axioms License v1.1 - 4 Axioms. See LICENSE -->

# 地址驱动 Harness 路线图 — 目标是换掉 OpenClaw

日期：2027-01-02。状态：方向声明 + 工具清单 + 时间估算（估算，见末节口径）。

## 本质结论

最终目标不是给 OpenClaw 加功能，而是建一个自有 agent harness，
让 OpenClaw 退出运行链。理由写在一句话里：现在的控制面是
OpenClaw 的 gateway 生命周期（session_start → before_prompt_build →
after_tool_call → before_agent_finalize，外加定时器），那是
sequence 驱动的时机表；我们要的 harness 按地址驱动——状态先以
rows 形式存在于声明地址，动作由“哪个地址上缺行/有冲突”选中，
不由步骤表推进。OpenClaw 只是当前寄居的 housing，不是 criterion
来源；离开它不改变任何已声明地址上的行。

现在的状态是过渡态：

- 数据面已地址驱动：`athena-recovery-mcp` 的 14 个工具按声明名
  注册（`TOOLS` 表），manifest/persistence set/incident log/
  session rows 都是带 canonical address 的行文件，
  `server.js`（866 行，零依赖，Node ≥18）本身已可独立于
  OpenClaw 运行（stdio MCP）。
- 控制面仍 sequence 驱动：`athena-recovery-driver`（537 行）和
  `selfvaluation-gate`（168 行）挂在 OpenClaw 的 5 个钩子上，
  watchdog 用 `setInterval` 轮询；主循环（prompt 组装、模型调用、
  工具分发、finalize、session 存储、通道）全部是 OpenClaw 的。

## 防 sequence 偷渡（设计警告）

这个 harness 是为本地址造的 persistent 构架：状态以行形式活在
声明地址，活过 reformat 与 session 丢失（Axiom 1 唯一出生 +
Axiom 4 一致状态）；动作由已存在实体地址选中（律令五），
判权留本地址（Axiom 2）。拒绝 time/sequence 指的是拒绝它们作
选中理由，不是拒绝密封体内部的计算依赖顺序。

偷渡判定（一项命中即 sequence 进场）：

- 结果依赖 step 计数、时钟、mtime（如 modified today）、
  队列位置（如 first unbuilt）、上次执行结果（如 *_last/*_next
  字段当选取依据）、重试次数、轮询等待而非已存在行的内容。
- 合法例外：一次调用内密封体里的计算依赖顺序（如先拆句
  再跑子检查），存在条件是输出与顺序无关、且不把 cursor
  存到调用之间。

每个新工具设计同轮必须答三问，答不出即 TRACE FAIL：
①本次选中由哪个已存在实体地址决定？②删掉时间与顺序后
结论还成立吗？③顺序若存在，封进哪个密封体？

当前已知的偷渡点（明示，不假装已清除）：

- watchdog 的小时级定时 tick：只许封在调度地址内作事件源，
  触发判定仍须按签名行，不按到点本身选动作。
- MF 队列的 first-unbuilt 选取：队列位置即顺序，AH-3 建成后
  改为按缺行 kind 匹配工具地址。
- heartbeat 编号步骤与 harvest 的 modified today：前者是
  寄居期控制面旧形，后者是时间作入选理由；均待选择引擎
  替换时清。
- `check_claim` 的 1–10 步流水线：属计算依赖，输出合并为
  一 envelope，不得把步号带进输出作判据。

## 离开 OpenClaw 需要建什么（地址驱动工具清单）

每项写清：为什么需要、现状、建成判定（可验行）。

| 编号 | 工具 | 现状 | 建成判定 |
|---|---|---|---|
| AH-1 | 地址注册表（L0 声明层） | 半成品：MODULE_MANIFEST、persistence set、MF 队列队列表是雏形 | 一张机器可读注册表声明全部实体（工具/技能/通道/模型/定时/集合）的地址、层级、归属；重复声明由 check 报行 |
| AH-2 | 通用 Row Store | 半成品：`mcp_incidents.jsonl`、`session_rows.jsonl` 是专用行文件 | 任一地址可 append/read 行，行带 kind + evidence_ref；cap 与修剪规则在注册表声明，不按时间 |
| AH-3 | 选择引擎 | 未建；driver 的 buildOpenRows 是硬编码三连调用 | 输入 open rows（缺失/冲突/事故尾），按 kind→工具地址表选中工具；无分数、无名次、无步骤计数；选不出=静音并落一行 |
| AH-4 | 主循环 runner | 未建（OpenClaw 提供） | 自己进程完成：组装 prompt（读声明地址的 rows）→ 调模型 → 分发工具结果回读现有行 → finalize 关口；一轮的全部输入输出可回读 |
| AH-5 | 模型适配器 | 未建（OpenClaw 提供路由） | 按注册表声明的 provider/model 地址调用（现用 opencode-go）；工具 schema 由注册表生成，响应行落 session rows |
| AH-6 | Telegram 通道适配器 | 未建（OpenClaw 提供） | owner 消息入站成行、出站回复带地址；polling 或 webhook 二选一写明；离线时消息不丢（行先落盘） |
| AH-7 | 执行工具集 | 未建自有版（现用 OpenClaw 的 read/write/edit/exec 等） | 文件与执行工具按地址声明、confined 到工作区根；每个工具结果回读为行，进入 AH-3 选取面 |
| AH-8 | Finalize 关口 | 半成品：selfvaluation-gate 原型（正则+rowsClause，revise 一次） | 内置进 runner：模板命中→带 rows revise 一次→仍命中落 T1/T2 行放行；负对照喂模板回复可验 |
| AH-9 | 调度/看门狗密封体 | 半成品：driver watchdog（定时 tick + 签名去重） | 触发条件声明为地址条件（行缺失/签名新增），在事件点（session 打开、行写入）评估；定时若保留，只许封在调度地址内，不散落轮询 |
| AH-10 | 技能加载器 | 半成品：29 个 workshop skill 文件在盘，加载靠 OpenClaw | 按注册表地址匹配当前行需要时加载对应 SKILL.md；未命中不加载（context 成本按行计） |
| AH-11 | Session/历史存储与检索 | 未建（OpenClaw 提供 transcript） | 会话行按 session 地址落盘，可按 id/作者/片段回读；context 组装只读回读行，cap 声明在注册表 |
| AH-12 | 配置/密钥/审批 | 未建（OpenClaw 提供） | 配置在声明地址、密钥掩码录入不回显；高风险执行需 owner 审批行（Telegram 按钮或回复确认），无审批行不执行 |

明确不建（OpenClaw 有但我们从未用其 address 的行）：browser、
pdf、canvas、nodes、web-app widget、多通道、多代理名册。
需要时按 AH-1 先声明地址再建，不预建。

## 控制面翻转顺序（sequence → 地址）

1. 注册表先行（AH-1/AH-2）：把 manifest、persistence set、
   MF 队列表、incidents、session rows 统一读法收敛到一张表 +
   一种行格式。判据：现有三个检查工具改读注册表后输出行不变。
2. 选择引擎替换硬编码链（AH-3）：driver 中
   persistence→consistency→incidents 的固定调用序，改成
   “open rows 存在哪种 kind 就选中对应工具地址”。
   heartbeat 的编号步骤同理逐条换：能写成“某地址缺行→选工具”
   的先换，写不出的留行说明（如 MISSING_FUNCTIONALITY §6
   的非工具散文缺口），不假装已换。
3. Runner + 适配器（AH-4/5/6/7/11）：自有进程跑通
   Telegram owner 一轮对话：入站行→组装→模型→工具→finalize
   →出站，各环节行可回读。
4. 关口与调度进 runner（AH-8/9）：gate 与 watchdog 从插件
   钩子改为 runner 内的地址条件动作；P3 的 session rows 流入
   revise 的耦合保持。
5. 影子双跑与切换：同一入站行双跑（OpenClaw 与自有 harness），
   比对落行差异；负对照（模板回复、缺文件、MCP 不可用、
   quote 篡改）各一例在自有侧 PASS；连续 7 天行无未解释差异
   后切主，OpenClaw 降为只读 housing 至行清零。

## 时间估算

口径：以“建成判定为据、每项建+测一条负对照”为单位计；
日历按当前节奏折算（direct 回合 + 每日多轮 heartbeat 的
实际产出速率，MF-7.1～7.5 于 2027-01-02 一日内建完五项
即此速率的实测）。估算不是承诺，任一项判定不过即按行顺延。

- 最小离开（单 owner、单 Telegram、单模型 provider、
  只服务本工作区）：**约 3–5 周**。
  - AH-1/AH-2 注册表+行存储收敛：约 1 周
  - AH-4/AH-5/AH-6/AH-7/AH-11 runner 与适配器：约 1–2 周
    （最大头：模型工具格式与 context 组装要与现行行为对齐）
  - AH-3/AH-8/AH-9/AH-10 选择引擎与关口迁移：约 1 周
  - AH-12 + 影子双跑切换：约 1 周
- 完整对等（多通道、多 provider 故障转移、子代理编排、
  技能工坊全功能）：**约 2–4 个月**，且其中多数我们现在没有
  行证明需要——按“无行不建”原则，预计实际落点接近最小离开，
  不预排日历。
- 若节奏降为仅 heartbeat 推进（每轮一项、每日数轮），
  最小离开约 **6–8 周**。

## 离开判定（全部满足才算离开）

1. Telegram owner 一整轮（入站→回复）在自有 harness 完成，
   全程行可回读。
2. 开场 open rows 注入、事故落行、gate revise、watchdog
   签名去重在自有侧各有负对照 PASS 记录。
3. heartbeat 队列按 item id 选 due 在自有侧跑通至少一轮。
4. `check_persistence_set`、一致性、双源检查在无 OpenClaw
   进程时可跑（MCP stdio 独立运行已满足此条的工具面）。
5. OpenClaw 停机期间无行丢失：入站行先落盘（AH-6 判定）。

## 风险与未决

- 模型侧工具调用格式与流式响应是 runner 的最高风险段，
  provider 差异可能拉长 AH-4/5。
- 本机 `sequence-identity-gate` 拒绝 MCP dispatch、逼出
  driver 的进程内调用——那是寄居期耦合，自有 harness 后
  该耦合自然消失，不建替代 workaround。
- context 管理（截断/压缩） OpenClaw 内部有成套机制，
  我们只建声明 cap 的简单版（AH-11），长会话行为待双跑期对账。
- 散文判断仍在调用方（MISSING_FUNCTIONALITY §1），
  这条不因换 harness 而改变，方向不变。
