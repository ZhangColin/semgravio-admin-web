/**
 * AI 平台（aiplatform，#56/#57/#58/#60/#61）——类型契约。
 *
 * 消费 admin BFF `/api/admin/aiplatform/**`（admin#62 定稿、#63–#73 落地；契约正本 =
 * admin :8081 `/v3/api-docs`，逐字镜像 aiplatform provider `/api/backoffice/**`）。
 * 契约事实（api-docs 实测，2026-09-16）：
 * - `id`/`projectId` 为 Long/TSID → JSON **字符串**；`amount` 为 Long（分）→ JSON **string**（同 payment，框架全局序列化）。
 * - 枚举带 `statusName`/`typeName`/`kindName` 中文名（ADR-0009 直读，不做端侧 code→中文映射）；本体为 Integer code。
 * - 订单状态五态（controller 文档 + provider OrderStatus 印证）：1=待报价 2=已报价(=待支付) 3=已支付 4=已归档 5=已取消。
 *   未支付态 = 1|2（报价/取消守卫）；重试归档 = 3（已支付未归档卡单）。
 * - 项目状态两档（provider 文档「1=进行中, 3=已归档」，码位 2 已注销不复用）：筛选三档单选 =
 *   全部(缺省)/进行中(1)/已归档(3)——与订单 status 多选逗号串有意不同（单值直传）。
 * - 项目类型 1=官网 2=电商（v1 单模板，分类仅展示，typeName 随行）。
 * - 对话史 kind 1=user 2=agent 3=question 4=answer 5=closing 6=guide 7=quote；全量同序（id 升序=对话序）；
 *   question/closing/attachments/quote 为事件载荷原样（admin#75 已钉进 swagger @Schema——结构见
 *   各 payload 接口注释；载荷缺失/形状不符走空态不报错）。kindName 中文名随行直读（7=报价卡）。
 * - 版本列表 = 容器 git log 新→旧；回滚版本 runId 空、rollbackFrom 锚定源版本；
 *   版本详情 closing 为收尾卡载荷（与对话史 kind=5 同载荷 #88，可空——收尾卡缺位/回滚版本无收尾卡）。
 * - costSummary.cost 为按币种分桶（admin#75 已文档化）；unpriced=true 成本不完整。
 * - 价目史 `priceEntries` append-only 全量、新→旧，每条带操作者（存量行操作者为 null）。
 * - 分页全链 1-based（ADR-0012），请求 `page` 直传零 ±1。
 * - `status` 多选筛选项（订单域）：逗号分隔单值（`status=1,5`，BFF 拼串透传 provider 签名协议）。
 * - 沙箱域（#60，provider 枚举印证）：期望态 1=运行 2=休眠 3=封存（DB 意图侧）/实态 1=运行中
 *   2=已停止 3=无容器 4=未知（docker 探查一瞥，不落库）两列如实分示——「期望运行而实态无容器」
 *   即漂移行；置备状态 1=置备中 2=就绪 3=失败；环境类型 1=开发 2=测试 3=生产（v1 仅 DEV）。
 *   四写守卫链 WSP_001→007(非 DEV)→015(run 在途)→009(置备在途/封存态)→017：唤醒无状态限制
 *   （封存走深度唤醒、漂移行幂等重建），休眠/重建/封存同拒置备中(1)/封存态(3)。
 *   四写响应＝动作后的观测详情（WorkspaceDetail，区别于订单 OrderWriteAck——响应即新事实，
 *   前端直接回填抽屉免二次回读）；错误码数字形＝域码 1×1000＋序号（1001/1009/1015/1016/1017）。
 * - 成本域（#61，4 读端点）：时间窗 from/to **必填**（BFF 不设默认窗口；半开 [from,to)、
 *   ISO-8601 Instant UTC 带 Z）；五档 token 经全局 ToStringSerializer 序列化为 JSON string
 *   （前端兼容 `number | string`）；
 *   `cost` 按币种分桶（admin#75 已文档化——键 = ISO 4217 币种码、值 = 金额直读不折算，
 *   swagger number 可能带小数，**不做分→元换算**；空对象 = 无用量或全未配价不伪装 0）；
 *   byAgentKind 的 agentKindName 为 null 落「—」桶
 *   （辅助标记）；项目成本清单排序服务端定死成本降序（全未配价排后 allUnpriced=true）。
 *   #130 计费项改造：总览与项目下钻新增 byBillingItem（按计费项聚合，缺价项 cost 空对象显
 *   「未配价」）；全局/下钻 unpriced 八件口径（billingItem/billingItemName/meteringUnit/
 *   band/bandName/quantity）；/costs/projects 字段不变。
 * - 单价表域（#62，3 端点）：`unitPrice` BigDecimal → JSON **string** 明文小数、**请求侧为 number**
 *   （REQ-20 #75——预填保响应原串勿经 Number() 往返，微小价位会落科学计数法形）；改价＝同事务
 *   关当前行+开新行（closed 行保留原开行操作者不被改写，opened 行落 X-User 落痕）；`effectiveTo`
 *   null 即当前行（改价/停用目标位，METER_007 目标非当前行 409）；无「开行」端点（种子脚本通道）。
 * - 素材域（#63，5 端点）：status 单选两态（1=启用 2=停用，缺省全部——与订单多选逗号串有意不同）；
 *   `kind` 为 **string 裸值**（v1 业务口径恒 "PRD"，无 *Name 字段——专有名词直显，不映射）；
 *   sunkFrom/sunkTo **闭区间含两端**、ISO-8601 Instant UTC 带 Z（同成本域时间窗口径，区别于
 *   订单/项目创建区间的本地串）；排序服务端定死沉淀时间倒序（新在前）。停用⇄启用可逆且重复幂等、
 *   删除不可逆（治理移除，不动来源项目；回执＝删除前终态 summary——确认移除了什么）。错误码数字形
 *   ＝域码 2×1000＋序号（KNW_005→2005 查无 404 / KNW_006→2006 缺 X-User 头 400 / KNW_007→2007
 *   未知 status 400）。
 *
 * 技能域（#67 技能管理，技能线 8 端点）：清单**无分页**（有界目录）、服务端排序内置在前；
 *   id 为 opaque 串两形制（内置＝`builtin:<技能名>` / 安装＝TSID 十进制串）——一律 string 透传、
 *   禁止数值化；source 1=内置 2=安装、status 1=启用 2=停用（与素材域同构），`*Name` 随行直读。
 *   安装命令无 tag/ref 字段（repoUrl＋excludeDirs[]，版本恒＝装时 HEAD commit）。回执三形：
 *   install＝装入条目 summary[] / uninstall·启停＝单个 summary（uninstall＝删除前终态）/
 *   update＝from→to＋removedSkillNames[]＋终态行集（from==to＝幂等未落痕未写行）。
 *   `updateAvailable` 为来源包级标记（true=远端 HEAD≠装时版本；null=未检查过、内置恒 null）
 *   ——**不门控更新动作**（provider 不保证检查过）。留痕 append-only 倒序、卸载不删痕。
 *   错误码数字形＝域码 7×1000＋序号（SKL_001→7001 查无 404 / SKL_002–007 安装失败族 /
 *   SKL_008→7008 有指派在身 409 / SKL_013→7013 更新整体拒绝 409）。
 *
 * 智能体配置域（#69 初建；#118 重设改版；#127 追平 #122——23 件读面／8 件全量写／20 件留痕／工具双槽位）：
 *   两座智能体（main/executor，designer 已退役）覆盖态读写——23 件读面（13 件＋内容安全审核开关
 *   safetyCheckEnabled＋生成上限三件 roundsLimit/durationLimitMinutes/promptTokensLimit 生效值、
 *   三覆盖标记、三代码缺省预览）；PUT 8 件全量终态（systemPrompt/modelConfigKey null/缺省/纯空白＝
 *   清覆盖回落枚举默认；webSearchEnabled/fetchUrlEnabled/safetyCheckEnabled 缺省＝true 开；
 *   三上限 null/缺省＝清空覆盖回落代码缺省、非正＝显式不限、须整数（小数 400 PRJ_093），
 *   表单初始化拉齐 23 件全量提交防缺省/覆盖被误刷回）；20 件留痕 append-only 倒序，回滚＝old 八件快照写回。
 *   边缘调用点四把（naming/compaction/classification/refinement，precheck 已退役），窄值面仅
 *   modelConfigKey 一件，留痕同形且新件恒缺省态。工具面两座槽位（main＋executor 两行），开关窄幅
 *   写口 PUT /agent-tools/{slot}/{toolName} 仅增强两件（web_search/fetch_url），
 *   两槽同名工具各自独立；骨架/harness 内建 403 PRJ_036 锁死、enabled 缺省 400 PRJ_037、未知槽位/工具
 *   404 PRJ_035。错误码数字形＝PRJ 4xxx（4033 查无 404 / 4034 操作者缺 400 / 4035 工具无 404 /
 *   4036 锁死 403 / 4037 目标态缺 400 / 4064 边缘点查无 404 / 4074 缺配置 400 / 4075 停用 400 /
 *   4093 生成上限小数 400）。
 *
 * 合同域（#87，A 批 T1，9 端点；契约正本＝admin HEAD DTO `@Schema`，逐字镜像 provider
 *   BackofficeContract*）：六态人工推进 1=准备中→2=待核对与签署→3=签署进行中→4=签署完成
 *   （末边须双方均签），旁落 5=签署失败或过期（自 2/3）、旁支终态 6=已撤回或作废（1/2/3 可达）；
 *   终态 4/5/6 永不物理删除，撤回/作废后重建＝换新号（POST /contracts/orders/{orderId} 无请求体，
 *   旧行终态保留）。清单行**不带** needsUpdate/签署位（wire 如此——两字段仅详情 contract 段可观测）；
 *   needsUpdate＝草稿态（1/2）且冻结集与订单现值不一致的派生标志（record 重录即清零）。
 *   七写回执均＝单段合同体（Contract，非三段 detail——前端不消费，toast＋回读＋刷新）；
 *   留痕 transitions 六类动作（1=推进 2=撤回 3=作废 4=签署标记 5=草稿重录 6=失败或过期，
 *   非迁移动作 from=to）；签署标记不自动迁移状态（「签署完成」由 advance 显式推进）；
 *   错误族 ORD_02x 数字码透传不判码（ORD_020 查无/021 无边/022·023 依据/024 活跃唯一/
 *   025·026 冻结集前置/027 双签门禁/028 签署位幂等/031 重录窗口/032 内容超长）。
 *
 * 付款核验域（#89，A 批 T2，5 端点；嵌订单详情独立页「付款核验」签无独立页——付款域无统一顶层
 *   路径，照 provider 路由原形：plan/plan-nodes 挂 orders/{orderId}、verify/reject 挂
 *   payment-nodes/{nodeId}、凭证内容挂 payment-vouchers/{voucherId}）：节点五态 1=待支付
 *   2=支付处理中 3=支付失败或关闭 4=线下转账待核验 5=已到账（v1 只走凭证核验 1→4→5，
 *   2/3 渠道真接后启用；4=唯一可核验/打回态）；全额判定归 provider（累计核到账≥节点额自动
 *   转已到账、不足留痕回待支付且累计不清零）；节点录入整组替换且「支付活动未开始」为重录
 *   唯一窗口（409 ORD_044——前端不预判）；附言码＝`<合同号>-K<序>`；金额 Long 分 string。
 *   detail 三段＝plan 活跃计划全量＋trails 留痕时间线（新→旧跨节点）＋history 历史计划行
 *   （不含活跃行）；订单无计划 404 ORD_036 → 面板缺席（NEmpty，prd-pane 先例）；凭证内容
 *   ＝二进制无信封 blob（Content-Disposition 文件名透传，源码包先例）。三写回执＝PaymentPlan
 *   现值（不含 trails/history）——不消费：toast＋回读 detail。错误族 ORD_03x/04x 透传不判码
 *   （036 无计划/037 节点无/038 状态守卫/039 录入无效/041 核验无效/042 打回依据/043 操作者/
 *   044 重录窗口/045 凭证归属）。
 */
declare namespace Api {
  namespace Aiplatform {
    /** 订单状态（五态）：1=待报价 2=已报价 3=已支付 4=已归档 5=已取消。 */
    type OrderStatus = 1 | 2 | 3 | 4 | 5;

    /** 交付物类型（下单冻结）：2=系统——系统单值（设计线已随平台重设退役）。 */
    type OrderDeliverableType = 2;

    /** 价目史行（append-only；detail 响应带操作者两列）。 */
    interface OrderPriceEntry {
      id: string;
      /** Long（分）→ JSON string */
      amount: string;
      /** ISO 4217；v1 恒 CNY */
      currency: string;
      note: string | null;
      /** 操作者留痕（存量行为 null） */
      operatorId: string | null;
      operatorName: string | null;
      createdAt: string;
    }

    /** 订单列表行（GET /orders items 元素）。 */
    interface OrderSummary {
      /** TSID → string */
      id: string;
      projectId: string;
      projectName: string;
      /** 归属账号 id（稳定账号标识；访客单为 null） */
      ownerAccountId: string | null;
      /** 归属类型码（1=账号 2=访客——访客单无账号 id、显示名为 null） */
      ownerKind: ProjectOwnerKind;
      /** 归属类型名（账号／访客） */
      ownerKindName: string;
      /** 下单用户显示名（访客单或账号缺档为 null） */
      ownerDisplayName: string | null;
      status: OrderStatus;
      statusName: string;
      /** 交付物类型（下单冻结；系统单值 2）——取件走 source-package。 */
      deliverableType: OrderDeliverableType;
      deliverableTypeName: string;
      /** Long（分）→ JSON string；待报价 null */
      amount: string | null;
      currency: string;
      createdAt: string;
      quotedAt: string | null;
    }

    /** 订单详情（GET /orders/{id}；价目史全量新→旧 + PRD 快照 + 状态时点组）。 */
    interface OrderDetail {
      id: string;
      projectId: string;
      projectName: string;
      /** 归属账号 id（稳定账号标识；访客单为 null） */
      ownerAccountId: string | null;
      /** 归属类型码（1=账号 2=访客） */
      ownerKind: ProjectOwnerKind;
      /** 归属类型名（账号／访客） */
      ownerKindName: string;
      /** 下单用户显示名（访客单或账号缺档为 null） */
      ownerDisplayName: string | null;
      status: OrderStatus;
      statusName: string;
      deliverableType: OrderDeliverableType;
      deliverableTypeName: string;
      amount: string | null;
      currency: string;
      /** 最新报价备注 */
      note: string | null;
      /** 下单冻结的已确认用户面版本号（#113：旧双版本引用收敛为一个；null＝遗留单）。 */
      confirmedVersionNo: number | null;
      /** 遗留单双版本引用（新单不写恒 null、历史单照读）——新单读版本以 confirmedVersionNo 为准。 */
      prdVersionNo: number | null;
      demoVersionNo: number | null;
      /** scope 工作副本三段（未录入 null） */
      scopeDeliverables: string | null;
      scopeAcceptance: string | null;
      scopeTimeline: string | null;
      priceEntries: OrderPriceEntry[];
      /** 下单冻结的 PRD 快照正文 */
      prdSnapshot: string | null;
      createdAt: string;
      quotedAt: string | null;
      paidAt: string | null;
      archivedAt: string | null;
      archiveOperatorId: string | null;
      archiveOperatorName: string | null;
      cancelledAt: string | null;
      cancelReason: string | null;
      cancelOperatorId: string | null;
      cancelOperatorName: string | null;
    }

    /** 写操作回执（quote/cancel/retry-archive；成功后前端不回读此体、自行回详情+刷列表）。 */
    interface OrderWriteAck {
      id: string;
      projectId: string;
      status: OrderStatus;
      statusName: string;
      deliverableType: OrderDeliverableType;
      deliverableTypeName: string;
      /** 下单冻结的已确认用户面版本号（与详情共用同一响应记录；null＝遗留单）。 */
      confirmedVersionNo: number | null;
      /** 遗留单双版本引用（新单恒 null）。 */
      prdVersionNo: number | null;
      demoVersionNo: number | null;
      amount: string | null;
      currency: string;
      note: string | null;
      scopeDeliverables: string | null;
      scopeAcceptance: string | null;
      scopeTimeline: string | null;
      quotedAt: string | null;
      /** 写回执的价目行不带操作者两列（契约如此，消费方不用） */
      priceEntries: Omit<OrderPriceEntry, 'operatorId' | 'operatorName'>[];
      createdAt: string;
      cancelledAt: string | null;
      paidAt: string | null;
      archivedAt: string | null;
    }

    /** GET /orders 查询参数。分页 1-based 直传；`status` 多选逗号拼接。 */
    interface OrderSearchParams {
      page: number;
      size: number;
      /** 状态多选（序列化为逗号分隔单值 status=1,5） */
      status?: OrderStatus[];
      /** 创建时间起（含），ISO-8601 本地串（如 2026-09-01T00:00:00） */
      createdFrom?: string;
      createdTo?: string;
      /** 归属账号 id 精确 */
      ownerAccountId?: string;
      /** 订单号精确（TSID 十进制；查无/非数值→空清单 200） */
      orderId?: string;
      /** 关键词：项目名或所属用户显示名（包含匹配） */
      keyword?: string;
    }

    type OrderFilter = Omit<OrderSearchParams, 'page' | 'size'>;

    /** POST /orders/{id}/quote body——amount 整数分（Jackson Long 兼容 number）。 */
    interface QuoteOrderCommand {
      amount: number;
      note?: string;
    }

    /** POST /orders/{id}/scope body——三段整组替换；空段显式 null 清空。 */
    interface OrderScopeCommand {
      scopeDeliverables: string | null;
      scopeAcceptance: string | null;
      scopeTimeline: string | null;
    }

    /** POST /orders/{id}/cancel body——reason 必填（空禁用确认）。 */
    interface CancelOrderCommand {
      reason: string;
    }

    /** 项目状态（两档）：1=进行中 3=已归档（码位 2 已注销不复用）。 */
    type ProjectStatus = 1 | 3;

    /** 项目类型：1=官网 2=电商（v1 单模板，分类仅展示）。 */
    type ProjectType = 1 | 2;

    /** 对话史条目 kind：1=user 2=agent 3=question 4=answer 5=closing 6=guide 7=quote 8=run_failure。 */
    type ConversationEntryKind = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

    /**
     * 问答卡载荷（kind=3 携带，其余 kind 为 null）——question-raised 事件 payload 原样
     * （admin#75 @Schema 文档化）。呈现投影 = `data.questions`；`data.toolCalls` 为答复续跑
     * 重建所需的待确认工具最小面（服务侧语义，不呈现）。
     */
    interface QuestionCardPayload {
      runId?: string;
      sessionId?: string;
      engine?: string;
      /** 单句概括（多问并一卡时为首个问题的原文） */
      summary?: string;
      engineRef?: string;
      data?: {
        toolCalls?: { id?: string; name?: string; input?: Record<string, unknown> }[];
        /** 问答卡投影（呈现主体）；custom 恒 true 可自由输入 */
        questions?: {
          header?: string;
          question?: string;
          multiple?: boolean;
          custom?: boolean;
          options?: { label?: string }[];
        }[];
      };
    }

