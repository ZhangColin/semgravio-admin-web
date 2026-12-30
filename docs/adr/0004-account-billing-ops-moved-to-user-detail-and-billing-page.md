# 账户动账迁出项目抽屉：迁至平台用户详情与余额与流水页，项目详情只留资金读面与扣减源

状态：Accepted（2026-12-30，#133 批次落地；取代 [ADR-0003](0003-billing-ops-in-project-drawer.md)）

## 背景

[ADR-0003](0003-billing-ops-in-project-drawer.md) 把账户运营域五个写操作挂在项目详情抽屉「计费运营」签，理由是后端当时只提供写端点、没有余额与流水读面，也不立菜单叶。2026-12-30 平台重设计后，admin BFF 已补齐平台用户（列表／详情／名下项目／余额与流水／操作记录）、余额池与全平台流水／操作记录／计费参数读面，并新增项目资金只读读口与扣减源修改新路径；菜单重组为「工作台＋AI 平台 5 个二级目录 19 个叶子」，权限码由 87 个收拢为 46 个（账户级敏感动作仍保留独立码）。

## 决策

1. **账户级动账三操作迁到平台用户详情独立页**（`/aiplatform/user/:accountId`，页头动作，分别按 `admin:aiplatform:billing:grant`／`billing:manual-topup`／`billing:adjust` 显隐）：赠送、手动充值录入（实到金额・到账时间・依据三项必填）、余额调整（带符号非零、原因必填）。金额按元输入（两位小数）提交转整数分，高风险写操作二次确认；回执为操作记录视图，成功后刷新余额、流水与操作记录；失败走 `onError` 原文 toast 并保留弹窗可重试。
2. **计费参数调整迁到余额与流水页**（`/aiplatform/billing`「计费参数」页签）：参数项由枚举下拉选择（不手输键名），修改挂 `admin:aiplatform:billing:param`，二次确认＋原因必填，提交体 `{value}`，成功后重读清单。
3. **项目详情独立页只保留「资金」页签的只读面与扣减源修改**：只读 `GET /projects/{projectId}/billing` 展示项目余额池、扣减源与来源账户（项目池可空）；修改扣减源走新路径 `POST /projects/{projectId}/billing/deduction-source`（挂 `admin:aiplatform:billing:deduction-source`，二次确认；`source=1` 账户余额用可搜索平台用户下拉选账户，不手输 ID）。
4. **旧入口与旧路径不保留兼容**：项目详情不再有「计费运营」签；旧混合写口 `POST /billing/grant|manual-topups|adjustments`、旧扣减源路径 `/billing/projects/{projectId}/deduction-source` 一律不调用、不作重定向。账号档案嵌件同步退场（#140），归属人统一用四字段（`ownerAccountId`／`ownerKind`／`ownerKindName`／`ownerDisplayName`）展示，账号可点击跳平台用户详情，访客不可点。

## 后果

- 原先「零读面」的五个账户运营写操作各自有了完整读面与入口：账户级动账在平台用户详情、计费参数在余额与流水页、项目级扣减源在项目详情资金签。
- 五个权限码 `admin:aiplatform:billing:{grant,manual-topup,adjust,deduction-source,param}` 保持不变，仅挂载位置迁移。
- 项目详情回到「项目自身资金配置」的职责，不再承载账户级运营；ADR-0003 随之作废。
