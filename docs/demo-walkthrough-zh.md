# BTYC Demo Walkthrough

这份文档是给现场演示的人准备的。
目标不是只告诉你“点哪里”，而是帮助你讲清楚每一步在解决什么问题。

---

## Demo 主线

你们的 demo 最好始终围绕这一句来讲：

> 我们把 treasury intent 变成 governance-approved execution。

换成更口语的话就是：

> 我们不是只告诉 DAO 国库“现在有什么钱”，而是帮助它找到机会、形成提案、完成治理、交给 Safe、最后再追踪结果。

---

## 推荐演示顺序

1. Dashboard
2. Strategy
3. Generate Payload
4. Submit Snapshot
5. Governance Bridge
6. Safe Queue
7. Execution Result

---

## 1. Dashboard

### 你在做什么

展示 treasury 当前真实状态。

### 你可以怎么说

这里不是静态展示，而是先把国库当前的真实仓位拆出来，分成 idle 和 yielding 两类。
所以 treasury manager 不只是知道还有多少钱，而是知道这些钱现在在哪里、有没有在工作。

### 评委能听懂的重点

- 这是 live treasury context
- 后面的策略不是空中楼阁
- 你们是从真实持仓出发的

---

## 2. Strategy

### 你在做什么

用 policy 去筛 vault，然后找出最优候选。

### 你可以怎么说

在这一步里，我们用 Earn API 拉目标链上的 vault，再按 treasury rules 去筛。
当前 demo 的范围是单资产、单链、单协议，也就是 USDC、Arbitrum、Morpho。
再加上 minimum APY、minimum TVL、redeemable only，这样筛出来的结果更真实，也更像 treasury policy。

### 评委能听懂的重点

- 不是单纯比较 APY
- 是 policy-qualified vault discovery
- 有 allowlist 和风险条件

---

## 3. 选择 vault

### 你在做什么

从合格候选里选一个 proposal target。

### 你可以怎么说

我们没有静默默认第一名，而是允许 treasury operator 明确选择要提交进治理流程的 vault。
这样推荐结果、提案目标、后续执行目标就能对上。

### 评委能听懂的重点

- 不是黑箱决策
- 有 human-in-the-loop
- proposal target 是清晰的

---

## 4. Generate Payload

### 你在做什么

把策略建议变成治理输入。

### 你可以怎么说

这一步会把 treasury policy、选中的 vault、路由上下文整理成一个 proposal draft。
所以这里完成的是从 strategy layer 到 governance layer 的转换。

### 评委能听懂的重点

- 不是“看完数据然后人脑记住”
- 是结构化地形成 proposal payload

---

## 5. Submit Snapshot

### 你在做什么

真正把 proposal 提交进 Snapshot。

### 你可以怎么说

这一步很重要，因为它把前面的 treasury recommendation 正式放进治理流程。
所以后续 Safe proposal 不是拍脑袋来的，而是有 governance context 的。

### 评委能听懂的重点

- governance-aware treasury flow
- 不是中心化按钮直接执行

---

## 6. Governance Bridge

### 你在做什么

把投票结果同步回来，并桥接到 Safe。

### 你可以怎么说

Governance Bridge 是我们最看重的一层。
因为很多系统能做到 proposal creation，但做不到“投票通过之后怎么往下走”。
我们这里会读 Snapshot proposal 状态，一旦满足通过规则，就往下创建 Safe proposal。

### 评委能听懂的重点

- governance result is not the end
- safe handoff is part of the product

---

## 7. Safe Queue

### 你在做什么

展示治理结果已经变成了 Safe proposal。

### 你可以怎么说

这一步说明治理结果已经不只是投票页面上的一个结论，而是变成了 Safe 里的 pending multisig action。
换句话说，就是从 consensus 走到了 execution-ready object。

### 评委能听懂的重点

- 从 governance signal 到 executable transaction

---

## 8. Execution Result

### 你在做什么

继续解释后续执行和资金去向。

### 你可以怎么说

Execution Result 这块存在的意义，是为了避免 treasury action 在“proposal created”这里就断掉。
如果后续已经有真实执行 hash，这里还能继续结合 LI.FI status 去看资金路径和最终目标。

### 评委能听懂的重点

- 你们在乎 final destination
- 你们不是只做前半段治理页面

---

## 如果现场卡住，怎么圆

### Snapshot 状态没刷新

可以说：

> 现在卡在外部治理状态同步，但 proposal creation 和 governance bridge 设计已经成立。

### Safe 还没执行

可以说：

> 现在已经成功把治理结果推进到 Safe 队列里，剩下的是多签执行阶段。

### LI.FI 暂时不可用

可以说：

> 我们已经对上游短时不可用做了 graceful fallback，所以不会静默失败；这部分更像执行层的临时网络状态，而不是产品逻辑断掉。

---

## 最后一段收尾

你们可以这样总结：

BTYC 不只是一个 treasury dashboard。
它展示的是 treasury action 如何从资产状态出发，经过 vault discovery、proposal generation、governance approval、Safe handoff，再走向 execution traceability。

对 DAO treasury 来说，这意味着 treasury movement 不再只是人工讨论和人工操作，而是开始进入一个更可解释、可治理、可执行的流程。