    /** 收尾卡文件变更行（closing.files 元素）。 */
    interface ClosingFileChange {
      path: string;
      added: number;
      removed: number;
    }

    /**
     * 收尾卡载荷（kind=5 携带 / 版本详情锚定，#88 同载荷两承载面）——run-finish 收口扩载
     * 原样（admin#75 @Schema 文档化）。**可缺省键＝该轮无该事实**（全字段可选，按存在渲染）；
     * durationBreakdown 为平台分析口径，呈现可忽略（文档明示，不渲染）。
     */
    interface ClosingCardPayload {
      summary?: string;
      prdChanged?: boolean;
      prdNote?: string;
      systemChanged?: boolean;
      systemNote?: string;
      files?: ClosingFileChange[];
      durationMs?: number;
      selfTest?: { total?: number };
      /** 锚定版本 commit hash（全量 64 位十六进制） */
      version?: string;
      durationBreakdown?: {
        llmMs?: number;
        toolsMs?: number;
        selfTestMs?: number;
        closingMs?: number;
        attempts?: number[];
      };
    }

    /**
     * 圈注附件（kind=1 用户发言可携带，#97）——结构化定位＋标注类型，据此重建圈注 chip
     * （非截图）。annotation.kind 三值：select=点选锚定 / circle=拖框圈区域 / comment=历史兼容。
     */
    interface AnnotationAttachment {
      /** 恒 "annotation"（v1 唯一附件类型） */
      attachmentType?: string;
      annotation?: {
        kind?: string;
        anchor?: {
          /** CSS 选择器（select 点选） */
          selector?: string;
          /** 锚定文本（select 点选） */
          text?: string;
          /** 拖框区域（circle 圈选，页面坐标） */
          region?: { x: number; y: number; width: number; height: number };
        };
        note?: string;
      };
    }

    /**
     * 报价卡载荷（kind=7 携带，其余 kind 为 null，aiplatform#203）——仅事件＋订单引用，
     * **不含金额**（视镜非快照，aiplatform ADR-0017——金额/备注/状态呈现时取订单当前态）。
     */
    interface QuoteCardPayload {
      /** Long → JSON string（防 JS 精度丢失） */
      orderId: string;
      /** quoted=报价已出 / repriced=报价已更新（改价即刻对用户可见） */
      event: 'quoted' | 'repriced';
    }

    /** 项目归属类型码：1=账号 2=访客（#133 新契约归属人四字段之一）。 */
    type ProjectOwnerKind = 1 | 2;

    /** 项目容器状态六档（#133 新契约）：1 未生成 2 启动中 3 已封存 4 休眠 5 运行中 6 异常。 */
    type ProjectContainerStatus = 1 | 2 | 3 | 4 | 5 | 6;

    /** 项目列表行（GET /projects items 元素；清单 TSID 倒序=新项目在前，服务端定死）。 */
    interface ProjectSummary {
      /** TSID → string */
      id: string;
      name: string;
      /** 归属账号 id（访客项目为 null） */
      ownerAccountId: string | null;
      /** 归属类型码（1=账号 2=访客） */
      ownerKind: ProjectOwnerKind;
      /** 归属类型名（账号／访客） */
      ownerKindName: string;
      /** 归属账号显示名（访客项目或账号缺档为 null） */
      ownerDisplayName: string | null;
      type: ProjectType;
      typeName: string;
      status: ProjectStatus;
      statusName: string;
      /** 归档标记（与 status=3 同派生自 archived_at） */
      archived: boolean;
      /** 保持运行（#132）：true＝平台不自动休眠/封存该项目（只挡自动回收，手动动作照常） */
      keepRunning: boolean;
      /** 预览链接（纯计算不探测不唤醒；未生成过系统为 null） */
      previewUrl: string | null;
      /** 容器状态码（六档） */
      containerStatus: ProjectContainerStatus;
      /** 容器状态名（未生成／启动中／已封存／休眠／运行中／异常） */
      containerStatusName: string;
      createdAt: string;
      updatedAt: string;
    }

    /** 项目「保持运行」开关动作记录行（GET /projects/{id}/keep-running-actions；新在前）。 */
    interface KeepRunningAction {
      id: string;
      /** 动作码（1=打开 2=关闭） */
      action: 1 | 2;
      actionName: string;
      note: string | null;
      operatorId: string;
      operatorName: string | null;
      actedAt: string;
    }

    /** 项目余额池（从未入池为 null）。 */
    interface ProjectBillingPool {
      poolId: string;
      /** 余额（分，可为负；Long → JSON string） */
      balance: string;
      /** 币种（ISO 4217） */
      currency: string;
    }

    /** 项目余额与扣减源只读（GET /projects/{projectId}/billing）。 */
    interface ProjectBilling {
      projectId: string;
      /** 项目余额池（从未入池为 null） */
      pool: ProjectBillingPool | null;
      /** 扣减源码（1=账户余额 2=项目余额；未选为 null） */
      deductionSource: BillingDeductionSource | null;
      deductionSourceName: string | null;
      /** 选「账户余额」时的账户定格 id（TSID 字符串；未选或项目源为 null） */
      sourceAccountId: string | null;
      sourceAccountName: string | null;
      sourceSelectedAt: string | null;
      flippedAt: string | null;
      paid: boolean;
    }

    /** 订单引用（项目详情 activeOrder/latestOrder 内嵌摘要）。 */
    interface OrderBrief {
      id: string;
      status: OrderStatus;
      statusName: string;
    }

    /**
     * 成本指针（cost 按币种分桶，admin#75 已文档化——键 = ISO 4217 币种码、值 = 金额直读不折算；
     * 空对象 = 无用量或全未配价，空态文案不伪装 0。unpriced=true 成本不完整，无用量＝false 空态）。
     */
    interface CostSummary {
      /** 按币种分桶（金额 swagger number 直读——非平台 Long 分口径，不做 ÷100 换算） */
      cost?: Record<string, number>;
      unpriced: boolean;
    }

    /** 项目详情（GET /projects/{id}；清单字段全量 + 工作区引用 + 订单引用双档 + 成本指针）。 */
    interface ProjectDetail {
      id: string;
      name: string;
      /** 归属账号 id（访客项目为 null） */
      ownerAccountId: string | null;
      /** 归属类型码（1=账号 2=访客） */
      ownerKind: ProjectOwnerKind;
      /** 归属类型名（账号／访客） */
      ownerKindName: string;
      /** 归属账号显示名（访客项目或账号缺档为 null） */
      ownerDisplayName: string | null;
      /** 预览链接（纯计算不探测不唤醒；未生成过系统为 null） */
      previewUrl: string | null;
      /** 容器状态码（六档） */
      containerStatus: ProjectContainerStatus;
      /** 容器状态名 */
      containerStatusName: string;
      /** 工作区引用（沙箱域下钻锚点） */
      workspaceId: string;
      type: ProjectType;
      typeName: string;
      status: ProjectStatus;
      statusName: string;
      archived: boolean;
      /** 保持运行开关（#132）：true＝平台不自动休眠/封存（只挡自动回收，手动动作照常） */
      keepRunning: boolean;
      /** 保持运行备注（#132；未开启/未填为 null，至多 200 字） */
      keepRunningNote: string | null;
      /** 保持运行打开时间（#132；ISO LocalDateTime，未开启为 null） */
      keepRunningEnabledAt: string | null;
      /** 正在启动（#132）：打开时若项目已休眠/封存则后台异步唤醒，true＝唤醒进行中 */
      keepRunningStarting: boolean;
      createdAt: string;
      updatedAt: string;
      prdProducedAt: string | null;
      generatedAt: string | null;
      /** 未终结订单（1|2）——有值即冻结迭代；支付归档后转空 */
      activeOrder: OrderBrief | null;
      /** 最近一张任意状态订单（activeOrder 转空后承接完整取单面；从未下单两者皆空） */
      latestOrder: OrderBrief | null;
      /** 成本汇总指针——恒在：无用量＝空 cost＋unpriced:false 明确空态（provider 文档钉死） */
      costSummary: CostSummary;
      /**
       * 需用户补充（生产承接盖帽布尔，#97 接线）：Boolean 装箱三态——null＝provider 未发版
       * 窗口「未知」，不冒充 false；上游 aiplatform #390 发版后真值直读。
       */
      needsUserSupplement: boolean | null;
    }

    /** 生产承接状态（#92）：1=待安排生产 2=生产中（两态单向推进，无终态概念）。 */
    type ProductionStatus = 1 | 2;

    /** 生产承接留痕动作：1=创建 2=推进 3=信息更新。 */
    type ProductionTransitionAction = 1 | 2 | 3;

    /** 生产承接留痕行（新→旧；创建行 operatorId=system）。 */
    interface ProductionTransition {
      action: ProductionTransitionAction;
      actionName: string;
      fromStatus: ProductionStatus;
      fromStatusName: string;
      toStatus: ProductionStatus;
      toStatusName: string;
      basis: string;
      operatorId: string;
      operatorName: string | null;
      createdAt: string;
    }

    /** 生产承接全量面（GET/update/advance 同形；读面不含「需用户补充」布尔）。 */
    interface ProductionHandoff {
      id: string;
      projectId: string;
      orderId: string;
      /** 项目名（关联项目缺档为 null） */
      projectName: string | null;
      status: ProductionStatus;
      statusName: string;
      contact: string | null;
      nextStep: string | null;
      progressNote: string | null;
      estimatedStartAt: string | null;
      createdAt: string;
      transitions: ProductionTransition[];
    }

    /** POST production-handoff/update——五字段整组替换；空段显式 null 清空，依据必填。 */
    interface ProductionUpdateCommand {
      contact: string | null;
      nextStep: string | null;
      progressNote: string | null;
      estimatedStartAt: string | null;
      basis: string;
    }

    /** POST production-handoff/advance——待安排生产→生产中，依据必填。 */
    interface ProductionActionCommand {
      basis: string;
    }

    /** POST production-handoff/needs-user-supplement——置位/清零项目级盖帽；回执 data=null。 */
    interface ProductionSupplementCommand {
      required: boolean;
    }

    /** 对话史条目（GET /projects/{id}/conversation；id 升序=对话序全量同序）。 */
    interface ConversationEntry {
      /** Long → JSON string（对话序锚点，仅排序用不渲染） */
      id: string;
      kind: ConversationEntryKind;
      kindName: string;
      /** 锚定构建 run（用户发言/平台引导为 null） */
      runId: string | null;
      /** 话语正文——question/closing/quote 条目为 null（载荷入正文区渲染） */
      text: string | null;
      /** 问答卡载荷（kind=3 携带；缺失/形状不符走空态） */
      question?: QuestionCardPayload | null;
      /** 「第 N 问」序号（kind=3 携带，其余 kind 为 null） */
      questionOrdinal: number | null;
      /** 收尾卡载荷（kind=5 携带；ClosingCard 共组件渲染） */
      closing?: ClosingCardPayload | null;
      /** 圈注附件（kind=1 用户发言可携带；缺失/形状不符走空态） */
      attachments?: AnnotationAttachment[] | null;
      /** 报价卡载荷（kind=7 携带；视镜语义不含金额） */
      quote?: QuoteCardPayload | null;
      /** 失败面载荷（kind=8 携带；平台分析口径，前端不渲染） */
      failure?: Record<string, unknown> | null;
      /** 问答卡作答标记（kind=3 语义：false=挂起待答；其余 kind 恒 false 不渲染） */
      answered: boolean;
      at: string;
    }

    /** PRD 全文（GET /projects/{id}/prd；工作区 docs/PRD.md 直读，v1 无版本链只最新版）。 */
    interface PrdContent {
      projectId: string;
      content: string;
      /** 文件 mtime */
      updatedAt: string;
    }

    /** 版本列表行（GET /projects/{id}/versions；git log 新→旧，零版本=空列表非错误）。 */
    interface VersionSummary {
      commitHash: string;
      subject: string;
      /** 版本号 vN（旧回滚版本为 null） */
      versionNo: number | null;
      /** 锚定构建 run（回滚版本为 null） */
      runId: string | null;
      /** 回滚版本锚定源版本 hash（run 版本为 null） */
      rollbackFrom: string | null;
      committedAt: string;
      /** 当前版（序列首条＝最新交付） */
      current: boolean;
      /** 已确认（项目确认指针所指、已用于签约、换选随移） */
      confirmed: boolean;
    }

    /** 版本详情（GET /projects/{id}/versions/{ref}；closing 恒 null，收尾卡看对话史 kind=5）。 */
    interface VersionDetail {
      commitHash: string;
      subject: string;
      runId: string | null;
      rollbackFrom: string | null;
      committedAt: string;
      /** 收尾卡载荷位，恒为 null */
      closing: ClosingCardPayload | null;
    }

    /** 账户运营动作种类码：1=赠送 2=手动充值 3=余额调整 4=扣减源调整。 */
    type BillingActionType = 1 | 2 | 3 | 4;

    /** 扣减源：1=账户余额 2=项目余额。 */
    type BillingDeductionSource = 1 | 2;

    /** 账户运营五写口标识（权限码 Record 键约束）。 */
    type BillingAction = 'grant' | 'manualTopup' | 'adjust' | 'deductionSource' | 'param';

    /** 账户运营动作回执六件（赠送/手动充值/余额调整/扣减源调整同形；扣减源调整不动账后三件为 null）。 */
    interface BillingActionResponse {
      actionId: string;
      actionType: BillingActionType;
      actionTypeName: string;
      entryId: string | null;
      poolId: string | null;
      balanceAfter: string | null;
    }

    /** POST /projects/{projectId}/billing/deduction-source——扣减源调整（source=1 须带 accountId；不动账）。 */
    interface BillingReselectSourceCommand {
      source: BillingDeductionSource;
      accountId?: string | null;
    }

    /** POST /billing/params/{paramKey}——计费运营参数调整（回执 data null）。 */
    interface BillingAdjustParamCommand {
      value: number;
    }

    /** 文件树条目（GET /projects/{id}/files 的 files 元素）。只列文件——目录由前端按路径段合成；size Long（字节）→ JSON string。 */
    interface FileEntry {
      /** 工作区相对路径（服务端按路径稳定排序） */
      path: string;
      /** Long（字节）→ JSON string */
      size: string;
    }

    /** 文件树（GET /projects/{id}/files；交付口径 = dev 工作区剔 data/、.platform/、node_modules/ 与 .env——与源码包同口径）。 */
    interface ProjectFiles {
      projectId: string;
      files: FileEntry[];
    }

    /** 文本文件内容（GET /projects/{id}/files/content?path=；provider 只读策略全裁决——机密/超 1MiB/非文本拒读走 HTTP 非 2xx）。 */
    interface FileContent {
      /** 原样回显请求 path */
      path: string;
      /** 工作区文件原样文本 */
      content: string;
    }

    /** GET /projects 查询参数（七维检索，分页 1-based 直传；status 三档单选单值直传）。 */
    interface ProjectSearchParams {
      page: number;
      size: number;
      /** 状态三档单选（1=进行中 3=已归档；缺省＝全部，归档项目缺省含） */
      status?: ProjectStatus;
      /** 创建时间起（含），ISO-8601 本地串（如 2026-09-01T00:00:00） */
      createdFrom?: string;
      createdTo?: string;
      /** 归属账号 id 精确（查无/非数值＝空清单 200） */
      ownerAccountId?: string;
      /** 项目 id 精确（TSID 十进制；查无/非数值→空清单 200） */
      projectId?: string;
      /** 保持运行筛选（#132：true=开着 / false=关闭；缺省＝不传＝全部） */
      keepRunning?: boolean;
      /** 关键字：项目名或所属用户显示名包含匹配 */
      keyword?: string;
      /** 容器状态六档（1=未生成 2=启动中 3=已封存 4=休眠 5=运行中 6=异常；非法码 400 原文） */
      containerStatus?: ProjectContainerStatus;
    }

    type ProjectFilter = Omit<ProjectSearchParams, 'page' | 'size'>;

    /** PUT /projects/{id}/keep-running 请求体（#132，admin #159＝aiplatform #739–#743）。 */
    interface ProjectKeepRunningPayload {
      /** 必填：true=打开 / false=关闭（无缺省翻转语义） */
      enabled: boolean;
      /** 可选备注：至多 200 字，空白归一 null */
      note?: string | null;
    }

    /** 沙箱环境类型：1=开发 2=测试 3=生产（v1 仅 DEV；四写非 DEV 拒 WSP_007——TEST/PROD 纯运行不开放干预）。 */
    type WorkspaceEnvKind = 1 | 2 | 3;

    /** 沙箱置备状态：1=置备中 2=就绪 3=失败（置备中＝重活三写的 WSP_009 拒绝位）。 */
    type WorkspaceProvisioningStatus = 1 | 2 | 3;

    /** 期望态（DB 意图侧，ADR-0016）：1=运行 2=休眠 3=封存。 */
    type WorkspaceDesiredState = 1 | 2 | 3;

    /** 容器实态（扫描轮采样快照，BFF #126）：1=运行中 2=已停止 3=无容器 4=未知（采样到探查失败的诚实位）；未采样为 null。 */
    type WorkspaceContainerState = 1 | 2 | 3 | 4;

    /** 沙箱四写动作（wake/hibernate/rebuild/seal，均无 body）。 */
    type WorkspaceAction = 'wake' | 'hibernate' | 'rebuild' | 'seal';

    /** 中间件资源观测（详情 resources 元素）。kind 无 *Name 字段（契约如此）——专有名词端侧小映射（constants）。 */
    interface WorkspaceMiddlewareResource {
      /** 1=PostgreSQL 2=Redis（provider MiddlewareKind） */
      kind: 1 | 2;
      containerName: string;
      /** 连接串原文（容器内回环形态，排障用） */
      internalUrl: string;
    }

    /** 所属项目引用（软引用可空——工作区先于项目存在）。 */
    interface WorkspaceProjectRef {
      projectId: string;
      name: string;
      archived: boolean;
      /** 所属项目是否开启保持运行（#132） */
      keepRunning: boolean;
    }

