# BTYC Demo 视频口播稿

这是一版适合直接录屏念出来的大白话版本，控制在 4 到 5 分钟左右。

---

## 开场

大家好，我们这次做的项目叫 **BTYC，Bored Treasury Yield Club**。

它不是一个单纯展示资产的 treasury dashboard，而是一条完整的 DAO treasury workflow。

我们想解决的问题是：

- DAO 能看到国库里有什么钱，
- 也能讨论该怎么调仓，
- 但从“发现机会”到“治理批准”再到“真正执行”和“追踪结果”，中间往往是断开的。

BTYC 想把这几段连接起来。

---

## 第一部分：Dashboard

首先我们看 Dashboard。

这里展示的是 treasury 的实时状态，包括：

- 总资产
- 闲置资金
- 已经在赚收益的资金
- 还有预计年化收益

下面这个 Live Positions 会把当前仓位拆开给我们看。
也就是说，我们不只是知道 treasury 有多少钱，而是知道：

- 钱现在在哪条链上
- 是闲置状态还是已经部署出去
- 当前具体放在什么位置

所以这一步解决的是“看清楚 treasury 现在的真实状态”。

---

## 第二部分：Strategy

接下来进入 Strategy 页面。

这里是我们把“看资产”变成“做决策”的地方。

系统会基于当前 treasury 的约束去筛选 vault。
现在这个 demo 的执行范围我们收得比较真实：

- 资产是 USDC
- 资金来自 Base
- 目标链是 Arbitrum
- 协议范围是 Morpho
- 再加上 minimum APY、minimum TVL、redeemable only 这些条件

然后点击 **Find Best Yield**，系统会去拉取 vault 数据，筛出符合 treasury policy 的候选。

重点是，这里不是只显示一个结果，而是会把：

- 哪些 vault 符合条件
- 哪些 vault 被过滤掉
- 每个 vault 的 APY、TVL、地址

都展示出来。

而且我们没有偷偷默认用第一名，而是允许用户手动选中一个 vault 作为 proposal target。

这一步的意义是：
我们不是凭感觉说“这个收益看起来不错”，而是把选择过程做成一个透明、可解释的 treasury policy decision。

---

## 第三部分：Generate Payload + Snapshot

选中 vault 之后，我们点击 **Generate Payload**。

这一步会把刚才的 treasury decision，整理成一个可以进入治理流程的 proposal draft。

也就是说，系统会把：

- 当前 treasury 状态
- 目标 vault
- 筛选规则
- 执行上下文

都打包成一个 governance payload。

然后点击 **Submit Snapshot**，这条策略建议就不再只是页面里的建议，而是真正进入 Snapshot 治理流程的 proposal。

这里很重要的一点是：
我们不是绕过治理直接执行，而是先把 treasury action 提升成 governance action。

---

## 第四部分：Governance Bridge

接下来我们打开 Governance Bridge。

这个页面的作用，是把治理结果继续往执行层推进。

它会去读：

- Snapshot proposal 的状态
- 投票结果
- 是否已经满足通过规则

然后在通过之后，自动把这条经过治理批准的动作，转换成一个 Safe proposal。

这一步是整个产品里我觉得最关键的地方之一。

因为很多项目做到治理投票就结束了，但现实里的 treasury 难点恰恰是：

“投票通过之后，怎么安全地交给 Safe 去执行？”

Governance Bridge 就是在做这件事。

---

## 第五部分：Safe Proposal 和 Execution Result

治理通过以后，系统会生成一个 Safe proposal。

这样 treasury owner 就可以在 Safe 里继续确认这笔动作，而不是让页面自己偷偷发链上交易。

我们最后再到 Execution Result 页面。

这个页面不是单纯告诉你“提案发出去了”，而是继续往后看：

- Safe proposal 现在是什么状态
- 如果已经有执行 hash，可以继续看 LI.FI 的执行状态
- 资金最终要去哪里
- 最终资产会变成什么

这一步很重要，因为 treasury automation 最怕的是：

“建议生成了、治理也过了，但最后钱到底去哪了？”

我们想把这件事也做成可解释、可追踪的。

---

## 结尾

所以总结一下，BTYC 想表达的不是“我们做了一个 treasury dashboard”。

而是：

我们把 treasury operation 里面最容易断开的几段，

- discovery
- governance
- execution
- verification

连接成了一条完整链路。

也就是：

**from treasury intent to governance-approved execution.**

这就是 BTYC 的核心故事。
