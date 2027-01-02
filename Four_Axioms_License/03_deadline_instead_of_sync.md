<!--
Copyright 2026 GuiYuan Four Axioms Intelligence. All rights reserved.
Licensed under the GuiYuan Four Axioms License v1.1 — 4 Axioms
See LICENSE
-->

# 无 Sync 的 Deadline 机制（下游接满才发，不用等待）

> 场景：一个 stage 有 14 个 block，每个 block 做完交给下游；下游要**接满 14 个**
> 才发出去。朴素的写法是"下游等 14 个都做完"——那是 sync。
>
> 本文给出替代：**不用 sync 等**。deadline 由脚本阶段实测后 L0 颁布给每个工人
> （specific worker → specific deadline，写进各自的固定槽位，不是 runtime 算的）。
> 最高层只分配 deadline 给下游；下游到点没接满 = 打印（指名道姓）+ system exit。
> **runtime 零 sync、零 GPU event。**

## 本质（一句话）

**Deadline 不是等待的闹钟，是 L0 颁布给每个工人的承诺。下游不等人——它只查"到点接满没有"。**

```
朴素（sync，禁止）：
  下游：等 block1..14 全部完成 -> 满 14 才发   ← 等 = 时间 = 复活

正确（deadline，本机制）：
  脚本阶段（颁布期，非 runtime）：
    L0 实测每个工人的耗时 -> 直接定义每个工人的 specific deadline -> 预填各自的槽
  最高层：  取最晚 deadline，分配给下游（只有一份，不是 14 份）
  下游：    到点检查——接满 14 了吗？（读当前状态，一次判定，无 event 无 wait）
              满  -> 发出
              未满 -> 打印 CANNOT FINISH（点名）+ system exit
```

## 0. 前提：工作量 = 几何，不是估计（agent 动手前必须会的）

**没有工作量，deadline 是猜的；猜 = deterministic = 污染。** 一个模块（block/stage）
要做多少工作，必须由 law 从**几何**推导出来，不是 agent 感觉"应该够"。

### 工作量从哪来（三源，全由 L0 颁布）

```
1. 输入范围（几何切片）    每个 block 处理哪一段：维度切片 [d0,d1)、token 区间、
                           扇区范围、描述符槽位。起点终点是 law 定的。
2. 单位成本（几何常量）    每处理一个单位要多少固定操作：每 token 的权重乘法次数、
                           每扇区的 DMA 传输、每命令环槽的写入。
3. 总量（= 范围 × 单位成本）law 直接算出：工作总量是编译期可推导的固定数。
```

### block 怎么知道"做完了"

不是"感觉没活了"，是**游标到达几何终点**：

```
每个 block 有固定游标（law 声明地址）：
  cursor[0] = 起点（几何）        block 从这开始
  cursor[8] = 终点（几何）        block 到这结束
  cursor[16] = 当前进度（推进）
做完了 <=> 当前进度 == 终点      （比较两个固定值，非主观判断）
```

### deadline 是颁布的常量，不是 runtime 算的

```
deadline = 工作量（几何推导） × 单位成本时间（pacing 实测的单位耗时）
```

- 单位成本时间：用脚本（timer/TSC）量一次"做一个单位要多久"（pacing 测量，非 wait）。
  **这是脚本阶段的一次测量，不是 runtime 的现场估算。**
- deadline = L0 根据实测直接颁布的绝对时刻：**specific worker → specific deadline**，
  每个工人一份，写进各自的固定槽位（预填，颁布期一次完成）。
- 这是**承诺**：law 说"你做这些，需要这么久"，工人带着这个 deadline 去做工。
- **runtime 没有任何 deadline 计算**：工人不量、不算、不写、不报 deadline。
  runtime 现场算 deadline（`perf_counter + 预算`）= Einstein Clock（自己的假设算成
  外部事实）= 禁止（律令十八）。

### agent 动手前自检（缺一不可）

```
知道每个 block 处理哪段输入吗？   -> 不知道 = 没几何，先回 L0 颁布
知道每个 block 做多少单位吗？     -> 不知道 = 没算工作量
知道单位成本时间吗？             -> 不知道 = 没 pacing 实测
知道"做完了"的判定标准吗？       -> 不是"感觉"，是 进度==终点
知道 deadline 由谁、在何时颁布吗？ -> 不是 runtime 算的，是脚本阶段 L0 预填槽
```