    /** 沙箱列表行（GET /workspaces items 元素；新沙箱在前＝TSID 倒序，服务端定死）。 */
    interface WorkspaceSummary {
      /** TSID → string */
      workspaceId: string;
      containerName: string;
      kind: WorkspaceEnvKind;
      kindName: string;
      status: WorkspaceProvisioningStatus;
      statusName: string;
      desiredState: WorkspaceDesiredState;
      desiredStateName: string;
      /**
       * 容器实态**采样快照**（BFF #126：扫描轮采样落库约 5 分钟新鲜度，provider 侧零 docker 调用）：
       * 1=运行中 2=已停止 3=无容器 4=未知（采样到探查失败——诚实位，≠ 未采样）；未采样（新工作区
       * 首个采样窗内）为 null（与 containerStateName/volumeSizeBytes/sampledAt 同 null）。
       */
      containerState: WorkspaceContainerState | null;
      /** 容器实态名（未采样为 null） */
      containerStateName: string | null;
      lastTouchAt: string;
      /**
       * 卷用量采样（Long（字节）→ JSON string；封存行恒 null（卷已删，看 sealedAt/archiveSizeBytes）/
       * 未采样/采样失败为 null）。
       */
      volumeSizeBytes: string | null;
      /** 实态列采样时刻（新鲜度标注，宜展示「采样于 X 分钟前」；未采样为 null） */
      sampledAt: string | null;
      /**
       * 在册失联判定时刻（BFF #127 镜像 aiplatform #488/ADR-0045）：非 null＝「注册行在而项目行已删、
       * 物理资源仍在」的静止现场（销毁中途吞错）；首标即定、复扫不覆盖——「失联多久」以此为锚。
       * 失联行 project 恒 null（软引用目标已删）而实态/卷如实保留。处置出口＝一键回收（#105，
       * 工作区级 reclaim 人工裁决），前端不得渲染「自动清理」类动作。未失联为 null。
       */
      lostAt: string | null;
      /** 封存时刻（未封存为 null） */
      sealedAt: string | null;
      /** Long（字节）→ JSON string；未封存为 null */
      archiveSizeBytes: string | null;
      /** 所属项目引用（无所属项目为 null） */
      project: WorkspaceProjectRef | null;
    }

    /** 沙箱详情（GET /workspaces/{id}；清单行超集——另带网络名/置备失败原因/封存包寻址键/审计列/中间件资源）。 */
    interface WorkspaceDetail extends WorkspaceSummary {
      networkName: string;
      /** 置备失败原因（FAILED 态非 null，其余 null） */
      provisionError: string | null;
      /** 封存包寻址键（未封存为 null） */
      archivePath: string | null;
      createdAt: string;
      updatedAt: string;
      /** 所属项目预览链接（纯计算不探测不唤醒；无所属项目或项目未生成过系统为 null） */
      previewUrl: string | null;
      resources: WorkspaceMiddlewareResource[];
    }

    /** GET /workspaces 查询参数。分页 1-based 直传；desired/actual 单选单值、可组合、均可缺省（缺省=全量）。 */
    interface WorkspaceSearchParams {
      page: number;
      size: number;
      /** 期望态单选（1=运行 2=休眠 3=封存） */
      desired?: WorkspaceDesiredState;
      /** 容器实态单选（1=运行中 2=已停止 3=无容器 4=未知）——漂移清单=desired 1+actual 3 组合 */
      actual?: WorkspaceContainerState;
      /** 所属项目 id 精确筛选（#133 新契约） */
      projectId?: string;
    }

    type WorkspaceFilter = Omit<WorkspaceSearchParams, 'page' | 'size'>;

    /* ---- 一键回收域（#105——BFF #129 镜像 aiplatform #490/ADR-0045；项目/沙箱两端点同形回执）---- */

    /** 回收范围：PROJECT=项目连同工作区全删（在飞 run 级联停止→工作区销毁→项目真删，受理即删）；WORKSPACE=只删单台沙箱，项目仍在。 */
    type ReclaimScope = 'PROJECT' | 'WORKSPACE';

    /**
     * 回收逐面结果：CLEAN=已清；RESIDUE=残留（归扫描轮/手动清扫收编——如实红不报错重试）；
     * UNKNOWN=未知（销毁未全成/探查未成——不算清，residueFree=false）；UNTOUCHED=未触碰
     * （工作区级项目面恒此值——单台三清不动项目行，非清非残留）。
     */
    type ReclaimFaceStatus = 'CLEAN' | 'RESIDUE' | 'UNKNOWN' | 'UNTOUCHED';

    /**
     * 一键回收回执（POST /projects/{id}/reclaim 与 POST /workspaces/{id}/reclaim 同形）。
     * 红线：任一面 RESIDUE/UNKNOWN → residueFree=false——呈现「回收未全成、残留归收编通道」，
     * 不得当成功静默、不提供重试按钮。操作者两列缺透传头落空 null（照沙箱动作面口径）。
     */
    interface ReclaimResponse {
      scope: ReclaimScope;
      /** 项目级＝回收的项目；工作区级＝所属项目引用（无所属 null——在册失联裁决面与 fork） */
      projectId: string | null;
      /** 回收的工作区（三清对象） */
      workspaceId: string;
      /** 在飞 run 级联停止与否（无在飞 false） */
      runsStopped: boolean;
      /** 容器面 */
      container: ReclaimFaceStatus;
      /** 卷面 */
      volume: ReclaimFaceStatus;
      /** 注册表行面 */
      registryRow: ReclaimFaceStatus;
      /** 项目行面（项目级 CLEAN/RESIDUE/UNKNOWN；工作区级恒 UNTOUCHED） */
      projectRow: ReclaimFaceStatus;
      /** 零残留判据（scope 内受检面全 CLEAN；任一面 RESIDUE/UNKNOWN 即 false——UNKNOWN 不算清） */
      residueFree: boolean;
      operatorId: string | null;
      operatorName: string | null;
      /** 回收时刻 */
      reclaimedAt: string;
    }

    /* ---- 资源面域（#108——BFF #128 镜像 aiplatform #489/ADR-0045：资源大盘观测＋手动清扫动刀）---- */

    /**
     * 手动清扫资源类：CONTAINER=容器（ws-<id>） VOLUME=本地卷（vol-ws-<id>）——响应裸值无端侧映射外的
     * 中文名，kind/disposition/skipReason 三枚均为裸值（端侧 label 映射见 constants resourceSweep*）。
     */
    type ResourceSweepKind = 'CONTAINER' | 'VOLUME';

    /** 逐项处置：SWEPT=已收编 SKIPPED=跳过（原因见 skipReason） FAILED=删除未成（下轮扫描自愈）。 */
    type ResourceSweepDisposition = 'SWEPT' | 'SKIPPED' | 'FAILED';

    /**
     * 跳过原因（SWEPT/FAILED 恒 null——只有跳过才有原因）：REGISTERED=在册（含休眠保卷——ADR-0016
     * 用户数据不动） GRACE_WINDOW=宽限窗内（新建「资源已建、记录未落」窗口保护 10 分钟）
     * TIMESTAMP_UNREADABLE=时刻解析不出（无从判宽限）。
     */
    type ResourceSweepSkipReason = 'REGISTERED' | 'GRACE_WINDOW' | 'TIMESTAMP_UNREADABLE';

    /**
     * 资源大盘（GET /resources/overview——纯读库零 docker 调用秒级返回；数据全部来自扫描轮采样落库）。
     * 红线：**null＝缺测、0＝真零两态必须分开展示**——从未采样（首个扫描窗内）host/docker/orphans
     * 整面 null（呈现「采样中」而非零）；docker 不可达采样轮 docker 面各列 null（「缺测」≠「零」）。
     * 体量为 docker 显示同基近似值（十进制单位 3 位有效数字）——保留一位小数＋单位，不当精确字节求和；
     * 主机盘 usedBytes＝total−usable 派生（与 df Used 列含保留块口径略异）；host/docker/orphans 的
     * 字节与计数为 boxed Long → JSON **string**（缺测 null）；lostWorkspaceCount 为 primitive long
     * → JSON 数字。lostWorkspaceCount 在册失联（项目行已删而物理资源仍在）只标记待人工裁决——出口＝
     * 一键回收 reclaim（#105），**不得当无主自动清**：在册≠无主。lastSweep 从未手动清扫为 null。
     */
    interface ResourceOverview {
      /** 主机盘面（null＝从未采样） */
      host: ResourceHostFace | null;
      /** docker 四类用量面（null＝从未采样；列内 null＝该轮 docker 不可达缺测） */
      docker: ResourceDockerFace | null;
      /** 无主资源计数面（null＝从未采样；ADR-0045 准绳——docker 侧 ws-<id>/vol-ws-<id> 对注册表求差，docker system df「可回收」口径永不进本面） */
      orphans: ResourceOrphanFace | null;
      /** 在册失联工作区计数（primitive long → JSON 数字） */
      lostWorkspaceCount: number;
      /** 采样时刻（新鲜度标注；未采样 null） */
      sampledAt: string | null;
      /** 最近一次手动清扫（留痕行直读；从未手动清扫为 null） */
      lastSweep: ResourceLastSweep | null;
    }

    /** 主机盘面：平台进程所在文件系统（path＝与 df 对账的路径锚；三字节任一缺测 usedBytes 为 null）。 */
    interface ResourceHostFace {
      /** 测量锚路径 */
      path: string;
      /** 总字节（statfs；Long-string） */
      totalBytes: string | null;
      /** 可用字节（statfs；Long-string） */
      usableBytes: string | null;
      /** 已用字节（total−usable 派生；任一缺测为 null；Long-string） */
      usedBytes: string | null;
    }

    /** docker 四类用量面（计数/体量——体量十进制基与 docker 显示同基；列内 null＝该轮不可达缺测）。 */
    interface ResourceDockerFace {
      imageCount: string | null;
      /** 镜像体量字节（docker 显示同基近似值；Long-string） */
      imageSizeBytes: string | null;
      containerCount: string | null;
      containerSizeBytes: string | null;
      volumeCount: string | null;
      volumeSizeBytes: string | null;
      buildCacheCount: string | null;
      buildCacheSizeBytes: string | null;
    }

    /** 无主资源计数面（在册≠无主——在册失联另有 lostWorkspaceCount 承载，出口＝一键回收）。 */
    interface ResourceOrphanFace {
      /** 无主容器计数（Long-string） */
      containerCount: string | null;
      /** 无主卷计数（Long-string） */
      volumeCount: string | null;
    }

    /** 最近一次手动清扫（留痕行直读——大盘的「收编结果」面；operator 两列＝透传头落痕，缺头落空 null）。 */
    interface ResourceLastSweep {
      /** 清扫时刻 */
      sweptAt: string;
      operatorId: string | null;
      operatorName: string | null;
      /** 注册表可达否（false＝库不可达轮——一刀未动如实呈报） */
      registryReachable: boolean;
      /** 已收编容器数（primitive int → JSON 数字） */
      sweptContainers: number;
      /** 已收编卷数 */
      sweptVolumes: number;
      /** 跳过数（在册/宽限窗/时刻解析不出三类原因之和） */
      skippedCount: number;
      /** 删除未成数（下轮扫描自愈） */
      failedCount: number;
    }

    /**
     * 手动清扫回执（POST /resources/sweep——与扫描轮自动收编同一实现同一准绳：保留集＝注册表全量
     * ＋10 分钟宽限双闸、点名删非 prune；「可回收」口径永不作判定）。registryReachable=false＝库不可达
     * 一刀未动（如实呈报不重试）；graceLine＝宽限线（早于本线创建的无主资源才收）；operator 两列＝
     * X-User 透传头落痕回显（缺头落空 null）。错误：docker CLI 自身失败 500 WSP_002（未执行完的清扫
     * 不留痕不定格）原样透传走 onError。
     */
    interface ResourceSweepResponse {
      /** 清扫时刻 */
      sweptAt: string;
      operatorId: string | null;
      operatorName: string | null;
      /** 注册表可达否（false＝库不可达——一刀未动如实呈报，不重试） */
      registryReachable: boolean;
      /** 宽限线（早于本线创建的无主资源才收——新建窗口保护 10 分钟） */
      graceLine: string;
      /** 已收编容器数（primitive int → JSON 数字） */
      sweptContainers: number;
      /** 已收编卷数 */
      sweptVolumes: number;
      /** 跳过数（三类原因之和） */
      skippedCount: number;
      /** 删除未成数（下轮扫描自愈，不虚报全清） */
      failedCount: number;
      /** 逐项处置（主命名资源全量：容器＋卷——动了没动都可审计） */
      items: ResourceSweepItem[];
    }

    /** 逐项处置行：skipReason 仅 SKIPPED 非 null；resourceCreatedAt＝docker 回执启动/创建时刻（在册项未起 inspect 恒 null）。 */
    interface ResourceSweepItem {
      /** 资源类（CONTAINER=容器 VOLUME=本地卷） */
      kind: ResourceSweepKind;
      /** docker 资源名（ws-<id>/vol-ws-<id> 主命名资源） */
      identifier: string;
      /** 处置（SWEPT=已收编 SKIPPED=跳过 FAILED=删除未成） */
      disposition: ResourceSweepDisposition;
      /** 跳过原因（SWEPT/FAILED 为 null） */
      skipReason: ResourceSweepSkipReason | null;
      /** 资源创建时刻（可空——在册项未起 inspect 恒 null） */
      resourceCreatedAt: string | null;
    }

    /* ---- 成本域（#61）---- */

    /**
     * token 用量五档（成本域四端点共用载荷）。
     * BFF 经全局 ToStringSerializer 序列化为 JSON string，前端统一按 `number | string` 接收。
     */
    interface TokenUsage {
      input: number | string;
      output: number | string;
      cacheRead: number | string;
      cacheWrite: number | string;
      reasoning: number | string;
    }

    /** 分模型聚合项（provider + model 为单价表匹配键）。 */
    interface ModelUsage {
      provider: string;
      model: string;
      tokens: TokenUsage;
    }

    /** 分智能体聚合项（agentKind 裸维度串原值；辅助标记 agentKindName 为 null——前端落「—」桶）。 */
    interface AgentKindUsage {
      agentKind: string | null;
      agentKindName: string | null;
      tokens: TokenUsage;
    }

    /**
     * 按计费项聚合项（#130，BFF BillingItemUsage 镜像；总览与项目下钻共用）：billingItem code
     * 宽 number（语义归单价表域计费项，本域只直读 billingItemName）+ billingItemName/
     * meteringUnit 随行直读（token／张／次）；quantity＝该项窗口内用量（含缺价分量，int64
     * JSON number；各计费项单位不同，数量只同项内合计、跨项只合计金额）；cost＝该项已配价
     * 分量按币种分桶——缺价项为空对象（前端显「未配价」不显 0）。思考参考数不进本栏。
     */
    interface BillingItemUsage {
      billingItem: number;
      billingItemName: string;
      /** 计量单位（token／张／次） */
      meteringUnit: string;
      /** 该项窗口内用量（含缺价分量；int64 JSON number） */
      quantity: number;
      /** 该项已配价分量按币种分桶（ISO 4217 码 → 金额直读不折算；缺价项为空对象） */
      cost?: Record<string, number>;
    }

    /** 平台成本全局总览（GET /costs/overview）。 */
    interface CostOverview {
      from: string;
      to: string;
      total: TokenUsage;
      /** 按币种分桶（admin#75 已文档化——ISO 4217 码 → 金额直读不折算；空对象＝无用量或全未配价） */
      cost?: Record<string, number>;
      byModel: ModelUsage[];
      byAgentKind: AgentKindUsage[];
      /** 按计费项聚合（#130：每项量与已配价金额——缺价项 cost 空对象显「未配价」；无数据出空态） */
      byBillingItem?: BillingItemUsage[] | null;
      /**
       * 分模型金额按带拆（#109，BFF ModelBandCost 镜像）：band/bandName 随附，null＝不区分时段
       * 分量（无规则行通道与按张行恒落此桶）；cost 按币种分桶与全局 cost 同源互补不重叠（各带行
       * 分桶直加即回全局 cost）。**服务端不承诺顺序**（BFF 纯透传 provider 序）——前端排序；
       * wire 可出 null（provider 未送时），按空清单处理。
       */
      byModelCost?: ModelBandCost[] | null;
      /** 成本观测切片桶（1=获客成本 2=用户费用，按用量产生、无用量桶不出现；各桶直加即回 total/cost） */
      byBucket?: CostBucket[] | null;
    }

    /** 成本观测切片桶 code（1=获客成本 2=用户费用；bucketName 中文名随行直读，不做端侧映射）。 */
    type CostBucketCode = 1 | 2;

    /** 成本观测切片桶项（总览与项目成本行共用）。 */
    interface CostBucket {
      bucket: CostBucketCode;
      bucketName: string;
      tokens: TokenUsage;
      /** 该桶已配价分量按币种分桶；有用量但未配价时为空对象（前端显「未配价」不显 0） */
      cost?: Record<string, number>;
    }

    /** 分模型金额按带拆项（#109）：band Integer code（1=峰 2=谷）＋bandName「峰/谷」随行；两列同 null＝不区分时段。 */
    interface ModelBandCost {
      provider: string;
      model: string;
      /** 时段带（1=峰 2=谷）；null＝不区分时段分量（bandName 同 null） */
      band: TimeBand | null;
      bandName: string | null;
      /** 该 (provider, model, 带) 已配价分量按币种分桶（ISO 4217 码 → 金额直读不折算） */
      cost?: Record<string, number>;
    }

    /**
     * 全局 unpriced 计费项项（#130 八件口径）：billingItem（1–7 code 宽 number——语义归单价表域
     * 计费项，本域只直读 billingItemName）+ billingItemName 随行；meteringUnit 计量单位
     * （token／张／次）；quantity 只计无价分量（int64 JSON number；单位随 meteringUnit、跨单位
     * 不合计）；band/bandName 随行（null＝不区分时段）。
     */
    interface UnpricedTierUsage {
      provider: string;
      model: string;
      billingItem: number;
      billingItemName: string;
      /** 计量单位（token／张／次） */
      meteringUnit: string;
      /** 时段带（#109：1=峰 2=谷）；null＝不区分时段（通道无生效规则行/按张·按次计费项不受带影响——bandName 同 null） */
      band: TimeBand | null;
      bandName: string | null;
      /** 该计费项窗口内无价用量（只计无价分量；int64 JSON number） */
      quantity: number;
    }

    /** unpriced 全局警示（GET /costs/unpriced；空窗/无未配价用量 = 空 items 非错误）。 */
    interface UnpricedUsage {
      from: string;
      to: string;
      items: UnpricedTierUsage[];
    }

    /** 项目成本清单行（GET /costs/projects items；排序服务端定死成本降序、全未配价排后；#144 补 projectName）。 */
    interface ProjectCost {
      /** 计量 subject 原值（TSID 十进制串；已删项目照列——projectName 缺档即 null，不解释存在性） */
      projectId: string;
      /** 项目名（按 subject 回查项目档案；项目缺档或非数值 subject 为 null，不报错——#144） */
      projectName: string | null;
      total: TokenUsage;
      /** 按币种分桶（admin#75 已文档化——ISO 4217 码 → 金额直读不折算；空对象＝无用量或全未配价） */
      cost?: Record<string, number>;
      /** 全未配价标注（有用量但无任何已配价分量——true 时成本不完整） */
      allUnpriced: boolean;
      /** 行内成本观测切片桶（1=获客成本 2=用户费用，按用量产生、无用量桶不出现） */
      byBucket?: CostBucket[] | null;
    }

    /**
     * 单项目下钻 unpriced 计费项项（#130 八件口径，与全局 unpriced 同形）：含无价数量 quantity
     * 与计量单位 meteringUnit（与 cost 互补不重叠——无价分量不进 cost 桶）。
     */
    interface UnpricedTierMark {
      provider: string;
      model: string;
      billingItem: number;
      billingItemName: string;
      /** 计量单位（token／张／次） */
      meteringUnit: string;
      /** 时段带（#109：1=峰 2=谷）；null＝不区分时段（bandName 同 null） */
      band: TimeBand | null;
      bandName: string | null;
      /** 该计费项窗口内无价用量（只计无价分量；int64 JSON number） */
      quantity: number;
    }

    /** 单项目成本下钻（GET /costs/projects/{projectId}；无用量/查无此号 = 全零 total + 空结构，非 404）。 */
    interface ProjectCostDetail {
      projectId: string;
      from: string;
      to: string;
      total: TokenUsage;
      /** 按币种分桶（admin#75 已文档化——ISO 4217 码 → 金额直读不折算；空对象＝无用量或全未配价） */
      cost?: Record<string, number>;
      unpriced: UnpricedTierMark[];
      byModel: ModelUsage[];
      byAgentKind: AgentKindUsage[];
      /** 按计费项聚合（#130：口径同全局总览；缺价项 cost 空对象显「未配价」；无数据出空态） */
      byBillingItem?: BillingItemUsage[] | null;
    }

    /** 成本域时间窗（from/to 必填——BFF 不设默认窗口，缺参 400；半开 [from,to)）。 */
    interface CostWindowParams {
      /** ISO-8601 Instant UTC 带 Z（如 2026-09-01T00:00:00Z） */
      from: string;
      to: string;
    }

    /** GET /costs/projects 查询参数（时间窗 + 分页 1-based 直传；keyword 项目名包含匹配——#144）。 */
    interface CostProjectSearchParams extends CostWindowParams {
      page: number;
      size: number;
      /** 关键字：项目名包含匹配（可缺省，缺省＝不限——#144） */
      keyword?: string;
    }

    /* ---- 单价表域（#62；#129 计费项改造）---- */

    /**
     * 计费项（单价表，Integer code 直通）：1=输入（缓存未命中） 2=输出 3=输入（缓存命中）
     * 4=缓存写（存量） 5=思考（只记参考数，不可配价） 6=按张（存量） 7=网页搜索；
     * billingItemName 中文名与 meteringUnit 计量单位（token／张／次）随行直读。
     */
    type PriceBillingItem = 1 | 2 | 3 | 4 | 5 | 6 | 7;

    /**
     * 单价行（清单行 = 改价回执 closed/opened 行 = 停用回执，同 schema `AiplatformUnitPriceEntryResponse`）。
     * 清单含历史行全量（价史全貌），排序服务端定死＝生效起点倒序（新段在前，同起点 id 倒序稳定）；
     * `effectiveTo` null 即当前行（改价/停用目标位，其余为已关历史行）。operator 两列为该行**最近
     * 管理动作**留痕（开行或停用；种子行 null）。
     * #129 计费项：billingItem（1–7 code）+ billingItemName/meteringUnit 随行直读；unitSize int64
     * JSON number＝每 N 个计量单位的 N（存量行＝1）；unitPrice 语义＝每 unitSize 个计量单位的价格。
     * band/bandName 两列（#107）：band Integer code（1=峰 2=谷）＋bandName「峰/谷」随行直读；
     * **null＝不区分时段**（两列同 null 落空——存量行/按张/按次行常态）。带是匹配键成分、不可漂移——
     * 改价新行由 provider 沿用被关行 band（改价命令体不含 band；峰/谷价目行可同起点共存，
     * METER_008 只拒同键同带同起点）。
     */
    interface UnitPriceEntry {
      /** TSID → string */
      id: string;
      provider: string;
      model: string;
      /** 计费项 code（1=输入（缓存未命中） 2=输出 3=输入（缓存命中） 4=缓存写 5=思考 6=按张 7=网页搜索） */
      billingItem: PriceBillingItem;
      /** 计费项名（直读展示） */
      billingItemName: string;
      /** 计量单位（token／张／次） */
      meteringUnit: string;
      /** 时段带（1=峰 2=谷）；null＝不区分时段（bandName 同 null 落空） */
      band: TimeBand | null;
      /** 「峰/谷」随行直读；null＝不区分时段 */
      bandName: string | null;
      /** BigDecimal 明文小数 → JSON string（请求侧 number——REQ-20 #75）；每 unitSize 个计量单位的价格 */
      unitPrice: string;
      /** 每 N 个计量单位的 N（int64 JSON number；存量行＝1） */
      unitSize: number;
      /** ISO 4217 */
      currency: string;
      /** ISO-8601 Instant UTC 带 Z */
      effectiveFrom: string;
      /** null = 当前行 */
      effectiveTo: string | null;
      operatorId: string | null;
      operatorName: string | null;
    }

    /** GET /price-entries 查询参数。provider/model 为匹配键成分＝精确等值过滤、均可缺省（缺省=全量行）。 */
    interface PriceEntrySearchParams {
      page: number;
      size: number;
      provider?: string;
      model?: string;
    }

    type PriceEntryFilter = Omit<PriceEntrySearchParams, 'page' | 'size'>;

    /**
     * POST /price-entries/{id}/reprice body——unitPrice JSON **number**（BigDecimal 语义，区别于响应
     * string）；unitSize 可空 JSON number（null／缺省＝沿用被关行；正整数，非正归 provider 400
     * METER_019）；currency ISO 4217（非 ISO 400 METER_010）；effectiveFrom ISO-8601 Instant UTC 带 Z
     * （未来时点=预发布，重叠校验 provider 裁决 409 METER_008；参考数计费项 400 METER_020；
     * 按次/按张项带时段带 400 METER_022）。
     */
    interface RepriceCommand {
      unitPrice: number;
      unitSize: number | null;
      currency: string;
      effectiveFrom: string;
    }

    /** 原子改价回执（同事务两步=库内事实）：closed 保留原开行操作者、effectiveTo=新起点；opened 敞口生效。 */
    interface RepriceReceipt {
      closed: UnitPriceEntry;
      opened: UnitPriceEntry;
    }

    /* ---- 素材域（#63）---- */

    /** 素材状态（两态）：1=启用 2=停用——停用可逆（enable 恢复命中），两写重复均幂等。 */
    type MaterialStatus = 1 | 2;

    /** 素材治理三写动作（disable/enable 可逆开关 + delete 不可逆移除；权限码 Record 的键约束）。 */
    type MaterialAction = 'disable' | 'enable' | 'delete';

    /**
     * 素材列表行（GET /materials items 元素 = 三写回执，同 schema `AiplatformMaterialSummaryResponse`）。
     * 排序服务端定死沉淀时间倒序（新沉淀在前）；operator 两列＝最近管理动作留痕（未治理过为 null）。
     */
    interface MaterialSummary {
      /** TSID → string */
      id: string;
      /** 素材类别裸值（v1 恒 "PRD"——无 *Name 字段，专有名词直显） */
      kind: string;
      projectId: string;
      projectName: string;
      title: string;
      status: MaterialStatus;
      statusName: string;
      /** 首沉淀时间（重沉淀与治理动作不改） */
      sunkAt: string;
      operatorId: string | null;
      operatorName: string | null;
    }

    /** 素材详情（GET /materials/{id}；清单行超集——content＝块按 seq 空行拼接的素材全文）。 */
    interface MaterialDetail extends MaterialSummary {
      content: string;
    }

    /** GET /materials 查询参数。分页 1-based 直传；status 单选单值（缺省＝全部）；keyword 标题包含匹配（#143）。 */
    interface MaterialSearchParams {
      page: number;
      size: number;
      /** 状态单选（1=启用 2=停用；缺省＝全部） */
      status?: MaterialStatus;
      /** 沉淀时间区间（首沉淀，闭区间含两端）——ISO-8601 Instant UTC 带 Z */
      sunkFrom?: string;
      sunkTo?: string;
      /** 来源项目 id 精确（登记面字符串，查无＝空清单 200） */
      projectId?: string;
      /** 关键字：标题包含匹配（可缺省，缺省＝不限——#143） */
      keyword?: string;
    }

    type MaterialFilter = Omit<MaterialSearchParams, 'page' | 'size'>;

    /* ---- 沉淀草稿域（#102 数据标注初建；#119 增量——15/22 字段含来源回溯四件、删 inflightSlot/KNW_012、slot 三把）---- */

    /** 沉淀物类别（三值封闭）：CASE=需求案例 MODULE=功能模块 RULE=业务规则——无 *Name，label 端侧映射。 */
    type SedimentKind = 'CASE' | 'MODULE' | 'RULE';

    /** 来源槽位稳定键（三把）：main=主智能体 executor=run 执行体 refinement=事后提炼（独立于指派域 SkillSlot）。 */
    type SedimentSlot = 'main' | 'executor' | 'refinement';

    /** 草稿状态（三态）：1=在途 2=已激活 3=已拒绝——终态不逆；队列缺省含终态行（留档可查）。 */
    type SedimentDraftStatus = 1 | 2 | 3;

    /** 标注三写动作（激活/拒绝/改标签；权限码 Record 的键约束——改标签不翻终态）。 */
    type SedimentDraftAction = 'activate' | 'reject' | 'relabel';

    /** 扫描判定（两值封闭，同技能草稿线语义）：SAFE/CAUTION——DANGEROUS 写入口拒收不可达。 */
    type SedimentScanVerdict = 'SAFE' | 'CAUTION';

    /**
     * 标注队列行（GET /sediment-drafts items 元素，15 件）。队列分页 1-based、**缺省含终态行**
     * （终态留档可查——待办视角须显式 status=1）；创建时间倒序 provider 定死。id 为 TSID 十进制串
     * 透传；血统三件（projectId/runId/slot）与来源回溯四件（sourceProjectName/sourceVersionNo/
     * sourceCommitHash/sourceSentence——存量行 null 如实）为审核溯源锚。
     */
    interface SedimentDraftSummary {
      /** 草稿柄（详情/三键寻址，TSID 十进制串勿做数值假设；未寻址 404 KNW_008） */
      id: string;
      /** 沉淀物类别（CASE/MODULE/RULE） */
      kind: SedimentKind;
      title: string;
      /** 一句话摘要 */
      summary: string;
      /** 来源槽位稳定键（三把：main/executor/refinement；响应无 slotName，端侧映射） */
      slot: SedimentSlot;
      /** 来源项目 id（血统三件之一） */
      projectId: string;
      /** 项目名（按 projectId 回查项目档案现名；项目缺档为 null，不报错；与来源快照 sourceProjectName 并存——#143） */
      projectName: string | null;
      /** 来源 run 标识（血统三件之一） */
      runId: string;
      /** 来源项目名快照（项目改名/删除后仍可读；存量行 null） */
      sourceProjectName: string | null;
      /** 来源用户面版本号（存量行 null——装箱如实透传，不臆造 0） */
      sourceVersionNo: number | null;
      /** 来源提交哈希（存量行 null） */
      sourceCommitHash: string | null;
      /** 来源用户原句（从该版本修改意见中提炼；存量行 null） */
      sourceSentence: string | null;
      /** 写入前静态扫描判定（SAFE/CAUTION） */
      scanVerdict: SedimentScanVerdict;
      /** 状态 code（1=在途 2=已激活 3=已拒绝；三键仅在途可按——终态重按 409 KNW_009） */
      status: SedimentDraftStatus;
      statusName: string;
      /** 创建时刻（事后提炼留档时刻；队列按此刻倒序） */
      createdAt: string;
    }

    /**
     * 标注详情（GET /sediment-drafts/{id}；队列行同形超集＝人审判读承载面，任意状态可查——
     * 终态留档）。content 正文全文 markdown——激活**原样升格不改稿**（审核面所见即入库内容）；
     * 语义红线：「已激活」≠「已入库」，升格落地前素材检索不命中，文案不得暗示可检索。
     * payload untyped 一期恒空面（kind 开放生长面）；scanFindings untyped 七键投影（缺键跳过）。
     * 终态留痕四件在途恒 null、三键审结后回填。
     */
    interface SedimentDraftDetail extends SedimentDraftSummary {
      /** 正文全文 markdown（PRD 面同款 pre 直读；激活升格时原样入库） */
      content: string;
      /** 扩展载荷（一期恒空面——untyped 透传不做形状断言） */
      payload: Record<string, unknown> | null;
      /** 扫描 findings 留档（untyped；空列表＝无发现） */
      scanFindings: Record<string, unknown>[];
      /** 终态审核操作者 id（在途为 null） */
      operatorId: string | null;
      /** 终态审核操作者名（在途为 null） */
      operatorName: string | null;
      /** 终态时刻（激活/拒绝落定时刻；在途为 null） */
      reviewedAt: string | null;
      /** 拒绝理由（已拒绝态携带；其余 null） */
      rejectReason: string | null;
    }

    /**
     * GET /sediment-drafts 查询参数。分页 1-based 直传（缺省 1/20、上界 100）；projectId 精确
     * **宽松口径**（畸形值＝不过滤返回全量，与 kind/status 非法即 400 有意不同）；kind/status
     * 单选（kind 非法 400 KNW_011 带合法取值表）。
     */
    interface SedimentDraftSearchParams {
      page: number;
      size: number;
      projectId?: string;
      kind?: SedimentKind;
      status?: SedimentDraftStatus;
      /** 关键字：标题包含匹配（可缺省，缺省＝不限——#143） */
      keyword?: string;
    }

    type SedimentDraftFilter = Omit<SedimentDraftSearchParams, 'page' | 'size'>;

    /** POST /sediment-drafts/{id}/reject body——空白 400 KNW_010 兜底（前端必填先行拦截）。 */
    interface RejectSedimentDraftCommand {
      reason: string;
    }

    /** POST /sediment-drafts/{id}/relabel body——在途内调整类别，同类别幂等 no-op（不占名额）。 */
    interface RelabelSedimentDraftCommand {
      kind: SedimentKind;
    }

    /* ---- 技能域（#67 技能管理——技能线 8 端点；#71 观测扩展）---- */

    /** 技能来源（三态）：1=内置 2=安装 3=自产（sourceName 中文名随行直读；自产行 sourcePackage/version＝虚拟值 self）。 */
    type SkillSource = 1 | 2 | 3;

    /** 技能状态（两态）：1=启用 2=停用——与素材域同构；内置恒 1（启停对内置行的裁决归 provider 透传）。 */
    type SkillStatus = 1 | 2;

    /** 技能管理五写动作（install 单独门控触发按钮；disable⇄enable 互斥；uninstall/update 仅安装行）。 */
    type SkillAction = 'install' | 'disable' | 'enable' | 'uninstall' | 'update';

    /**
     * 技能列表行（GET /skills 全量元素 = install 回执条目 = update 回执终态行集，同 schema
     * `AiplatformSkillSummaryResponse`）。清单无分页（有界目录）、服务端排序内置在前。
     */
    interface SkillSummary {
      /**
       * 技能柄（opaque 串两形制，详情寻址键）：内置＝`builtin:<技能名>` / 安装＝TSID 十进制串
       * ——一律 string 透传，禁止数值化。
       */
      id: string;
      name: string;
      description: string;
      source: SkillSource;
      sourceName: string;
      /** 来源包标识（安装仓库规范化地址）；内置 null、自产＝固定虚拟值 `self`（清单扫视面 `-` 占位、详情如实直读） */
      sourcePackage: string | null;
      /** 版本标识（装时/上次更新 commit）；内置 null、自产＝固定虚拟值 `self` */
      version: string | null;
      status: SkillStatus;
      statusName: string;
      operatorId: string | null;
      operatorName: string | null;
      /**
       * 远端有新版标记（来源包级）：true=远端 HEAD≠装时版本；null=未检查过（内置恒 null 不适用）
       * ——展示性标记，**不门控更新动作**（provider 不保证检查过，更新永远显式点）。
       */
      updateAvailable: boolean | null;
      /**
       * 加载次数（使用计数观测面，#71）：**JSON string 形态**（Long 全局序列化同 id 口径——
       * "5"/"0"/null 三态）；口径＝load 实际发生（指派/启停/清单重建不计数）；"0"＝从未被
       * 加载过、null＝内置不适用。呈现三态：千分位 / 「从未加载」 / 「内置不适用」。
       */
      loadCount: string | null;
      /** 最近加载时刻（使用计数观测面，#71）；null＝从未被加载过（内置恒 null）。 */
      lastLoadedAt: string | null;
    }

    /** 技能详情（GET /skills/{id}；清单行超集——frontmatter 解析态 + 正文全文 + scripts/ 资源面）。 */
    interface SkillDetail extends SkillSummary {
      /** SKILL.md frontmatter 全量（自由 map——审核面所见即运行时注入面，键值原样直出） */
      frontmatter: Record<string, unknown>;
      /** SKILL.md 正文（frontmatter 剥离后全文） */
      content: string;
      /**
       * scripts/ 资源面（#71 观测扩展）：相对路径→内容全文；**仅 Detail**、无 scripts/内置行
       * 恒空对象 `{}`（非 null——空对象不渲染节）。
       */
      resources: Record<string, string>;
    }

    /** POST /skills/install body——安装命令无 tag/ref 字段，版本恒＝装时 HEAD commit。 */
    interface InstallSkillCommand {
      /** 技能仓库 git 地址（https/ssh/本地路径——clone 走宿主 git 凭据） */
      repoUrl: string;
      /** 排除目录段名单（可缺省）：仓库相对路径任一段命中即不入库（段名精确匹配） */
      excludeDirs?: string[];
    }

    /** POST /skills/update body——sourcePackage 取技能清单行原值回传。 */
    interface UpdateSkillCommand {
      sourcePackage: string;
    }

    /**
     * 显式更新回执（POST /skills/update）：from==to＝远端未前进（幂等，未落痕未写行）；
     * removedSkillNames＝本次移除的技能名（有指派在身的移除会令整体 409 SKL_013，不至此）；
     * skills＝更新后该来源包全部条目（同名行原地翻新保留 id/状态/指派）。
     */
    interface SkillUpdateReceipt {
      sourcePackage: string;
      fromVersion: string;
      toVersion: string;
      removedSkillNames: string[];
      operatorId: string;
      operatorName: string;
      skills: SkillSummary[];
    }

    /** 更新留痕行（GET /skills/update-traces?sourcePackage=；倒序 append-only、卸载不删痕）。 */
    interface SkillUpdateTrace {
      sourcePackage: string;
      fromVersion: string;
      toVersion: string;
      operatorId: string;
      operatorName: string;
      operatedAt: string;
    }