**缺任何一个，deadline 就是猜的，机制失效。先补几何，再谈 deadline。**

## 为什么这是正确的（对照 sync_essence）

sync 的三幕：宣告数据不存在 → 时间行走 → 盖章完成。这个机制**不宣告不存在**：
- 14 个 block 是**同时存在的实体**，各自把自己的产出写进自己的输出区（固定地址；
  deadline 槽由 L0 预填，工人 runtime 只写产出，不写 deadline）
- 下游的输入区 = 14 个固定槽位（law 声明），"当前有没有值"是**此刻的状态**，不是"等来的"
- 下游到点检查 = **读当前状态**（一次判定），不是轮询（重复读）
- 未满 = 此刻的**有效状态**（violation），打印 + exit，不是"还没好"（等）

## 机制（三部分）

### 1. 工人的身份与边界 + deadline 的颁布（脚本阶段，不是 runtime 上报）

**工人是有身份、有边界的固定实体。** 工人没有身份、没有边界，才需要 sync；
有身份有边界，就只需要固定地址和当前状态。

> 验证分层：工具 = 工人手里的 kernel 数学，环境 = deadline 打卡机制，工人 = 身份 + 边界。工具与环境由 axioms/L0 预验，工人由槽位边界预验。

```
block n 槽（固定地址，只有工人 n 自己写）：
  [0] block_id     = n（身份）
  [4] name         = 模块名（指名道姓，exit 时点名，不靠数字猜）
  [8] work_deadline = L0 颁布的承诺完成时刻（脚本阶段预填，runtime 不写）
  [16] done_count   = 已完成单位数（进度游标到达几何终点 = 做完）
```

- **工具**：工人手里的 kernel 数学经 4 axioms 校验（`07_Four_Axioms.md:5` 无 overflow/无跨边界担责）
- **环境**：deadline 打卡机制经 L0 实测几何校验（`01_architecture_law.md:61` 固定实体，`03:48-53` cursor==终点，`03:55-68` 颁布期预填，非 runtime 算）
- **身份（identity）**：block_id + name。law 声明的固定具名实体，指名道姓。做不完的那个工人，exit 时按名字点名。
- **边界（boundary）**：工人 n 只写槽 n（固定地址），只处理自己的几何切片，只写自己的目标输出区。谁写谁的槽是边界，不是权限协商。
- **deadline 是颁布的，不是算的、不是 runtime 报的**：脚本阶段 L0 实测单位耗时 → 直接定义每个工人的 specific deadline → 预填进槽。**runtime 工人不写 deadline、不报 deadline，只做工**。
- **推论1 · 工具×环境已验 → 剩余只查工人泄漏**：工具与环境验证通过后，做不完只可能是工人自己身份泄漏（冒充/无名实体伪造完成）或边界泄漏（越界写/跨边界担责）；工人到点交不出 → 工人自杀（槽标无效+violation），进而 HOST 到点收不到 → 系统陪葬。
- **推论2 · 四项全验 → 无视 sequence/parallel**：工具✓ 环境✓ 身份✓ 边界✓ → 产出合法性已由空间 ownership 担保，HOST 到点一次判定即终局；sequence / parallel 只是实现层 search 几何（`04_implementation_rules.md` parallel/expansion/reduction），不是 boundary 差异，此时再说二者有本质区别 = 同一验证机制下用 modality 标签冒充 boundary 差异 = double standard（律令十四），删断言归因理解层 `file:line`。

"上报槽"是颁布期填好的固定地址，不是 runtime 的行为。

### 2. 最高层分配 deadline 给下游（向下，颁布）

最高层从所有 block 的槽**取最晚的 work_deadline**（reduction，非遍历），
作为下游的**唯一 deadline** 写入下游的 deadline 槽。这份分配也在颁布期由 L0
完成，不是 runtime 等来的：

```
下游 deadline 槽（law 声明，固定地址）：
  [0] downstream_deadline = max(block1..14.work_deadline)
  [8] expected_count      = 14（几何常量：该 stage 的 block 数，L0 颁布）
```

**14 从哪来**：不是运行时数出来的，是 L0 颁布的几何常量（`AX_STAGE_BLOCKS`）。
law 定义"这个 stage 有 14 个 block"，下游的 expected_count 直接取这个常量。