    /* ---- 指派域（#68 指派配置——技能线 assignments 2 端点，每槽位一个 GET/PUT；#112 subagent 槽已拆）。 ---- */

    /** 职能槽位（两槽，路径段寻址）：main=主智能体 / executor=run 执行体——响应无 slotName，label 端侧映射。 */
    type SkillSlot = 'main' | 'executor';

    /**
     * 槽位指派读面（GET/PUT /skills/assignments/{slot} 回执同形）：slot 回显 + 已指派技能清单行
     * （与技能清单行共形、含停用行——「指派了但已停用」实态如实呈现；停用行不参与装配合成，
     * 停用不解除指派）。装配生效语义＝动态查库：变更后智能体下一轮自然生效。
     */
    interface SlotAssignment {
      slot: SkillSlot;
      skills: SkillSummary[];
    }

    /**
     * PUT /skills/assignments/{slot} body——skillIds 即该槽位终态（整包替换：未列入＝解绑、
     * 空清单＝清空）；只收安装库行 TSID 柄，内置 `builtin:` 柄 400 SKL_011（装配按配置挂载）。
     */
    interface SkillAssignCommand {
      skillIds: string[];
    }

    /* ---- 智能体配置域（#69 初建；#118 重设改版；#127 追平——两座＋23 件读面＋8 件全量写＋20 件留痕＋边缘四把＋工具双槽位）---- */

    /** 配置座稳定键（两座，路径段寻址）：main=主智能体 / executor=run 执行体——未知键 404 PRJ_033（4033）。 */
    type AgentKey = 'main' | 'executor';

    /**
     * 工具面类别（string 裸值三态，**无 *Name 字段**——端侧小映射）：SKELETON=骨架
     * （编排链路＋项目事实只读件，结构性锁死）/ ENHANCEMENT=增强（联网搜索·网页抓取，
     * 窄幅可开关）/ HARNESS_BUILTIN=harness 内建编码工具（呈现口径，不可开关）。
     */
    type AgentToolKind = 'SKELETON' | 'ENHANCEMENT' | 'HARNESS_BUILTIN';

    /**
     * 智能体配置读面 23 件（GET/PUT /agent-configs/{agentKey} 回执同形）：
     * 生效值两件（systemPrompt/modelConfigKey）＋覆盖标记两件＋枚举默认预览两件＋
     * 增强工具开关两件（webSearchEnabled/fetchUrlEnabled，存储态）＋内容安全审核开关一件
     * （safetyCheckEnabled，缺省 true 开）＋生成上限三件生效值（roundsLimit／durationLimitMinutes／
     * promptTokensLimit）＋三覆盖标记＋三代码缺省预览（0／180／500000000）＋写者两肢＋updatedAt。
     * 无覆盖行：覆盖标记 false、生效值即 default* 原文、写者两肢与 updatedAt 为 null。
     */
    interface AgentConfig {
      agentKey: AgentKey;
      /** 展示名（主智能体/run 执行体——契约直读） */
      agentName: string;
      /** 生效 systemPrompt（库覆盖值或枚举默认——装配实取值，对照 systemPromptOverridden 知来源） */
      systemPrompt: string;
      /** 生效模型配置键（ADR-0031 语义键，如 flash/pro——对照 modelConfigKeyOverridden 知来源） */
      modelConfigKey: string;
      systemPromptOverridden: boolean;
      modelConfigKeyOverridden: boolean;
      /** 枚举默认 systemPrompt（预览：清空覆盖即落此值） */
      defaultSystemPrompt: string;
      /** 枚举默认模型配置（清空覆盖即落此值） */
      defaultModelConfigKey: string;
      /** 联网搜索开关生效态（关即退出槽位装配面；无覆盖行语境＝true 开） */
      webSearchEnabled: boolean;
      /** 网页抓取开关生效态（无覆盖行语境＝true 开） */
      fetchUrlEnabled: boolean;
      /** 内容安全审核开关生效态（#714 缺省 true 开；消费面＝需求梳理对话与生成后对话区） */
      safetyCheckEnabled: boolean;
      /** 生效轮数上限（0／非正＝不限；代码缺省 0） */
      roundsLimit: number;
      /** 生效时长上限·分钟（非正＝不限；代码缺省 180） */
      durationLimitMinutes: number;
      /** 生效单场 prompt token 上限（非正＝不限；代码缺省 500000000） */
      promptTokensLimit: number;
      roundsLimitOverridden: boolean;
      durationLimitMinutesOverridden: boolean;
      promptTokensLimitOverridden: boolean;
      /** 代码缺省轮数上限（0＝不限） */
      defaultRoundsLimit: number;
      defaultDurationLimitMinutes: number;
      defaultPromptTokensLimit: number;
      operatorId: string | null;
      operatorName: string | null;
      updatedAt: string | null;
    }

    /**
     * PUT /agent-configs/{agentKey} body——8 件全量终态：
     * systemPrompt/modelConfigKey null/缺省/纯空白＝清空覆盖回落枚举默认；
     * webSearchEnabled/fetchUrlEnabled/safetyCheckEnabled 缺省＝true（开）——表单初始化拉齐 23 件
     * 全量提交，防缺省字段被误刷回/误翻安全开关；三上限 null/缺省＝清空覆盖回落代码缺省、
     * 非正＝显式不限、须整数（小数 400 PRJ_093 平台拒并透传）。值面无动＝幂等回执（不落痕不写行）。
     */
    interface AgentConfigUpdateCommand {
      systemPrompt: string | null;
      modelConfigKey: string | null;
      webSearchEnabled: boolean;
      fetchUrlEnabled: boolean;
      safetyCheckEnabled: boolean | null;
      roundsLimit: number | null;
      durationLimitMinutes: number | null;
      promptTokensLimit: number | null;
    }

    /**
     * 配置变更留痕行 20 件（GET /agent-configs/{agentKey}/traces；服务端定死 operatedAt 倒序＝最近先）：
     * id + old/new 八件对全量快照（prompt/modelConfigKey 与三上限 null＝缺省回落态、三开关恒在场）＋
     * 操作者两肢＋operatedAt。**无专用回滚端点**——回滚＝old 八件快照 PUT 写回（＝一次新变更、留新痕）。
     */
    interface AgentConfigTrace {
      /** TSID 十进制串 */
      id: string;
      oldSystemPrompt: string | null;
      oldModelConfigKey: string | null;
      oldWebSearchEnabled: boolean;
      oldFetchUrlEnabled: boolean;
      oldSafetyCheckEnabled: boolean;
      oldRoundsLimit: number | null;
      oldDurationLimitMinutes: number | null;
      oldPromptTokensLimit: number | null;
      newSystemPrompt: string | null;
      newModelConfigKey: string | null;
      newWebSearchEnabled: boolean;
      newFetchUrlEnabled: boolean;
      newSafetyCheckEnabled: boolean;
      newRoundsLimit: number | null;
      newDurationLimitMinutes: number | null;
      newPromptTokensLimit: number | null;
      operatorId: string;
      operatorName: string;
      operatedAt: string;
    }

    /** 边缘调用点稳定键四把：naming=项目取名 / compaction=上下文压缩 / classification=入口分类 / refinement=候选经验提炼（未知键 404 PRJ_064＝4064）。 */
    type EdgeKey = 'naming' | 'compaction' | 'classification' | 'refinement';

    /** 边缘调用点配置读面（GET/PUT /agent-configs/edge/{edgeKey} 回执同形），值面仅 modelConfigKey。 */
    interface EdgeModelConfig {
      agentKey: EdgeKey;
      agentName: string;
      modelConfigKey: string;
      modelConfigKeyOverridden: boolean;
      defaultModelConfigKey: string;
      operatorId: string | null;
      operatorName: string | null;
      updatedAt: string | null;
    }

    /** 边缘调用点窄写命令：null/空白＝清空覆盖回落代码缺省 flash。 */
    interface EdgeModelUpdateCommand {
      modelConfigKey: string | null;
    }

    /** 工具面行（GET /agent-tools tools 元素 = PUT /agent-tools/{slot}/{toolName} 回执，同 schema）：骨架/harness 内建恒 true 锁死、增强按运营配置生效态。 */
    interface AgentTool {
      /** 工具注册名（模型可见名＝开关按名寻址键；清单读面即全集；两槽同名工具各自独立） */
      name: string;
      kind: AgentToolKind;
      /** 挂载态（false＝在册但退出装配面——模型不可见） */
      enabled: boolean;
      description: string;
    }

    /**
     * 工具面槽位块（GET /agent-tools 元素，main＋executor 两行）：slot 与技能槽位同键、
     * slotName 中文名随行直读；呈现序＝平台资产在前、harness 内建在后。增强件挂载态按本槽位
     * 配置 flag 派生（两槽同名工具各自独立、缺省开）。
     */
    interface AgentToolSlot {
      slot: SkillSlot;
      slotName: string;
      tools: AgentTool[];
    }

    /** PUT /agent-tools/{slot}/{toolName} body——enabled 必填无缺省（缺省 null 400 PRJ_037）。 */
    interface AgentToolToggleCommand {
      enabled: boolean;
    }

    /* ---- 合同域（#87 A 批 T1——contracts 9 端点：读 2＋创建重建 1＋六写口；六态人工承接）---- */

    /**
     * 合同状态（六态人工推进）：1=准备中 2=待核对与签署 3=签署进行中 4=签署完成
     * 5=签署失败或过期 6=已撤回或作废。线性单向 1→2→3→4（末边须双方均签）；
     * 5 自 2/3 旁落、6 自 1/2/3 旁支（撤回/作废守卫同、留痕 action 分立）；4/5/6 终态不删。
     */
    type ContractStatus = 1 | 2 | 3 | 4 | 5 | 6;

    /** 合同七写动作（门控矩阵与权限码 Record 的键约束；create 重建走订单详情独立页入口不在此列）。 */
    type ContractAction = 'advance' | 'fail' | 'withdraw' | 'void' | 'sign' | 'record';

    /** 留痕动作 code（transitions.action）：1=推进 2=撤回 3=作废 4=签署标记 5=草稿重录 6=失败或过期。 */
    type ContractTransitionAction = 1 | 2 | 3 | 4 | 5 | 6;

    /**
     * 合同清单行（GET /contracts items 元素，与工作台合同条目同形）——**不带** needsUpdate/签署位
     * （wire 如此，两字段仅详情可观测）；行带所属项目两件（经所属订单换算，软引用缺档 null）。
     * 新在前（TSID 倒序服务端定死）；version 草稿同号重录 +1、重建从 1 起。
     */
    interface ContractSummary {
      /** 合同标识（TSID 十进制串） */
      id: string;
      /** 合同号（SG- 风格全局唯一，创建即定格） */
      contractNo: string;
      /** 所属订单标识（TSID 十进制串；即订单号，不另设字段） */
      orderId: string;
      /** 所属项目标识（经所属订单换算，TSID 十进制字符串；缺档 null） */
      projectId: string | null;
      /** 项目名（软引用缺档为 null） */
      projectName: string | null;
      status: ContractStatus;
      statusName: string;
      version: number;
      /** Long（分）→ JSON string */
      amount: string;
      /** v1 恒 CNY */
      currency: string;
      createdAt: string;
    }

    /**
     * 合同全字段（详情 contract 段＝七写回执共用同构）——清单行超集：needsUpdate 派生标志、
     * 四个后台录入预览字段（未录入 null）、范围快照冻结三段（创建/重录时取订单范围文本定格，
     * 此后不漂移）、版本引用三件（confirmedVersionNo＋遗留双版本 prdVersionNo/demoVersionNo）、
     * 双方签署位＋落签时点。签署标记不自动迁移状态（advance 显式推进）。
     */
    interface Contract extends ContractSummary {
      /** 「需更新」派生标志：草稿态（1/2）且冻结集与订单现值不一致；非草稿态恒 false */
      needsUpdate: boolean;
      /** 甲方主体（客户方；后台录入，未录入 null） */
      partyA: string | null;
      /** 乙方主体（服务方；后台录入，未录入 null） */
      partyB: string | null;
      /** 项目范围（后台录入，未录入 null） */
      projectScope: string | null;
      /** 付款计划文本面（后台录入，未录入 null；节点对象归付款计划域） */
      paymentPlan: string | null;
      /** 范围快照·交付清单（冻结副本） */
      scopeDeliverables: string;
      /** 范围快照·验收方式（冻结副本） */
      scopeAcceptance: string;
      /** 范围快照·工期口径（冻结副本） */
      scopeTimeline: string;
      /** 已确认用户面版本号（#113：下单冻结集；旧双版本引用收敛为一个——null＝遗留合同）。 */
      confirmedVersionNo: number | null;
      /** PRD 确认版本号（遗留合同下单冻结集冗余；新合同 null——历史合同照读） */
      prdVersionNo: number | null;
      /** Demo 确认版本号引用（遗留合同；新合同 null） */
      demoVersionNo: number | null;
      /** 甲方签署位（未签 false） */
      partyASigned: boolean;
      /** 甲方落签时点（未签 null） */
      partyASignedAt: string | null;
      /** 乙方签署位 */
      partyBSigned: boolean;
      /** 乙方落签时点（未签 null） */
      partyBSignedAt: string | null;
    }

    /**
     * 合同详情（GET /contracts/{id}）——顶层所属项目两件（经所属订单换算，项目缺档为 null；
     * orderId 即订单号，不另设订单号字段）＋承接核对全量面三段：contract 全字段＋PRD 确认版全文
     * 冗余拷贝（合同自含，报价/录内容的依据面）＋动作留痕时间线（新→旧 append-only 全量）。
     */
    interface ContractDetail {
      projectId: string | null;
      projectName: string | null;
      contract: Contract;
      prdSnapshot: string;
      transitions: ContractTransition[];
    }

    /** 合同动作留痕行（transitions 元素，新→旧）——迁移类如实记两侧状态、非迁移类（签署标记/草稿重录）from=to。 */
    interface ContractTransition {
      action: ContractTransitionAction;
      actionName: string;
      fromStatus: ContractStatus;
      fromStatusName: string;
      toStatus: ContractStatus;
      toStatusName: string;
      /** 依据（人工动作留痕正身，必填） */
      basis: string;
      operatorId: string;
      operatorName: string;
      createdAt: string;
    }

    /** GET /contracts 查询参数（五维检索）。分页 1-based 直传；`status` 多选逗号拼接（同订单域 BFF 签名协议）。 */
    interface ContractSearchParams {
      page: number;
      size: number;
      /** 状态多选（序列化为逗号分隔单值 status=1,5） */
      status?: ContractStatus[];
      /** 创建时间起（含），ISO-8601 本地串 */
      createdFrom?: string;
      createdTo?: string;
      /** 所属订单精确（TSID 十进制） */
      orderId?: string;
      /** 合同号精确（SG- 串） */
      contractNo?: string;
      /** 关键词（合同号、项目名或所属用户显示名包含匹配，大小写不敏感） */
      keyword?: string;
    }

    type ContractFilter = Omit<ContractSearchParams, 'page' | 'size'>;

    /** POST /contracts/{id}/advance|fail|withdraw|void body——依据必填（至多 1000 字，provider 裁决 ORD_022/023）。 */
    interface ContractActionCommand {
      basis: string;
    }

    /** 签署方（sign 命令 party）：1=甲方（客户方） 2=乙方（服务方）。 */
    type ContractSignParty = 1 | 2;

    /** POST /contracts/{id}/sign body——落一方签署位（已落签幂等拒 409 ORD_028；仅签署进行中可达）。 */
    interface ContractSignCommand {
      party: ContractSignParty;
      basis: string;
    }

    /**
     * POST /contracts/{id}/record body——草稿重录五肢整组（仅草稿态 1/2 可达，ORD_031）：
     * 四预览字段整组录入（空白归一 null＝未录入）＋冻结集取订单现值重新定格＋version+1＋
     * needsUpdate 清零。内容长度 provider 裁决（ORD_032：主体 200/其余 2000）。
     */
    interface ContractRecordCommand {
      partyA: string | null;
      partyB: string | null;
      projectScope: string | null;
      paymentPlan: string | null;
      basis: string;
    }

    /* ---- 付款核验域（#89 A 批 T2——orders/{orderId}/payment-plan* ＋ payment-nodes/* ＋
     * payment-vouchers/*，5 端点；嵌订单详情独立页「付款核验」签，无独立页。节点五态/全额判定/
     * 打回守卫/重录窗口全由 provider 裁决（ORD_036/037/038/039/041/042/044/045 透传不判码）。
     * 三写回执＝PaymentPlan（计划现值，不含 trails/history 全量）——不消费：toast＋回读 detail。---- */

    /**
     * 付款节点状态（五态）：1=待支付 2=支付处理中 3=支付失败或关闭 4=线下转账待核验
     * 5=已到账。v1 只走凭证核验路径 1→4→5（2/3 渠道真接后启用）；4=唯一可核验/打回态。
     */
    type PaymentNodeStatus = 1 | 2 | 3 | 4 | 5;

    /**
     * 付款计划（三写回执共用同形；detail 的 plan 段同构）——计划身份/合同冻结同刻信息/
     * 总额与累计已核到账/节点清单（录入序；空表＝待后台录入）。金额 Long（分）→ JSON string。
     */
    interface PaymentPlan {
      /** 计划标识（TSID 十进制串） */
      id: string;
      orderId: string;
      /** 创建时点的合同 */
      contractId: string;
      /** 合同号定格（附言码正身源） */
      contractNo: string;
      /** 计划总额（分＝节点金额合计；未录入节点为 0） */
      totalAmount: string;
      /** 累计已核到账（分） */
      totalSettled: string;
      /** 创建时间（＝合同冻结同刻） */
      createdAt: string;
      nodes: PaymentNode[];
    }

    /**
     * 付款节点——序号/名称/金额＋占比/五态/附言码（`<合同号>-K<序>`，转账回执对账关联位）/
     * 开工门标志（开工判定按本标志取节点集合）/渠道接口位（1=线下转账 2=扫码占位＋流水号
     * 核验录入时落值）/累计已核到账与还需支付推导/到账时点/本人凭证清单（上传序，追加不覆盖）。
     */
    interface PaymentNode {
      id: string;
      /** 序号（1 起——录入序即展示序） */
      seq: number;
      name: string;
      /** 金额（分，绝对额） */
      amount: string;
      /** 占比（整数百分比，展示换算——计划未录入节点时无此面） */
      percentage: number | null;
      status: PaymentNodeStatus;
      statusName: string;
      remarkCode: string;
      kickoffGate: boolean;
      channelType: number;
      channelTypeName: string;
      /** 渠道流水号（可空；核验录入时落值） */
      channelRefNo: string | null;
      /** 累计已核到账（分；不足留痕后仍累积） */
      settledAmount: string;
      /** 还需支付（分＝amount−settled，前台推导面） */
      remainingAmount: string;
      /** 转已到账时点（未到账 null） */
      receivedAt: string | null;
      vouchers: PaymentVoucher[];
    }