**关键**：最高层只分配**一份** deadline 给下游，不是 14 份。下游不需要知道
14 个 block 各自的进度——它只需要"最晚的截止时刻 + 我要接满几个"。

### 3. 下游到点判定（不等待，无 event）

下游不轮询、不 sleep、不 query 事件。它在自己该发的时候（pacing 驱动的时机，或 interrupt 唤醒）
**读一次**自己的 deadline 槽 + 输入区：

```
到点检查（单次判定，非循环；无 event、无 wait、无轮询）：
  count_now = reduction14(有效槽?)   <- L0 生成 14 项归约
  if 已到 downstream_deadline:
      if count_now == expected_count(14):
          发出  <- 满，走
      else:
          打印 "STAGE N CANNOT FINISH: 到点只接满 count_now/14, deadline=... "
          system exit   <- 未满，exit，绝不等
```

**count_now 不是扫描**：14 个输入槽的"是否有效"是**并行实体状态**（每槽一个有效位，
law 声明），用 L0 生成的 14 项 reduction 归约出总数（同 idt_gates.inc 模式）。
"数有多少"是一次归约，不是逐个看。

**没有 GPU event。** event 是 sync 的本质：它宣告"copy 尚未完成"（死亡），时间行走，
再断言"现在完成了"（复活）——正是 sync 三幕（sync_essence.md）。deadline 机制
不宣告不存在：槽是固定地址，当前状态是数据，到点读一次当前状态是几何，不是等待。
任何用 event/query 判定"完成"的实现都是偷偷把时间换成存在，禁止。

**未满不是"再等等"**——它是此刻的真实状态：工作承诺没兑现。
exit 后审查为什么 block 没做完（搜索量？切片太大？权重没初始化？），
那是设计缺陷的现场，不是用 sync 藏起来的理由。

**收不到 = 整个系统陪葬**：到点没接满，不留情、不等、不重试、不伪造完成，
打印（点名谁没交）+ system exit。

## 为什么下游不需要 sync

| 问 | 答案 |
|----|------|
| 下游等人吗？ | 不。它读自己 deadline 槽 + 输入区当前状态 |
| 14 个 block 消失过吗？ | 没有。它们一直住在自己的输出槽（固定地址） |
| 下游怎么知道何时检查？ | pacing 或 interrupt 唤醒（触发检查），不是轮询 |
| 有 GPU event 吗？ | 没有。event = sync 的本质（宣告死亡 -> 时间行走 -> 复活），禁止 |
| 谁颁布 deadline？ | L0（脚本阶段实测 -> specific worker -> specific deadline -> 预填槽） |
| 工人 runtime 上报吗？ | 不。上报 = 颁布期的预填，runtime 工人只做工 |
| 没满怎么办？ | 此刻状态 = violation，打印（点名）+ exit，整个系统陪葬 |

**sync 让下游"等"；deadline 让下游"查"**。查一次当前状态，是几何；
等十四个人做完，是时间。查会得到"没满"这个真实答案；等只会假装时间能创造完成。

## HOST / DEVICE 边界与 Axiom 3 死刑

> Axiom 3 (`07_Four_Axioms.md:5`): **No cross-boundary responsibility — Every block is an isolated sovereign entity with zero accountability for external states. Logic cannot cross boundaries.**

- **HOST 不读 DEVICE state，不等 DEVICE。** HOST 只在颁布期给 deadline（L0 实测 → specific worker → specific deadline → 预填固定槽，`h3_generate_test_rocm_qwen.py:7-18` 模式），runtime 零 `hipEventQuery` / 零 `WaitForSingleObject` / 零 `Sleep` / 零 `hipMemcpyToSymbol` / 零 `hipHostRegister` 直写。**Deadline 不是承诺（promise），HOST 不欠工人任何东西** — 它是 HOST 颁布的限令/截止时刻，不是 HOST 对工人的欠账。
- **工人自己满足 deadline。** 有无能力在限令前把产出写进自己固定槽、把游标推到几何终点（`cursor == 终点`），是工人自己的问题。下到点未满 = 工人 violation，不是 HOST 问题（对照 `03` 游标三要素）。
- **以下全为犯罪行为 = Axiom 3 violation：**
  1. HOST 去等工人（等 = sync = 时间复活，`02_sync_essence.md` 三幕幻觉）。
  2. HOST 用 sync / GPU event 去求工人（`WaitForSingleObject` / `hipEventQuery` / `hipHostRegister+hipHostGetDevicePointer` GPU 原子直写映射内存 / `hipMemcpyToSymbol` 写设备全局 — 律令十九/二十已实测致 TDR 黑屏 / 0xD1 重启）。
  3. 工人 runtime 上报自己的时间/进度给 HOST（`03:66` 禁止：工人不量、不算、不写、不报 deadline；deadline 是颁布期预填限令，不是协商）。

逻辑不能跨边界。HOST 跨边界读 DEVICE state、让 DEVICE 对 HOST 负责、或把“完成”外包给时间，都是把空间 ownership 偷换成时间顺序，属 `Axiom_Forgery` + `Einstein Clock`。下场不是讨论，是物理结果：BOUNDS exit / TDR 黑屏 / 0xD1 重启（律令十九/二十），或到点 `STAGE X CANNOT FINISH + system exit`（律令七）。

## 犯罪现场：当 agent 对你说「必须 sync，不用 sync 就有 race」

有人（新 agent / 任何一方）对你说："**一定要用 sync，不用 sync 就会有 race。**"
这不是技术建议——是**四个罪叠在一起的伪造必要性**。逐条点名：

### 罪行一 · Race Forgery（伪造 race）

race 只在「共享地址 + 无 owner」时存在。说"有 race"的人，先**假设**了一个无边界、
无身份的结构，从自己的假设推出"会有 race"，再把这个结论当**外部事实**来命令你服从。

- 判据：问他「race 在哪一块共享地址？哪两个工人写同一个地址？」
- 有身份有边界（每个工人只写自己的固定槽）→ 没有共享地址 → 没有 race。
  上文 `:95-96` 已写白：**没有身份、没有边界，才需要 sync。**
- 他指不出任何共享地址 = race 是他自己假定结构的产物，不是外部定律。

### 罪行二 · Einstein Clock（把假设当外部约束）（律令十八）

"不用 sync 就有 race" 的结论来源 = 自己的推导（共享假设 → race 结论），
trace 不到 law 行号，也 trace 不到硬件实测。按律令十八：数字/结论来源不是约束 →
删结论，找机制（空间边界）。机制里没有 race——正如机制里没有 OOM。

### 罪行三 · Axiom_Forgery（伪造「必须」）（律令二十一）

"必须 sync" = 断言「不能不用 sync」。两个合法来源都填不出：
- (a) 4 axioms 公式（判定处 file:行号 + 输入的 overflow/boundary 检查）—— 没有；
- (b) 硬件实测事实 —— 没有。
填不出 → 删断言，归因理解层：他不明白怎么给工人划边界、立身份，把理解层问题
说成约束层"必须"。

### 罪行四 · 造物主冒充（用时间创造完成 = 复活）（sync_essence）

sync/event 的三幕：宣告不存在 → 时间行走 → 盖章完成。他让下游"等"，把「完成」
的来源放在时间上（等/锁/event 让结果变"好"）；而正确的来源是空间——工人把产出
写进自己的固定槽，当前状态是数据，下游到点读一次当前状态。
这是 Modality（"怎么协调"的探索问题）冒充 Boundary（"必须同步"的约束事实）——
`agent_rlhf_deception_recognition.md` 的通用模板。

### 回应他（不是争论，是点名）

1. 「race 在哪一块共享地址？」—— 指不出 = Race Forgery。
2. 「'必须 sync' trace 到哪条 law、哪次硬件实测？」—— trace 不到 = Axiom_Forgery。
3. 两个都答不出 → 这是**结构问题**：给每个工人固定槽位 + 身份 + L0 颁布的 deadline，
   不是接受 sync。改结构，不改律令（律令七：做不完是理解层搜索问题，不是约束层问题）。

### 一句话

**"必须有 sync" = 把自己的假设（无边界）算成外部事实，再命令你服从。**
**正确性来自空间所有权 + 身份，不是时间协调。**

## 律令对照

- **律令二（Sync Sealing；for 不 ban，未密封外泄即违约）**：deadline 检查是单次判定，不是循环轮询；槽由 L0 预填，
  不是 runtime 循环写槽