    /** 转账凭证元数据行——上传仅代表已提交（核验结论在留痕行）；字节不在读面（看证走内容端点）。 */
    interface PaymentVoucher {
      id: string;
      nodeId: string;
      /** 净化后原始文件名（回单/水单人读） */
      fileName: string;
      /** MIME（application/pdf | image/png | image/jpeg） */
      contentType: string;
      /** 字节数（Long → string） */
      byteSize: string;
      createdAt: string;
    }

    /**
     * 付款计划详情（GET /orders/{orderId}/payment-plan）——核验承接全量面三段：
     * 顶层带所属项目（projectId/projectName，缺档 null）与归属人四字段（经所属订单换算），
     * plan 活跃计划全量＋trails 核验留痕时间线（新→旧，跨节点 append-only）＋history
     * 历史计划行摘要（新→旧，不含活跃行）。订单无计划（尚无合同）404 ORD_036 → 面板缺席。
     */
    interface PaymentPlanDetail {
      /** 所属项目 id（顶层，经所属订单换算，TSID 十进制字符串） */
      projectId: string;
      /** 项目名（顶层，软引用缺档为 null） */
      projectName: string | null;
      /** 归属账号 id（稳定账号标识；访客单为 null） */
      ownerAccountId: string | null;
      /** 归属用户显示名（访客单或账号缺档为 null） */
      ownerDisplayName: string | null;
      /** 归属类型码（1=账号 2=访客） */
      ownerKind: ProjectOwnerKind;
      /** 归属类型名（账号／访客） */
      ownerKindName: string;
      plan: PaymentPlan;
      trails: PaymentVerification[];
      history: PaymentHistoryPlan[];
    }

    /** 核验留痕行——到账核验（action=1）/打回（action=2）各一行；「不足留痕」「打回依据」审计正身。 */
    interface PaymentVerification {
      id: string;
      /** 所属付款节点（时间线跨节点全量——行上自携归属） */
      nodeId: string;
      /** 1=到账核验 2=打回 */
      action: number;
      actionName: string;
      fromStatus: PaymentNodeStatus;
      toStatus: PaymentNodeStatus;
      /** 实到金额（分；打回 null） */
      actualAmount: string | null;
      /** 实到时间（打回 null） */
      arrivedAt: string | null;
      /** 关联凭证（可空） */
      voucherId: string | null;
      /** 依据/备注（打回必填；到账核验可空） */
      basis: string | null;
      operatorId: string;
      operatorName: string;
      createdAt: string;
    }

    /** 历史计划行摘要（留痕面——节点细节不在本面，行身份与冻结集指向足矣）。 */
    interface PaymentHistoryPlan {
      id: string;
      contractId: string;
      contractNo: string;
      nodeCount: number;
      totalAmount: string;
      totalSettled: string;
      createdAt: string;
    }

    /**
     * POST /orders/{orderId}/payment-plan/nodes body——整组替换（不收半组，每次全量提交）；
     * 序号按列表序服务端派生、附言码自合同号定格。「支付活动未开始」（全部待支付且无凭证
     * 无留痕）是重录唯一窗口（409 ORD_044 服务端裁决——前端不预判）；录入无效 400 ORD_039。
     */
    interface PaymentNodesCommand {
      nodes: { name: string; amount: number; kickoffGate: boolean }[];
    }

    /**
     * POST /orders/{orderId}/payment-nodes/{nodeId}/verify body——实到金额（分，正数）/
     * 实到时间（ISO-8601 业务时间）/关联凭证（可空，须属该节点 ORD_045）/渠道流水号（可空
     * 落值）/备注（可空 ≤1000）。全额判定归 provider（累计≥节点额自动转已到账，不足留痕
     * 回待支付）；仅线下转账待核验态可达（409 ORD_038）；录入无效 400 ORD_041。
     */
    interface PaymentVerifyCommand {
      actualAmount: number;
      arrivedAt: string;
      voucherId?: string | null;
      channelRefNo?: string | null;
      basis?: string | null;
    }

    /**
     * POST /orders/{orderId}/payment-nodes/{nodeId}/reject body——打回依据必填留痕（400
     * ORD_042）/关联凭证可空；回「待支付」不动累计已核到账（用户可再传凭证）。
     */
    interface PaymentRejectCommand {
      voucherId?: string | null;
      basis: string;
    }

    /* ---- 供应商账号域（#88 初建／#123 全链改名／#124 余额提醒——provider-accounts 7 端点：清单/单行读＋
     * CRUD 三写＋远端清单拉取＋留痕，另加余额提醒 6 端点： balances/refresh、balance-alerts、
     * balance-alert-settings 读/写、balance-alert-traces、{providerKey}/balance-threshold；
     * providerKey＝协议路由前缀路径段寻址（无 id），清单按键序无分页。
     * apiKey 全链只写不读明文（铁律）：读面/留痕一律 apiKeyMasked 尾 4 位（null＝未配置）。
     * 模型配置域（#111——model-configs 6 端点）：configKey＝语义键
     * 路径段寻址（绑定引用腿），清单按语义键序无分页；删除被绑定引用拒 409 PRJ_073；单行 GET
     * 与清单行同形，供详情独立页取数（#146）；供应商账号单行 GET 同口径（#145）。候选队列（#139）＝模型
     * 配置子资源挂 /model-configs/{configKey}/candidates 5 端点，增/改/删回执同形＝整队列。
     * #128 输入模态：配置行/创建·更新回执含 inputModalities: string[]（空数组＝未填＝不支持看图）；
     * 更新命令 null/缺省＝保持现值、显式 []＝清空；留痕增 old/newInputModalities（创建痕 old null、
     * 删除痕 new null）；远端条目同增 inputModalities（供应商未给为空数组）。---- */

    /**
     * 供应商账号行（16 件：#123 全链改名；#124 增 8 个余额字段——声明序对齐 swagger：GET 清单/单行、
     * POST 创建、PUT 更新、余额刷新、阈值回执同形）——vendor＝归一供应商（计量按模型统计与单价/峰谷
     * 匹配的维度腿，同供应商多账号行同填，≠providerKey）；apiKeyMasked 尾 4 位掩码（null＝未配置——
     * 读面零明文 key）；enabled 停用＝引用该供应商账号的装配明确报错不静默换道。余额空值不伪装：
     * balanceAmount null＝尚未查询（不显 0）、balanceAvailable null＝尚未查询（不显 false）、
     * low/red 为后端判定布尔（前端不自算）。
     */
    interface ProviderAccount {
      /** 供应商账号键名＝协议路由前缀（模型串「前缀:实际模型名」的前缀腿） */
      providerKey: string;
      /** 归一供应商（计量按模型统计与单价/峰谷匹配的维度腿；同供应商多账号行同填如 deepseek/deepseek-2 同填 deepseek） */
      vendor: string;
      baseUrl: string;
      /** apiKey 掩码形（尾 4 位；null＝未配置——写面唯一明文口在创建/更新表单） */
      apiKeyMasked: string | null;
      enabled: boolean;
      /** 最近写者 id（null＝种子/迁移写入） */
      operatorId: string | null;
      operatorName: string | null;
      updatedAt: string;
      /** 是否可查余额（false＝不可查，余额列显「不可查」） */
      balanceQueryable: boolean;
      /** 余额告警阈值（元，缺省 100.00，入库两位小数） */
      balanceThreshold: number;
      /** 余额金额（数值，单位随 balanceCurrency；null＝尚未查询，不伪装 0） */
      balanceAmount: number | null;
      /** 余额币种（null＝尚未查询） */
      balanceCurrency: string | null;
      /** 余额可用性（null＝尚未查询，不伪装 false） */
      balanceAvailable: boolean | null;
      /** 低余额（后端判定布尔，前端不自算） */
      balanceLow: boolean;
      /** 标红（后端判定布尔，前端不自算） */
      balanceRed: boolean;
      /** 最近余额查询时间（null＝尚未查询） */
      balanceCheckedAt: string | null;
    }

    /** POST /provider-accounts body（5 件）——vendor 缺省＝providerKey 同值（非法 400 PRJ_087）；apiKey 写收全量值（写面唯一明文口；null/空白＝暂不配置）；enabled 装箱缺省＝provider true。 */
    interface ProviderAccountCreateCommand {
      providerKey: string;
      /** 归一供应商（受控值：小写字母/数字/连字符 1-50 位；null/空白＝缺省同 providerKey） */
      vendor: string | null;
      /** 必填（缺省 400 PRJ_069） */
      baseUrl: string;
      apiKey: string | null;
      enabled: boolean | null;
    }

    /**
     * PUT /provider-accounts/{providerKey} body（4 件）——PUT 全量语义＋缺省肢保持特例：vendor null/空白
     * ＝保持现值（非法 400 PRJ_087）；baseUrl 终态替换必填；apiKey null/空白/等于现值掩码形＝保持现值
     * （round-trip 安全），全量新值才换；enabled null＝保持（显式 true/false 才翻转——停用供应商账号换 key
     * 不被意外复启）。
     */
    interface ProviderAccountUpdateCommand {
      /** 归一供应商（null/空白＝保持现值；换归一＝计量/单价匹配维度随之切换） */
      vendor: string | null;
      baseUrl: string;
      apiKey: string | null;
      enabled: boolean | null;
    }

    /**
     * 供应商账号变更留痕行（12 件：GET /provider-accounts/{providerKey}/traces，服务端 operatedAt 倒序＝最近先）：一次实际
     * 变更的前后全量值快照（值面无动＝幂等回执不落痕）；创建痕 old 四件全 null、删除痕 new 四件全 null
     * （V80 前历史痕 oldVendor/newVendor 可双 null）；append-only 跨行存活。apiKey 快照恒掩码（不作
     * 密钥找回面——回滚换 key＝操作者重输全量值）。回滚＝打开更新表单预填 old 值（非直接 PUT）。
     */
    interface ProviderAccountTrace {
      id: string;
      /** 变更前归一供应商（null＝创建痕或 V80 前历史痕） */
      oldVendor: string | null;
      oldBaseUrl: string | null;
      oldApiKeyMasked: string | null;
      /** Boolean 装箱（创建痕 null） */
      oldEnabled: boolean | null;
      /** 变更后归一供应商（null＝删除痕或 V80 前历史痕） */
      newVendor: string | null;
      newBaseUrl: string | null;
      newApiKeyMasked: string | null;
      /** Boolean 装箱（删除痕 null） */
      newEnabled: boolean | null;
      operatorId: string;
      operatorName: string;
      operatedAt: string;
    }

    /**
     * 余额告警条单条（GET /provider-accounts/balance-alerts 的 alerts 元素）：只列低于阈值或已标红账号；
     * low/red 为后端布尔真值；checkedAt 为最近查询时间（null 如实呈现不伪造）。
     */
    interface ProviderAccountBalanceAlertItem {
      providerKey: string;
      balanceAmount: number | null;
      balanceCurrency: string | null;
      balanceThreshold: number;
      low: boolean;
      red: boolean;
      checkedAt: string | null;
    }

    /** GET /provider-accounts/balance-alerts 回执（读码 provider-account:read）：recipientEmail null＝未配置。 */
    interface ProviderAccountBalanceAlerts {
      recipientEmail: string | null;
      alerts: ProviderAccountBalanceAlertItem[];
    }

    /** GET/PUT /provider-accounts/balance-alert-settings 回执（收件邮箱设置：null 各件如实呈现）。 */
    interface ProviderAccountBalanceAlertSettings {
      recipientEmail: string | null;
      operatorId: string | null;
      operatorName: string | null;
      updatedAt: string | null;
    }

    /** PUT /provider-accounts/balance-alert-settings body——空串/null＝清空（只提示不发邮件）；格式非法 400 PRJ_108、缺头 400 PRJ_034。 */
    interface ProviderAccountBalanceAlertSettingsUpdateCommand {
      recipientEmail: string | null;
    }

    /**
     * GET /provider-accounts/balance-alert-traces 元素（append-only 最近先）：id 按契约是 int64 JSON
     * **number**（不是字符串）；kind 1=收件邮箱 2=阈值；kindName 直读；providerKey 收件邮箱变更恒 null；
     * oldValue/newValue 原文呈现。
     */
    interface ProviderAccountBalanceAlertTrace {
      id: number;
      /** 1=收件邮箱 2=阈值 */
      kind: number;
      kindName: string;
      providerKey: string | null;
      oldValue: string | null;
      newValue: string | null;
      operatorId: string | null;
      operatorName: string | null;
      createdAt: string;
    }

    /** PUT /provider-accounts/{providerKey}/balance-threshold body——阈值（元，>0，入库两位小数）；404 PRJ_065／400 PRJ_107／400 PRJ_034。回执＝该账号行。 */
    interface ProviderAccountBalanceThresholdCommand {
      threshold: number;
    }

    /** 远端模型条目（对照目录成员）——trackedConfigKeys 空＝远端有库里无（建议入库）；status 如实转述上游（null/空＝活跃口径）。 */
    interface RemoteModelEntry {
      /** 模型 ID（入库即此值——配置创建 modelName 填此） */
      modelId: string;
      name: string | null;
      /** 上游状态如实转述（方舟：无 status＝活跃、Shutdown/Retiring＝下架/退场中——接口不代拍） */
      status: string | null;
      /** 领域辨识字段（上游有则出） */
      domain: string | null;
      /** 支持输入模态（#128：供应商给了就预填入库表单，未给为空数组＝当作不支持） */
      inputModalities: string[];
      /** 已入库配置键清单（空＝建议入库） */
      trackedConfigKeys: string[];
    }

    /** 库内过时配置行（staleConfigs 成员）——实际模型名不在远端清单（过时判据，升版/改指向前处置）。 */
    interface StaleConfig {
      configKey: string;
      modelName: string;
      displayName: string | null;
      enabled: boolean;
    }

    /**
     * 远端清单拉取回执（POST /provider-accounts/{providerKey}/remote-models）——每次全量真拉无缓存（手动同步）；
     * 纯读探测不动库：勾选入库复用配置创建写口（POST /model-configs），不经此响应回写。
     * 上游不可用 502 PRJ_077 明确报错不静默；供应商账号 key 空 400 PRJ_076 不打上游。
     */
    interface RemoteModelCatalog {
      providerKey: string;
      pulledAt: string;
      remoteModels: RemoteModelEntry[];
      staleConfigs: StaleConfig[];
    }

    /**
     * 配置行（GET 清单、POST 创建、PUT 更新回执同形；对照 drawer 入库复用创建写口）。
     * displayName null＝回落 configKey 展示；enabled/thinkingEnabled 原生 boolean（行恒在场）；
     * inputModalities 支持输入模态（#128，空数组＝未填＝当作不支持看图）。
     */
    interface ModelConfig {
      /** 配置语义键（引用腿——绑定面绑定的值；寻址键路径段直传） */
      configKey: string;
      providerKey: string;
      modelName: string;
      /** 运营显示名（null＝回落 configKey 展示） */
      displayName: string | null;
      /** 启用态（停用＝不可作新绑定 PRJ_075、既有绑定装配报错 PRJ_061——临时下线用停用不删行） */
      enabled: boolean;
      /** 深度思考开关（跟配置/模型走；改完下一轮命令构建即生效——开态影响首轮延迟/质量/token） */
      thinkingEnabled: boolean;
      /** 支持输入模态（#128：如 ['text','image']；空数组＝未填＝当作不支持看图） */
      inputModalities: string[];
      /** 最近写者（null＝种子/迁移写入） */
      operatorId: string | null;
      operatorName: string | null;
      updatedAt: string;
    }

    /**
     * POST /model-configs body——创建即可被绑定（先建供应商账号再挂配置）；displayName 可空＝回落
     * 语义键；enabled 装箱缺省＝provider true、thinkingEnabled 装箱缺省＝false 显式关。
     * 守卫 provider 裁决：撞名 409 PRJ_068 / 供应商账号不存在 400 PRJ_071 / 模型名缺失 400 PRJ_070。
     */
    interface ModelConfigCreateCommand {
      configKey: string;
      providerKey: string;
      modelName: string;
      displayName: string | null;
      enabled: boolean | null;
      /** 深度思考开关（null＝provider 缺省 false 显式关） */
      thinkingEnabled: boolean | null;
      /** 支持输入模态（#128：前端始终显式携带数组——未填发 []，不省略） */
      inputModalities: string[];
    }

    /**
     * PUT /model-configs/{configKey} body——PUT 全量语义＋开关缺省保持特例：providerKey/
     * modelName/displayName **终态替换**（displayName null/空白＝清显示名回落语义键——与供应商账号
     * apiKey「null＝保持」有意不同，清空无副作用）；enabled/thinkingEnabled null＝保持现值
     * （停用档换指向不被意外复启、开思考档换模型名不被意外关，显式 true/false 才翻转）。
     * 升模型版本/换供应商＝改 providerKey/modelName 指向而全部绑定引用自动跟上（语义键与
     * 模型版本解耦）。配置不存在 404 PRJ_066。
     */
    interface ModelConfigUpdateCommand {
      providerKey: string;
      modelName: string;
      displayName: string | null;
      enabled: boolean | null;
      /** 深度思考开关（null＝保持现值） */
      thinkingEnabled: boolean | null;
      /**
       * 支持输入模态（#128）：后端语义 null／缺省＝保持现值、显式 []＝清空为不支持（两态在 wire
       * 上必须可区分，不归一）。前端表单始终提交显式数组——清空发 []、未修改发当前数组，绝不把
       * 空列表归一为 null／省略。
       */
      inputModalities: string[] | null;
    }

    /**
     * 配置变更留痕行（GET /{configKey}/traces，服务端 operatedAt 倒序＝最近先）：一次实际变更
     * 的前后全量值快照（六件对：供应商账号/实际模型名/显示名/启用态/深度思考开关/输入模态）；
     * 创建痕 old 六件全 null、删除痕 new 六件全 null、newDisplayName null＝本次清空回落语义键；
     * old/newInputModalities 为可空字符串数组（空数组＝未填＝不支持；创建痕 old null、删除痕
     * new null）；append-only 跨行存活——留痕读面不要求行存在（未知键空清单 200 非 404）。回滚
     * ＝把某痕旧值快照写回（行在＝PUT、行已删＝按旧值重建——皆一次新变更留新痕，无专用回滚
     * 端点；前端形态＝打开预填表单非直接 PUT，旧 null 输入模态按清空处理）。
     */
    interface ModelConfigTrace {
      /** TSID 十进制串 */
      id: string;
      oldProviderKey: string | null;
      oldModelName: string | null;
      oldDisplayName: string | null;
      /** Boolean 装箱（创建痕 null） */
      oldEnabled: boolean | null;
      /** Boolean 装箱（创建痕 null） */
      oldThinkingEnabled: boolean | null;
      /** 变更前支持输入模态（创建痕或旧痕 null；空数组＝未填；回滚时 null 按清空处理） */
      oldInputModalities: string[] | null;
      newProviderKey: string | null;
      newModelName: string | null;
      /** null＝本次清空回落语义键或删除痕 */
      newDisplayName: string | null;
      /** Boolean 装箱（删除痕 null） */
      newEnabled: boolean | null;
      /** Boolean 装箱（删除痕 null） */
      newThinkingEnabled: boolean | null;
      /** 变更后支持输入模态（删除痕 null；空数组＝未填） */
      newInputModalities: string[] | null;
      operatorId: string;
      operatorName: string;
      operatedAt: string;
    }