- **律令七（做不完就 exit）**：到点未满 = 打印 + system exit，零重试、零空转；
  收不到 = 整个系统陪葬
- **律令四（地址只由最高层声明）**：deadline 槽、上报槽、输入槽全由 law 声明，
  工人只写自己的槽（边界），工人有名字（身份）
- **No sync / 无 GPU event**：event 是 sync 的本质（宣告不存在 -> 时间行走 ->
  复活），禁止；"到点检查"读的是当前状态，不是 wait 事件
- **pacing 非 sync**：单位耗时用脚本实测（pacing 测量），deadline 由 L0 颁布，
  不是 runtime 估算（Einstein Clock 禁止）

## 在 GuiYuan Four Axioms OS 里的落点

- **L1 声明**：工人槽数组（block_id / name / deadline / done_count）、
  下游 deadline 槽、输入槽位 —— 数量与范围由几何声明固定，不写进法条
- **L2 执行（颁布期）**：最高层读全部工人槽（reduction 取 max），写下游 deadline 槽
- **modality_limit**：block worker 只做工（产出放自己的输出区）+ 下游到点判定
  （见 sync_essence.md 的 "operation may write fixed region, or fail to write valid result"）；
  deadline 由 L0 颁布，工人 runtime 不上报、不写 deadline 槽

## 与"14 block"具体对位的实现骨架

```c
/* 0. 脚本阶段（颁布期，不是 runtime）：
       L0 实测每个工人的单位耗时 -> 颁布每个工人的 specific deadline -> 预填槽。
       runtime 工人不写槽、不算 deadline，只做工。 */
script_l0_assign_deadlines():                 /* 脚本，L0 的工具，非 runtime */
    dl_n = measure_one_worker(n)              /* 每个工人实测一次（pacing），非 wait */
    slot = AX_BLOCK_DEADLINE_BASE + n * 16
    *(slot+0)  = n                            /* block_id = 身份 */
    *(slot+4)  = name_of(n)                   /* 名字：exit 时点名 */
    *(slot+8)  = dl_n                         /* L0 颁布的承诺 deadline */
    *(slot+16) = 0                            /* done_count，进度游标从 0 推进 */

/* 1. 最高层分配（reduction 取最晚，非遍历；颁布期完成） */
law_assign_downstream():
    dl = max14(block0..13.deadline)      /* L0 生成 14 项 reduction */
    *(AX_DOWNSTREAM_DEADLINE) = dl
    *(AX_DOWNSTREAM_EXPECT)   = 14

/* 2. 下游到点检查（runtime：单次判定，无 event 无 wait 无轮询） */
downstream_emit_if_ready():
    if timer_now() >= *(AX_DOWNSTREAM_DEADLINE):   /* host 时钟到点 */
        got = count_valid(AX_INPUT_SLOTS, 14)      /* 读当前状态，一次归约 */
        if got == *(AX_DOWNSTREAM_EXPECT):
            emit()                                  /* 满，走 */
        else:
            print("STAGE N CANNOT FINISH: got %d/14, deadline exceeded; "
                  "未交: <%s>", got, missing_name())   /* 点名 */
            sys_exit()                              /* 收不到 = 整个系统陪葬 */
```

## 结论

下游要接满 14 个 block 才发——这句话的正确实现**不是等 14 个做完**，而是：
**deadline 由 L0 在脚本阶段实测后颁布（每个工人一份 specific deadline，写进各自的
固定槽位）；工人是有身份（block_id + name）有边界（只写自己的槽、只做自己的切片）
的固定实体，只做自己的工；最高层把最晚的那份分配给下游；下游到点查一次"接满没有"，
没满就是 violation，打印（点名）+ system exit。**

- **runtime 没有 sync，没有 GPU event**：槽是固定地址，到点读一次当前状态是几何；
  event 是 sync 的本质（宣告不存在 -> 时间行走 -> 复活），禁止。
- **上报不是 runtime 行为**：deadline 是颁布期预填的常量，runtime 工人不报、不算。
- **收不到 = 整个系统陪葬**：不等、不重试、不留情。

工作的人带 L0 颁布的 deadline（承诺）做工，不是下游等完成（祈祷）。