    /**
     * 候选行（GET /model-configs/{configKey}/candidates 清单元素＝增/改/删三写口回执成员——
     * 回执同形＝整队列）。候选身份＝供应商账号×实际模型名（队列内唯一）；priority 升序＝队列序
     * （小者先，主备＝前两名；配置行现列恒＝队列头）；enabled 原生 boolean（行级启停，
     * false＝读面剔除不参队——清单含停用行如实呈现）。
     */
    interface ModelConfigCandidate {
      /** 队列序（小者先；主备＝队列前两名；配置行现列恒＝队列头） */
      priority: number;
      /** 供应商账号键（切换单元＝故障物理单元：endpoint×账号 key） */
      providerKey: string;
      /** 实际模型名（计量/单价行匹配腿） */
      modelName: string;
      /** 行级启停（false＝读面剔除不参队；与配置行启停正交） */
      enabled: boolean;
      /** 最近写者（null＝种子/迁移写入） */
      operatorId: string | null;
      operatorName: string | null;
      updatedAt: string;
    }

    /**
     * POST /model-configs/{configKey}/candidates body——新候选入队：priority 装箱缺省 null＝
     * 追加队尾、显式 1..队尾+1＝插位（越界 400 PRJ_090）；enabled 装箱缺省 null＝provider true。
     * 守卫 provider 裁决：providerKey/modelName 必填 400 PRJ_088、身份撞队 409 PRJ_091、
     * 供应商账号不存在 400 PRJ_071。回执＝整队列。
     */
    interface ModelConfigCandidateCreateCommand {
      providerKey: string;
      modelName: string;
      /** 队列序（null＝追加队尾；显式值＝插位） */
      priority: number | null;
      /** 行级启停（null＝provider 缺省 true 启用） */
      enabled: boolean | null;
    }

    /**
     * PUT /model-configs/{configKey}/candidates/{priority} body——寻址＝队列序（无行 404
     * PRJ_089）：四肢**缺省＝保持现值/原地不动**（与增的「缺省＝队尾」有意不同——改是寻址
     * 动词缺省不动位）；priority 显式值＝移动目标队列序（越界 400 PRJ_090）；换指向即换候选
     * 身份（撞既有身份 409 PRJ_091）。回执＝整队列。
     */
    interface ModelConfigCandidateUpdateCommand {
      providerKey: string | null;
      modelName: string | null;
      enabled: boolean | null;
      priority: number | null;
    }

    /**
     * 候选编排留痕行（GET /model-configs/{configKey}/candidates/traces，时间倒序＝最近先）：
     * 身份轴前后快照（新增痕 old 四件全 null、删除痕 new 四件全 null；换指向＝旧身份删除痕＋
     * 新身份新增痕两痕成对）；Integer/Boolean 装箱（缺位侧 null）；append-only 跨行存活——
     * 留痕读面不要求配置存在（未知键空清单 200 非 404）。
     */
    interface ModelConfigCandidateTrace {
      /** TSID 十进制串 */
      id: string;
      /** Integer 装箱（新增痕 null） */
      oldPriority: number | null;
      oldProviderKey: string | null;
      oldModelName: string | null;
      /** Boolean 装箱（新增痕 null） */
      oldEnabled: boolean | null;
      /** Integer 装箱（删除痕 null） */
      newPriority: number | null;
      newProviderKey: string | null;
      newModelName: string | null;
      /** Boolean 装箱（删除痕 null） */
      newEnabled: boolean | null;
      operatorId: string;
      operatorName: string;
      operatedAt: string;
    }

    /* ---- 能力配置域（#125——BFF #149 镜像 aiplatform #708：六端点挂 /capability-configs）---- */

    /**
     * 能力候选行（9 件：GET /capability-configs 内嵌 candidates 元素＝GET /{capabilityKey}/candidates
     * 元素＝增/改/删三写口回执成员——回执同形＝整队列）。候选身份＝供应商账号 providerKey（同队列
     * 内唯一，409 PRJ_099）；priority 升序＝队列序（首位即首选，含停用行）；vendor/baseUrl/
     * apiKeyMasked 从供应商账号行快照派生（apiKey 一律掩码——读面/留痕零明文）。
     */
    interface CapabilityCandidate {
      /** 队列序（从 1 起、小者先；首位即首选） */
      priority: number;
      /** 供应商账号键（同队列内唯一） */
      providerKey: string;
      /** 归一供应商（供应商账号行快照） */
      vendor: string;
      /** 接入地址（供应商账号行快照） */
      baseUrl: string;
      /** apiKey 掩码形（尾 4 位；null＝未配置） */
      apiKeyMasked: string | null;
      /** 行级启停（false＝停用行保留在队列中如实呈现） */
      enabled: boolean;
      /** 最近写者（null＝种子/迁移写入） */
      operatorId: string | null;
      operatorName: string | null;
      updatedAt: string;
    }

    /** 能力配置卡（GET /capability-configs 元素）：固定能力键 web_search/web_fetch；displayName 直读不硬编码映射。 */
    interface CapabilityConfig {
      capabilityKey: string;
      displayName: string;
      candidates: CapabilityCandidate[];
    }

    /**
     * POST /capability-configs/{capabilityKey}/candidates body：providerKey 必填（缺 400 PRJ_096、
     * 账号不存在 400 PRJ_071、重复 409 PRJ_099）；priority 装箱缺省 null＝追加队尾、显式
     * 1..队尾+1＝插位（越界 400 PRJ_098）；enabled 装箱缺省 null＝provider true。回执＝整队列。
     */
    interface CapabilityCandidateCreateCommand {
      providerKey: string;
      priority: number | null;
      enabled: boolean | null;
    }

    /**
     * PUT /capability-configs/{capabilityKey}/candidates/{priority} body：三肢缺省＝保持现值/
     * 原地不动（priority 显式值＝移动目标队列序，区间顺移补位）；寻址无行 404 PRJ_097；
     * 换账号不存在 400 PRJ_071、撞队 409 PRJ_099、越界 400 PRJ_098。回执＝整队列。
     */
    interface CapabilityCandidateUpdateCommand {
      providerKey: string | null;
      enabled: boolean | null;
      priority: number | null;
    }

    /**
     * 能力候选编排留痕行（GET /capability-configs/{capabilityKey}/traces，最近先）：
     * 新增痕 old 三件全 null、删除痕 new 三件全 null；同值幂等零留痕。
     */
    interface CapabilityCandidateTrace {
      id: string;
      oldPriority: number | null;
      oldProviderKey: string | null;
      oldEnabled: boolean | null;
      newPriority: number | null;
      newProviderKey: string | null;
      newEnabled: boolean | null;
      operatorId: string | null;
      operatorName: string | null;
      operatedAt: string;
    }

    /* ---- 时段规则域（#106 时段规则——峰谷运营位 time-band-rules 4 端点；admin #130 镜像 aiplatform #497／ADR-0044）---- */

    /** 时段带 code（Integer）：1=峰 2=谷（bandName 中文名随行直读）。 */
    type TimeBand = 1 | 2;

    /** 时段规则三写动作（开行/原子改窗/停用；权限码 Record 的键约束——读写分权每写一码）。 */
    type TimeBandRuleAction = 'open' | 'rewindow' | 'deactivate';

    /**
     * 时段规则行（GET /time-band-rules items 元素 = 开行/停用回执行 = 改窗回执 closed/opened 行，
     * 同 schema `AiplatformTimeBandRuleResponse`）。一行一窗口〔通道 × 生效区间 × 星期口径 × UTC
     * 窗口〕；一单 N 窗口＝一个规则版本（同版本各行共享 effectiveFrom）。清单含历史版本全量
     * （规则史全貌），排序服务端定死＝生效起点倒序（新版本在前，同起点 id 倒序稳定——一版本多
     * 窗口行同起点相邻）；`effectiveTo` null 即当前行（改窗/停用目标位——版本级操作，任一行皆
     * 可达）。operator 两列＝该行最近管理动作留痕（改窗被关行保留**原**开行操作者不被改写；
     * 种子行/缺 X-User 头为 null）。
     */
    interface TimeBandRuleRow {
      /** TSID 十进制串（改窗/停用寻址——版本任一行皆可达） */
      id: string;
      /** 模型提供方匹配键（如 deepseek） */
      provider: string;
      /** 时段带 code（1=峰 2=谷） */
      band: TimeBand;
      /** 时段带中文名（随行直读——峰/谷） */
      bandName: string;
      /** 星期口径 bitmask（ISO 周序 Mon=1 Tue=2 … Sun=64，合法域 1..127；工作日＝31） */
      dayMask: number;
      /** 星期口径压缩直读名（连续段压缩——31→「周一至周五」、127→「每天」） */
      dayMaskName: string;
      /** UTC 窗口起点分钟（含），0..1439 */
      startMinute: number;
      /** UTC 窗口终点分钟（不含），1..1440（1440＝24:00）；须 start<end——跨午夜 v1 不支持 */
      endMinute: number;
      /** ISO-8601 Instant UTC 带 Z（版本生效起点；未来时点＝预发布） */
      effectiveFrom: string;
      /** ISO-8601 Instant UTC 带 Z；null＝当前行 */
      effectiveTo: string | null;
      operatorId: string | null;
      operatorName: string | null;
    }

    /** GET /time-band-rules 查询参数。provider 精确等值过滤、可缺省（缺省＝全量行）；分页 1-based 直传。 */
    interface TimeBandRuleSearchParams {
      page: number;
      size: number;
      provider?: string;
    }

    type TimeBandRuleFilter = Omit<TimeBandRuleSearchParams, 'page' | 'size'>;

    /**
     * 时段窗口写项（POST /time-band-rules 与 /{id}/rewindow 的 windows 元素，同 schema
     * `AiplatformTimeWindowCommand`）。band Integer code（1=峰 2=谷）；dayMask bitmask
     * （1..127）；startMinute/endMinute UTC 分钟（end 不含，须 start<end——跨午夜 v1 不支持，
     * 表单侧禁跨午夜录入：22:00–02:00 拆两行 22:00–24:00＋00:00–02:00，服务端拦 start≥end
     * 400 METER_013→3013）。
     */
    interface TimeBandWindowCommand {
      band: TimeBand;
      dayMask: number;
      startMinute: number;
      endMinute: number;
    }

    /**
     * POST /time-band-rules body——开行（空通道首开；一单 N 窗口＝一个规则版本，同单各窗口共享
     * 生效起点）。effectiveFrom ISO-8601 Instant UTC 带 Z 可空＝缺省即时（可回溯、含未来时点＝
     * 预发布）。窗口项非法 400 METER_013；同通道区间重叠 409 METER_008。回执＝新版本全部行。
     */
    interface OpenTimeBandRuleCommand {
      provider: string;
      windows: TimeBandWindowCommand[];
      effectiveFrom: string | null;
    }

    /**
     * POST /time-band-rules/{id}/rewindow body——原子改窗（寻址行须当前版本成员；新版本窗口清单
     * **整版本替换**语义＝清单即终态，被关版本全部窗口不再延续）。effectiveFrom 可空＝缺省即时；
     * 早于被关版本起点 400 METER_014。回执 {closed, opened} 双段＝库内事实（被关行保留原操作者）。
     */
    interface RewindowTimeBandRuleCommand {
      windows: TimeBandWindowCommand[];
      effectiveFrom: string | null;
    }

    /** 原子改窗回执（同事务两段＝库内事实）：closed＝被关版本全部行（effectiveTo＝新起点、保留原操作者）；opened＝新版本全部行。 */
    interface TimeBandRewindowReceipt {
      closed: TimeBandRuleRow[];
      opened: TimeBandRuleRow[];
    }

    /* ---- 飞轮三个数域（#116——BFF #145 镜像 aiplatform #643／ADR-0058；自定义分页单读口）---- */

    /**
     * GET /flywheel-stats 查询参数。分页 1-based 直传（缺省 1/20、provider 上界 100）；
     * 行序服务端定死＝项目 id 倒序（sort 参数不镜像——表格不开排序）。
     */
    interface FlywheelStatsParams {
      page: number;
      size: number;
      /** 关键字：项目名包含匹配筛选（可缺省，缺省＝不限；total／summary 按筛选后口径——#143） */
      keyword?: string;
    }

    /**
     * 飞轮三个数项目行（`AiplatformFlywheelStatsResponse.ProjectRow` 七件）：
     * 修改轮数／没做对轮数／命中次数／最近命中时间／是否有命中；无版本或无提炼记录的项目三个数返 0。
     */
    interface FlywheelProjectRow {
      /** 项目标识（TSID 十进制串） */
      projectId: string;
      /** 项目名快照（取最新提炼记录，无记录回落当前项目名） */
      projectName: string;
      /** 修改轮数（用户面版本 v2、v3……条数） */
      modificationRounds: number;
      /** 没做对轮数（其中判定「需求写明了但没做对」的轮数，同一轮多条只算一轮） */
      missedRounds: number;
      /** 命中次数（含命中条目的留痕条数） */
      hitCount: number;
      /** 最近命中时间（ISO-8601 Instant UTC；从未命中为 null） */
      latestHitAt: string | null;
      /** 是否有命中（检索成功但 0 条与降级都算无命中） */
      hasHit: boolean;
    }

    /**
     * 飞轮三个数分组汇总（`AiplatformFlywheelStatsResponse.GroupSummary` 六件）：
     * 有命中／无命中两组项目数与两组平均（**筛选后项目口径，不随分页变化**；组内零项目平均值为 0）。
     */
    interface FlywheelGroupSummary {
      withHitProjectCount: number;
      withoutHitProjectCount: number;
      withHitAverageModificationRounds: number;
      withHitAverageMissedRounds: number;
      withoutHitAverageModificationRounds: number;
      withoutHitAverageMissedRounds: number;
    }

    /**
     * 飞轮三个数统计响应（GET /flywheel-stats）：自定义分页对象 `{items, total, page, size, summary}`，
     * **非** cartisan `PageResponse`；`total` 由 cartisan-web ToStringSerializer 出 JSON string。
     */
    interface FlywheelStatsResponse {
      items: FlywheelProjectRow[];
      /** 项目总行数（全量，Long/long 序列化为 JSON string） */
      total: string;
      /** 页码（1-based，回显 provider 回报值） */
      page: number;
      /** 每页条数（回显 provider 回报值，上界 100） */
      size: number;
      /** 有命中／无命中分组汇总（筛选后项目口径，不随分页变化） */
      summary: FlywheelGroupSummary;
    }

    /* ---- 知识观测域（#117——BFF #145 镜像 aiplatform #639；向量健康探活＋命中留痕清单合一页）---- */

    /**
     * 向量服务健康响应（GET /knowledge-health，`AiplatformVectorHealthResponse` 三件）：
     * 当次探活结果——探活失败只报 `available: false` 照常 200，不影响检索或入库；
     * `elapsedMs` 由 cartisan-web ToStringSerializer 出 JSON string。
     */
    interface VectorHealth {
      available: boolean;
      /** 检查时间（ISO-8601 Instant UTC） */
      checkedAt: string;
      /** 探活耗时（毫秒；long 序列化为 JSON string） */
      elapsedMs: string;
    }

    /** 命中留痕条目（`AiplatformKnowledgeRetrievalResponse.HitItem` 四件）。 */
    interface KnowledgeRetrievalHit {
      /** 素材类别（provider 入库时的 kind 原值透出，如 CASE/MODULE/RULE） */
      kind: string;
      /** 来源项目展示名 */
      sourceProjectName: string;
      /** 素材标题 */
      title: string;
      /** 命中片段 */
      chunk: string;
    }

    /**
     * 命中留痕行响应（GET /knowledge-retrievals items 元素，`AiplatformKnowledgeRetrievalResponse` 五件）：
     * 每次主智能体开场检索一条；检索成功但 0 条也记（hits 空、degraded=false）；
     * 向量服务不可用或检索异常时 degraded=true——「真没有」与「服务挂了」由此可区分。
     */
    interface KnowledgeRetrieval {
      /** 留痕记录 id（TSID 十进制串） */
      id: string;
      /** 检索所属项目（TSID 十进制串） */
      projectId: string;
      /** 项目名（按 projectId 回查项目档案现名；项目缺档或非数值 id 为 null——#143） */
      projectName: string | null;
      /** 检索时间（ISO-8601 Instant UTC） */
      recordedAt: string;
      /** 是否降级（true＝服务异常；false 且 hits 空＝真没有） */
      degraded: boolean;
      /** 命中条目（类别／来源项目展示名／标题／片段）；检索 0 条或降级时为空 */
      hits: KnowledgeRetrievalHit[];
    }

    /** GET /knowledge-retrievals 查询参数：projectId 精确＋from/to 检索时间闭区间（ISO-8601 Instant UTC，均可缺省）；分页 1-based，无 sort。 */
    interface KnowledgeRetrievalSearchParams {
      page: number;
      size: number;
      projectId?: string;
      from?: string;
      to?: string;
    }

    type KnowledgeRetrievalFilter = Omit<KnowledgeRetrievalSearchParams, 'page' | 'size'>;

    /* ---- 生成过程统计域（#121——BFF #147 镜像 aiplatform #677/#682/#683；六读口一页一码）---- */

    /**
     * 聚合读口公共查询参数：`from`/`to` 为 yyyy-MM-dd **闭区间**、均可缺省
     * （缺省＝近 7 天——to 缺省＝今天、from 缺省＝to 往前 6 天，窗口解析归 provider、
     * 回执 from/to 回显实际生效窗口）；`runType`＝生成种类（generate 首建含「接着做」
     * 续场 / fix 迭代修改）；`version`＝平台版本戳精确匹配（优化前后分段对比归因用）。
     * 三筛选键均取自 stats——不携该键的老场只在未筛选时进聚合（provider 裁决，前端不预校验）。
     */
    interface RunRecordsWindowParams {
      from?: string;
      to?: string;
      runType?: string;
      version?: string;
    }

    /** GET /errors 专属追加参数：projectId 弱引用（无记录＝空 rows 200）＋runKind（5=工作总结 8=失败留账）。 */
    interface RunRecordsErrorParams extends RunRecordsWindowParams {
      projectId?: string;
      runKind?: number;
    }

    /** 错误类别按项目分布行（projectId 为 Long→JSON string；#144 补 projectName，项目档案缺档为 null）。 */
    interface RunRecordsErrorProjectCount {
      projectId: string;
      /** 项目名（按项目 id 回查项目档案；项目缺档为 null，不报错——#144） */
      projectName: string | null;
      count: string;
    }

    /**
     * 错误类别聚合行（`AiplatformErrorSummaryResponse.CategoryRow` 五件＋分布）：九类机制码
     * 跨场次同名同义；`wastedMsApprox`＝「该类别次数×本场平均一轮耗时」合计的白烧时间近似；
     * count/recovered/wastedMsApprox 为 long→JSON string，projects 为 int→number。
     */
    interface RunRecordsErrorCategoryRow {
      category: string;
      count: string;
      projects: number;
      recovered: string;
      wastedMsApprox: string;
      byProject: RunRecordsErrorProjectCount[];
    }

    /** 未归类排前文案（结果文本首行截 80——与 stats.errors 同口径）。 */
    interface RunRecordsErrorTopReason {
      tool: string;
      reason: string;
      count: string;
    }

    /** GET /errors 响应（from/to 回显生效窗口）。 */
    interface RunRecordsErrorSummary {
      from: string;
      to: string;
      rows: RunRecordsErrorCategoryRow[];
      unclassifiedTopReasons: RunRecordsErrorTopReason[];
    }

    /** 单信号触发率：triggered/runs 为 long→JSON string；rate＝triggered÷runs（0–1），分母 0＝null 不伪装 0。 */
    interface RunRecordsSignalRate {
      triggered: string;
      runs: string;
      rate: number | null;
    }

    /** GET /signals 响应：三失控苗头（重复提醒＞0 / 最长连错＞3 / 清单单项卡＞30 分钟）。 */
    interface RunRecordsSignals {
      from: string;
      to: string;
      repeatReminders: RunRecordsSignalRate;
      errorStreak: RunRecordsSignalRate;
      todoStuck: RunRecordsSignalRate;
    }

    /**
     * GET /time-breakdown 响应：四桶毫秒合计（long→JSON string）＋占比（0–1，合计 0→空对象）
     * ＋命令按动作类型分布（键 install/build/typecheck/dev/test/db/http/script/other）＋交回次数。
     */
    interface RunRecordsTimeBreakdown {
      from: string;
      to: string;
      runs: string;
      modelMs: string;
      commandMs: string;
      toolMs: string;
      platformMs: string;
      totalMs: string;
      proportions: Record<string, number>;
      commandByAction: Record<string, string>;
      handbacks: string;
    }

    /** 时长分位对（最近秩法＝升序取第 ceil(p×n) 个、1 基；窗口无场＝整个对象 null 不伪装）。 */
    interface RunRecordsQuantile {
      medianMs: string;
      p90Ms: string;
    }

    /** 单币种费用分位对（median/p90 为明文小数 number 直读不折算；runs＝该币种进分位的场数）。 */
    interface RunRecordsCostQuantile {
      runs: string;
      median: number;
      p90: number;
    }

    /** GET /distributions 响应：费用按币种各算（键＝ISO 4217 币种码；全窗无费用＝空对象）。 */
    interface RunRecordsDistributions {
      from: string;
      to: string;
      runs: string;
      durationMs: RunRecordsQuantile | null;
      cost: Record<string, RunRecordsCostQuantile>;
    }

    /** 单日汇总：byEnding 键＝结束方式原值（无 ending 老档归 unknown 桶）、值为 long→JSON string。 */
    interface RunRecordsDaySummary {
      date: string;
      runs: string;
      byEnding: Record<string, string>;
      durationMs: string;
      cost: Record<string, number>;
    }

    /** GET /daily 响应（日期升序；无场次的日期不出现——用量驱动不伪装 0）。 */
    interface RunRecordsDailySummary {
      from: string;
      to: string;
      days: RunRecordsDaySummary[];
    }

    /**
     * 逐场记录行（GET /projects/{projectId} items 元素）：一场生成/迭代的终态记录——
     * kind 5=工作总结 8=失败留账；ending/continued 为载荷顶层原值（老档可能缺席 null）；
     * stats＝每场统计载荷**原样**（内层 long 亦 JSON string，含 runType/platformVersion/
     * errorCategories/recoveredByCategory 等），#677 之前的老档为 null 不伪装。
     */
    interface RunRecordRow {
      runId: string;
      kind: number;
      kindName: string;
      createdAt: string;
      ending: string | null;
      continued: boolean | null;
      stats: Record<string, unknown> | null;
    }

    /* ---- 审核计数域（#126——BFF #157 镜像 aiplatform #715；weekly-counts 单读口一读码 safety-record:read）---- */

    /**
     * GET /aiplatform/safety-records/weekly-counts 查询参数——三参均可缺省且未选键不出站：
     * type 取 1–4（1=用户的话被挡下 2=回答或图片被拦 3=超限后不带审核重发 4=供应商不支持所以没审核）；
     * from/to 为 ISO-8601 Instant UTC 带 Z 的半开区间 `[from, to)`。
     */
    interface SafetyRecordWeeklyCountParams {
      type?: number;
      from?: string;
      to?: string;
    }

    /**
     * 审核记录按周计数行（`AiplatformSafetyRecordWeeklyCountResponse` 三件）：
     * type 为数字码 1–4；weekStart 为 UTC 周一起始日 YYYY-MM-DD；count 为 int64 JSON number
     * （数字直读，不转字符串）；回执行序服务端定死＝周倒序、同周类型升序。
     */
    interface SafetyRecordWeeklyCountRow {
      /** 审核记录类型 code：1=用户的话被挡下、2=回答或图片被拦、3=超限后不带审核重发、4=供应商不支持所以没审核 */
      type: number;
      /** 周起始日（UTC 周一起始，YYYY-MM-DD） */
      weekStart: string;
      /** 该周该类型审核记录条数（int64 JSON number） */
      count: number;
    }

    /* ---- 工作台域（#134——BFF #166 镜像 aiplatform 工作台待办聚合，单读口 GET /workbench/overview）---- */

    /** 工作台块跳转入口：admin-web 页面路径＋筛选 query（无筛选为 {}）。 */
    interface WorkbenchEntry {
      routePath: string;
      query: Record<string, string>;
    }

    /**
     * 工作台降级错误（下游错误信封原值，不映射不顶替）：httpStatus＝下游 HTTP 状态、
     * code＝下游数字业务码、message＝消息原文；非信封异常仅 message 有值、两码位 null。
     */
    interface WorkbenchUpstreamError {
      httpStatus: number | null;
      code: number | null;
      message: string | null;
    }

    /**
     * 待核验付款节点行（GET /payment-nodes/pending 行形状，工作台明细同形）：
     * amount/settledAmount/remainingAmount 为 Long（分）→ JSON string；submittedAt 最近凭证上传时刻。
     */
    interface PendingPaymentNodeRow {
      orderId: string;
      projectId: string;
      projectName: string | null;
      ownerAccountId: string | null;
      ownerDisplayName: string | null;
      /** 归属类型码：1=账号 2=访客 */
      ownerKind: 1 | 2;
      ownerKindName: string;
      contractNo: string;
      nodeId: string;
      nodeName: string;
      /** Long（分）→ JSON string */
      amount: string;
      /** Long（分）→ JSON string */
      settledAmount: string;
      /** Long（分）→ JSON string */
      remainingAmount: string;
      voucherCount: number;
      submittedAt: string;
    }

    /**
     * GET /payment-nodes/pending 查询参数（分页 1-based 直传；无筛选维度——跨订单活跃计划中
     * 「线下转账待核验」节点，排序服务端定死 submittedAt 升序不开放）。
     */
    interface PendingPaymentNodeSearchParams {
      page: number;
      size: number;
    }

    /** 资源异常明细行：kind 1=无主容器 2=无主卷 3=在册失联；count 为 Long → JSON string。 */
    interface WorkbenchResourceAnomalyItem {
      kind: 1 | 2 | 3;
      kindName: string;
      count: string;
    }

    /** 工作台项目行（与项目清单行同形：归属四字段＋预览链接＋容器状态两件）。 */
    type WorkbenchProjectItem = ProjectSummary;

    /** 工作台合同行（新 schema 超集：projectId/projectName）。 */
    interface WorkbenchContractItem extends ContractSummary {
      projectId: string;
      projectName: string | null;
    }

    /** 工作台订单行（新 schema 超集：归属四字段）。 */
    interface WorkbenchOrderItem extends OrderSummary {
      ownerAccountId: string | null;
      ownerKind: 1 | 2;
      ownerKindName: string;
    }

    /** 工作台标注草稿行（新 schema 超集：projectName 与来源快照并存）。 */
    interface WorkbenchSedimentDraftItem extends SedimentDraftSummary {
      projectName: string | null;
    }

    /** 工作台通用块：degraded 恒在场；降级时 count/items 省略、error 为错误信封原值。 */
    interface WorkbenchBlock<TItem> {
      degraded: boolean;
      /** Long → JSON string；降级（或资源从未采样）时省略 */
      count?: string | null;
      entry: WorkbenchEntry;
      items?: TItem[] | null;
      error?: WorkbenchUpstreamError | null;
    }

    /** 待核验付款凭证块（payment:read）。 */
    type WorkbenchPendingPaymentVouchersBlock = WorkbenchBlock<PendingPaymentNodeRow>;

    /** 待审核数据标注块（sediment-draft:read）。 */
    type WorkbenchPendingSedimentDraftsBlock = WorkbenchBlock<WorkbenchSedimentDraftItem>;

    /** 供应商余额告警块（provider-account:read）。 */
    type WorkbenchProviderBalanceAlertsBlock = WorkbenchBlock<ProviderAccountBalanceAlertItem>;

    /**
     * 资源异常块（resource:read）：count＝三类之和；从未采样（orphans 为 null）时 count 与
     * orphan 两计数省略、sampledAt 省略——缺测≠零；三类计数均 Long → JSON string。
     */
    interface WorkbenchResourceAnomaliesBlock extends WorkbenchBlock<WorkbenchResourceAnomalyItem> {
      orphanContainerCount?: string | null;
      orphanVolumeCount?: string | null;
      lostWorkspaceCount?: string | null;
      sampledAt?: string | null;
    }

    /** 保持运行启动中项目块（project:read）。 */
    type WorkbenchKeepRunningStartingProjectsBlock = WorkbenchBlock<WorkbenchProjectItem>;

    /** 处理中合同子块（contract:read）。 */
    type WorkbenchInProgressContractsPart = WorkbenchBlock<WorkbenchContractItem>;

    /** 处理中订单子块（order:read）。 */
    type WorkbenchInProgressOrdersPart = WorkbenchBlock<WorkbenchOrderItem>;

    /**
     * 处理中合同/订单块（contract:read 与/或 order:read）：contracts/orders 两子块按读码各自存在；
     * 任一已含子块降级则整体 degraded=true、count 省略、error 为首个降级子块错误信封原值。
     */
    interface WorkbenchInProgressContractsOrdersBlock {
      degraded: boolean;
      count?: string | null;
      error?: WorkbenchUpstreamError | null;
      contracts?: WorkbenchInProgressContractsPart | null;
      orders?: WorkbenchInProgressOrdersPart | null;
    }

    /**
     * GET /workbench/overview 响应：generatedAt ＋ 六块固定声明序（按读码 NON_NULL 省略不存在块）。
     */
    interface WorkbenchOverview {
      generatedAt: string;
      pendingPaymentVouchers?: WorkbenchPendingPaymentVouchersBlock;
      pendingSedimentDrafts?: WorkbenchPendingSedimentDraftsBlock;
      providerBalanceAlerts?: WorkbenchProviderBalanceAlertsBlock;
      resourceAnomalies?: WorkbenchResourceAnomaliesBlock;
      keepRunningStartingProjects?: WorkbenchKeepRunningStartingProjectsBlock;
      inProgressContractsOrders?: WorkbenchInProgressContractsOrdersBlock;
    }

    /* ---- 平台用户域（#137——BFF User 域五读口＋用户路径三动账写口；契约正本 admin :8081 /v3/api-docs）---- */

    /** 登录方式码（1=OIDC 2=EMAIL 3=PHONE）；providerName 方式名随行直读（OIDC／邮箱／手机号）。 */
    type LoginProvider = 1 | 2 | 3;

    /** 登录标识（一个账号可多条：OIDC／邮箱／手机号）。 */
    interface LoginIdentifier {
      provider: LoginProvider;
      providerName: string | null;
      identifier: string;
    }

    /** GET /users 行（AiplatformUserSummaryResponse）：balance（分）/projectCount 为 Long → JSON string。 */
    interface UserSummary {
      accountId: string;
      displayName: string;
      loginIdentifiers: LoginIdentifier[] | null;
      language: string | null;
      createdAt: string;
      /** 账户池余额（分；无池为 0） */
      balance: string;
      /** 名下项目数（含已归档） */
      projectCount: string;
    }

    /** GET /users/{accountId}（AiplatformUserDetailResponse）：清单字段全量＋活跃/归档项目数。 */
    interface UserDetail extends UserSummary {
      activeProjectCount: string;
      archivedProjectCount: string;
    }

    /** GET /users 查询参数（1-based 分页；keyword 匹配显示名或任一登录标识，大小写不敏感）。 */
    interface UserSearchParams {
      page: number;
      size: number;
      keyword?: string;
    }

    type UserFilter = Omit<UserSearchParams, 'page' | 'size'>;

    /** 用户详情名下项目行（GET /users/{accountId}/projects；与项目清单新行形状同形）。 */
    interface UserProjectSummary {
      id: string;
      name: string;
      ownerAccountId: string | null;
      /** 归属类型码（1=账号 2=访客） */
      ownerKind: 1 | 2;
      ownerKindName: string;
      ownerDisplayName: string | null;
      type: ProjectType;
      typeName: string;
      status: ProjectStatus;
      statusName: string;
      archived: boolean;
      createdAt: string;
      updatedAt: string;
      keepRunning: boolean;
      previewUrl: string | null;
      containerStatus: number;
      containerStatusName: string;
    }

    /* ---- 余额与流水域（#139——新叶 381 余额池／流水／操作记录／计费参数；契约正本 admin :8081 /v3/api-docs）---- */

    /** 余额池种类码（1=账户池 2=项目池）。 */
    type BillingPoolKind = 1 | 2;

    /** 余额池行（GET /billing/pools）：balance 为 Long → JSON string（分，可为负）；账户池仅有 accountId/accountName，项目池仅有 projectId/projectName。 */
    interface BillingPool {
      poolId: string;
      kind: BillingPoolKind;
      kindName: string;
      accountId: string | null;
      accountName: string | null;
      projectId: string | null;
      projectName: string | null;
      /** 余额（分，可为负） */
      balance: string;
      currency: string;
    }

    /** GET /billing/pools 查询参数（1-based 分页；kind 1=账户池 2=项目池；keyword 匹配显示名／登录标识或项目名）。 */
    interface BillingPoolSearchParams {
      page: number;
      size: number;
      kind?: BillingPoolKind;
      keyword?: string;
    }

    /** 流水行种类码（1=入账 2=扣减 3=调整）。 */
    type BillingEntryKind = 1 | 2 | 3;

    /** GET /billing/entries 查询参数（全平台流水，分页 1-based 新在前；四维组合筛选）。 */
    interface BillingEntrySearchParams {
      page: number;
      size: number;
      poolId?: string;
      accountId?: string;
      projectId?: string;
      kind?: BillingEntryKind;
    }

    /** GET /billing/actions 查询参数（全平台操作记录，分页 1-based 新在前）。 */
    interface BillingActionSearchParams {
      page: number;
      size: number;
      actionType?: BillingActionType;
      accountId?: string;
      projectId?: string;
    }

    /** 计费参数行（GET /billing/params；不分页全量，端侧按 paramKey 升序呈现）。 */
    interface BillingParam {
      paramKey: string;
      /** 参数值（无量纲正数，number） */
      paramValue: number;
      operatorId: string | null;
      operatorName: string | null;
      updatedAt: string;
    }

    /** 流水行（GET /users/{accountId}/billing/entries 与全平台 entries 同形）。 */
    interface BillingEntry {
      entryId: string;
      poolId: string;
      /** 行种类码（1=入账 2=扣减 3=调整） */
      kind: BillingEntryKind;
      kindName: string;
      /** 入账来源码（仅入账行有值：1=自助充值 2=赠送 3=手动充值；扣减与调整行为 null） */
      source: 1 | 2 | 3 | null;
      sourceName: string | null;
      /** 金额（分，带符号：入账正、扣减负、调整可正可负） */
      amount: string;
      /** 行落定后池余额（分，可负） */
      balanceAfter: string;
      currency: string;
      accountId: string | null;
      accountName: string | null;
      projectId: string | null;
      projectName: string | null;
      note: string | null;
      operatorId: string | null;
      operatorName: string | null;
      createdAt: string;
    }

    /** 操作记录 detail 原样（手动充值=receivedAmount/receivedAt/evidence；余额调整=reason；扣减源调整=old/new 六件；赠送达 null）。 */
    interface BillingActionDetail {
      reason?: string | null;
      evidence?: string | null;
      receivedAmount?: string | null;
      receivedAt?: string | null;
      oldSource?: number | null;
      oldSourceName?: string | null;
      oldAccountId?: string | null;
      newSource?: number | null;
      newSourceName?: string | null;
      newAccountId?: string | null;
    }

    /** 运营操作记录行（GET /users/{accountId}/billing/actions 与全平台 actions 同形）。 */
    interface BillingActionRecord {
      id: string;
      actionType: BillingActionType;
      actionTypeName: string;
      accountId: string | null;
      accountName: string | null;
      projectId: string | null;
      projectName: string | null;
      poolId: string | null;
      /** 金额（分；赠送/充值恒正、调整带符号、扣减源调整为 null） */
      amount: string | null;
      balanceBefore: string | null;
      balanceAfter: string | null;
      detail: BillingActionDetail | null;
      operatorId: string | null;
      operatorName: string | null;
      createdAt: string;
    }

    /** POST /users/{accountId}/billing/grant——用户账户赠送（amountFen 正整数，note 备注）。 */
    interface UserBillingGrantCommand {
      amountFen: number;
      note?: string | null;
    }

    /** POST /users/{accountId}/billing/manual-topups——用户账户手动充值（实到金额/到账时间/依据三必填）。 */
    interface UserBillingManualTopupCommand {
      receivedAmountFen: number;
      receivedAt: string;
      evidence: string;
      note?: string | null;
    }

    /** POST /users/{accountId}/billing/adjustments——用户账户余额调整（delta 非零带符号，reason 必填）。 */
    interface UserBillingAdjustCommand {
      delta: number;
      reason: string;
    }
  }
}
