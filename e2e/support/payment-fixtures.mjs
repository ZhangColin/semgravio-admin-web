/**
 * 付款核验域 E2E mock fixtures（#89，#79 A 批 T2）——字段形状派生自 admin HEAD DTO `@Schema`
 * （本地 :8081 未运行，T8 口径读源码；wire DTO：AiplatformPaymentPlanDetailWireResponse 三段
 * ＋ AiplatformPaymentNodes/Verify/RejectWireRequest 命令体＋AiplatformPaymentVoucherContentResponse）。
 *
 * 契约要点：id/orderId/contractId/nodeId/voucherId TSID 十进制串；金额类（amount/settledAmount/
 * remainingAmount/totalAmount/totalSettled/actualAmount/byteSize）Long 分 → JSON **string**；
 * 节点五态 Integer code 1..5 带 statusName；percentage 整数百分比（计划未录入节点时节点面不存在）；
 * 留痕 from/to 状态**无 *Name**（wire 如此——前端 mono 数字直读）；trails/history 新→旧。
 *
 * 样本布局（三单，挂 order-fixtures 既有订单——计划随合同生成，合同在场与订单态保持连贯）：
 * - PLAN_RICH → 订单 ……0010（校园社团招新小程序·已支付；合同 0011 SG-8K2QPD 签署进行中）：
 *   6 节点**五态全覆盖**（5 已到账/4 待核验×2/1 待支付/2 处理中/3 失败关闭——2/3 为渠道保留位
 *   展示样本，v1 真链不产出）、n1 全额到账（开工门·receivedAt·流水号）、n2 **部分核到账**
 *   （settled 8000 < amount 20000，remaining 12000——「不足留痕回待支付」后再传凭证回到 4 态）
 *   双凭证、n3 打回后再传（4 态·单凭证——打回 target）、附言码 SG-8K2QPD-K1..K6、trails 三行
 *   （全额核验/部分核验/打回——action 1/1/2）、history 一行（旧合同 SG-8K2QPA 撤回重建定格）。
 * - PLAN_EMPTY → 订单 ……0005（实验报告批改助手·已支付；合同 0010 SG-8JZMWB 待核对与签署）：
 *   节点空表（totalAmount 0）——**节点录入流靶**（支付活动未开始＝重录唯一窗口自然敞开）。
 * - 无计划 → 订单 ……0008（家校沟通助手·待报价·无合同）：GET payment-plan 404 ORD_036（5036）
 *   ——面板缺席 NEmpty 靶。
 *
 * 金额锚（分）：6 节点合计 86000＝合同 0011 amount（计划总额＝合同额口径）；
 * totalSettled 38000＝n1 30000＋n2 8000。凭证四张：V1 随 n1 核验关联、V2/V3 n2 双传、V4 n3 再传。
 * #140：计划详情顶层新增 projectId/projectName 与归属人四字段（经所属订单换算，与本域订单 fixtures 一致）。
 */

/** 节点状态中文名（provider 出口值——mock 与 statusName 同源）。 */
export const PAYMENT_NODE_STATUS_NAMES = { 1: '待支付', 2: '支付处理中', 3: '支付失败或关闭', 4: '线下转账待核验', 5: '已到账' };

/** 留痕动作名（provider 出口值——actionName 同源）。 */
export const PAYMENT_ACTION_NAMES = { 1: '到账核验', 2: '打回' };

/** 写留痕/写落值统一时点（harness applyPayment* 落痕用）。 */
export const PAYMENT_ACTION_AT = '2026-11-03T10:00:00';

/** 凭证字节内容（内容端点直出——contentType/Disposition 按元数据行构造）。 */
export const VOUCHER_BYTES = 'e2e-mock-voucher-binary-content';

/** 计划详情（按 orderId 索引；harness applyPayment* 双端就地变异）。 */
export const PAYMENT_PLANS = {
  '7393120209100500010': {
    projectId: '7392120209100500010',
    projectName: '校园社团招新小程序',
    ownerAccountId: '7395120209080100001',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '赵六',
    plan: {
      id: '7397110209101200021',
      orderId: '7393120209100500010',
      contractId: '7396110209101200011',
      contractNo: 'SG-8K2QPD',
      totalAmount: '86000',
      totalSettled: '38000',
      createdAt: '2026-10-12T09:30:00',
      nodes: [
        {
          id: '7398110209101200031',
          seq: 1,
          name: '首期开工款',
          amount: '30000',
          percentage: 35,
          status: 5,
          statusName: PAYMENT_NODE_STATUS_NAMES[5],
          remarkCode: 'SG-8K2QPD-K1',
          kickoffGate: true,
          channelType: 1,
          channelTypeName: '线下转账',
          channelRefNo: 'CNL-20261013-0001',
          settledAmount: '30000',
          remainingAmount: '0',
          receivedAt: '2026-10-13T09:30:00',
          vouchers: [
            {
              id: '7399110209101200041',
              nodeId: '7398110209101200031',
              fileName: '首期回单.pdf',
              contentType: 'application/pdf',
              byteSize: '204800',
              createdAt: '2026-10-12T18:00:00'
            }
          ]
        },
        {
          id: '7398110209101200032',
          seq: 2,
          name: '二期进度款',
          amount: '20000',
          percentage: 23,
          status: 4,
          statusName: PAYMENT_NODE_STATUS_NAMES[4],
          remarkCode: 'SG-8K2QPD-K2',
          kickoffGate: true,
          channelType: 1,
          channelTypeName: '线下转账',
          channelRefNo: 'CNL-20261012-0007',
          settledAmount: '8000',
          remainingAmount: '12000',
          receivedAt: null,
          vouchers: [
            {
              id: '7399110209101200042',
              nodeId: '7398110209101200032',
              fileName: '二期转账水单.png',
              contentType: 'image/png',
              byteSize: '524288',
              createdAt: '2026-10-12T15:00:00'
            },
            {
              id: '7399110209101300043',
              nodeId: '7398110209101200032',
              fileName: '二期补差说明.pdf',
              contentType: 'application/pdf',
              byteSize: '1048576',
              createdAt: '2026-10-13T11:00:00'
            }
          ]
        },
        {
          id: '7398110209101200033',
          seq: 3,
          name: '验收款',
          amount: '15000',
          percentage: 17,
          status: 4,
          statusName: PAYMENT_NODE_STATUS_NAMES[4],
          remarkCode: 'SG-8K2QPD-K3',
          kickoffGate: false,
          channelType: 1,
          channelTypeName: '线下转账',
          channelRefNo: null,
          settledAmount: '0',
          remainingAmount: '15000',
          receivedAt: null,
          vouchers: [
            {
              id: '7399110209140000044',
              nodeId: '7398110209101200033',
              fileName: '验收款回单.jpg',
              contentType: 'image/jpeg',
              byteSize: '819200',
              createdAt: '2026-10-14T09:10:00'
            }
          ]
        },
        {
          id: '7398110209101200034',
          seq: 4,
          name: '尾款',
          amount: '11000',
          percentage: 13,
          status: 1,
          statusName: PAYMENT_NODE_STATUS_NAMES[1],
          remarkCode: 'SG-8K2QPD-K4',
          kickoffGate: false,
          channelType: 1,
          channelTypeName: '线下转账',
          channelRefNo: null,
          settledAmount: '0',
          remainingAmount: '11000',
          receivedAt: null,
          vouchers: []
        },
        {
          id: '7398110209101200035',
          seq: 5,
          name: '资料费',
          amount: '5000',
          percentage: 6,
          status: 2,
          statusName: PAYMENT_NODE_STATUS_NAMES[2],
          remarkCode: 'SG-8K2QPD-K5',
          kickoffGate: false,
          channelType: 2,
          channelTypeName: '扫码',
          channelRefNo: 'SCAN-20261014-0031',
          settledAmount: '0',
          remainingAmount: '5000',
          receivedAt: null,
          vouchers: []
        },
        {
          id: '7398110209101200036',
          seq: 6,
          name: '加急费',
          amount: '5000',
          percentage: 6,
          status: 3,
          statusName: PAYMENT_NODE_STATUS_NAMES[3],
          remarkCode: 'SG-8K2QPD-K6',
          kickoffGate: false,
          channelType: 2,
          channelTypeName: '扫码',
          channelRefNo: 'SCAN-20261014-0032',
          settledAmount: '0',
          remainingAmount: '5000',
          receivedAt: null,
          vouchers: []
        }
      ]
    },
    trails: [
      {
        id: '7400110209101300051',
        nodeId: '7398110209101200031',
        action: 1,
        actionName: PAYMENT_ACTION_NAMES[1],
        fromStatus: 4,
        toStatus: 5,
        actualAmount: '30000',
        arrivedAt: '2026-10-13T09:30:00',
        voucherId: '7399110209101200041',
        basis: '全额到账，核验通过',
        operatorId: '9',
        operatorName: '运营甲',
        createdAt: '2026-10-13T10:00:00'
      },
      {
        id: '7400110209101200052',
        nodeId: '7398110209101200032',
        action: 1,
        actionName: PAYMENT_ACTION_NAMES[1],
        fromStatus: 4,
        toStatus: 1,
        actualAmount: '8000',
        arrivedAt: '2026-10-12T16:20:00',
        voucherId: '7399110209101200042',
        basis: '首笔到账，差额待补',
        operatorId: '9',
        operatorName: '运营甲',
        createdAt: '2026-10-12T16:40:00'
      },
      {
        id: '7400110209101100053',
        nodeId: '7398110209101200033',
        action: 2,
        actionName: PAYMENT_ACTION_NAMES[2],
        fromStatus: 4,
        toStatus: 1,
        actualAmount: null,
        arrivedAt: null,
        voucherId: null,
        basis: '回单模糊无法核对，请重传',
        operatorId: '9',
        operatorName: '运营甲',
        createdAt: '2026-10-11T09:00:00'
      }
    ],
    history: [
      {
        id: '7397110209100500020',
        contractId: '7396110209100500019',
        contractNo: 'SG-8K2QPA',
        nodeCount: 2,
        totalAmount: '86000',
        totalSettled: '0',
        createdAt: '2026-10-05T08:00:00'
      }
    ]
  },
  /** 空节点计划（totalAmount 0——节点录入流靶；重录唯一窗口自然敞开）。 */
  '7393120209091500005': {
    projectId: '7392120209091500005',
    projectName: '实验报告批改助手',
    ownerAccountId: '7395120209080100008',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '郑十一',
    plan: {
      id: '7397110209100800022',
      orderId: '7393120209091500005',
      contractId: '7396110209100800010',
      contractNo: 'SG-8JZMWB',
      totalAmount: '0',
      totalSettled: '0',
      createdAt: '2026-10-08T14:00:00',
      nodes: []
    },
    trails: [],
    history: []
  }
};

/**
 * 待核验付款节点清单（#142，GET /payment-nodes/pending 行形状＝AiplatformPendingPaymentNodeWireResponse）：
 * 12 行跨两页（size=10：第 1 页 10 行＋第 2 页 2 行），**文件内刻意乱序**——harness 按服务端口径
 * submittedAt 升序（同刻 nodeId 升序）排序后 1-based 切片，端侧应原样呈现不重排。
 *
 * 覆盖矩阵：账号归属首行（挂订单 ……0010／项目 ……0010／用户 赵六，行点击→订单详情付款核验签带
 * nodeId 定位）、访客归属两件空（ownerKind=2 不可点）、项目缺档 projectName=null（显 -）、
 * 部分已核到账（amount/settled/remaining 分→元）、多张凭证（voucherCount）。
 *
 * 服务端定序（submittedAt 升序）：SG-8K2QPD → SG-PD02 → … → SG-PD10（第 1 页）→ SG-PD11 → SG-PD12（第 2 页）。
 */
export const PENDING_PAYMENT_NODES = [
  // R5（2026-10-16）
  {
    orderId: '7393120209100200014',
    projectId: '7392120209092000006',
    projectName: '英语晨读陪练',
    ownerAccountId: '7395120209080100002',
    ownerDisplayName: '王十二',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-PD05',
    nodeId: '7398110209101300105',
    nodeName: '验收款',
    amount: '45000',
    settledAmount: '15000',
    remainingAmount: '30000',
    voucherCount: 3,
    submittedAt: '2026-10-16T10:00:00'
  },
  // R11（2026-10-22，第 2 页首行）
  {
    orderId: '7393120209100200020',
    projectId: '7392120209082800001',
    projectName: '作文批改引擎',
    ownerAccountId: '7395120209080100008',
    ownerDisplayName: '郑十一',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-PD11',
    nodeId: '7398110209101300111',
    nodeName: '首期款',
    amount: '99000',
    settledAmount: '0',
    remainingAmount: '99000',
    voucherCount: 1,
    submittedAt: '2026-10-22T10:00:00'
  },
  // R1（2026-10-12，最旧·首行靶）
  {
    orderId: '7393120209100500010',
    projectId: '7392120209100500010',
    projectName: '校园社团招新小程序',
    ownerAccountId: '7395120209080100001',
    ownerDisplayName: '赵六',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-8K2QPD',
    nodeId: '7398110209101200032',
    nodeName: '二期进度款',
    amount: '20000',
    settledAmount: '8000',
    remainingAmount: '12000',
    voucherCount: 2,
    submittedAt: '2026-10-12T09:00:00'
  },
  // R8（2026-10-19）
  {
    orderId: '7393120209100200017',
    projectId: '7392120209091000004',
    projectName: '班会课素材生成器',
    ownerAccountId: '7395120209080100001',
    ownerDisplayName: '赵六',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-PD08',
    nodeId: '7398110209101300108',
    nodeName: '资料费',
    amount: '15000',
    settledAmount: '5000',
    remainingAmount: '10000',
    voucherCount: 2,
    submittedAt: '2026-10-19T10:00:00'
  },
  // R3（2026-10-14，项目缺档 null 靶）
  {
    orderId: '7393120209100200012',
    projectId: '7392120209090100003',
    projectName: null,
    ownerAccountId: '7395120209080100002',
    ownerDisplayName: '王十二',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-PD03',
    nodeId: '7398110209101300103',
    nodeName: '首期款',
    amount: '580000',
    settledAmount: '100000',
    remainingAmount: '480000',
    voucherCount: 2,
    submittedAt: '2026-10-14T08:30:00'
  },
  // R12（2026-10-23，第 2 页次行）
  {
    orderId: '7393120209100200021',
    projectId: '7392120209101200012',
    projectName: '智能排课助手',
    ownerAccountId: '7395120209080100002',
    ownerDisplayName: '王十二',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-PD12',
    nodeId: '7398110209101300112',
    nodeName: '尾款',
    amount: '46000',
    settledAmount: '0',
    remainingAmount: '46000',
    voucherCount: 1,
    submittedAt: '2026-10-23T10:00:00'
  },
  // R2（2026-10-13，访客归属靶）
  {
    orderId: '7393120209100200011',
    projectId: '7392120209090100002',
    projectName: '宠物店官网',
    ownerAccountId: null,
    ownerDisplayName: null,
    ownerKind: 2,
    ownerKindName: '访客',
    contractNo: 'SG-PD02',
    nodeId: '7398110209101300102',
    nodeName: '尾款',
    amount: '120000',
    settledAmount: '0',
    remainingAmount: '120000',
    voucherCount: 1,
    submittedAt: '2026-10-13T09:00:00'
  },
  // R6（2026-10-17）
  {
    orderId: '7393120209100200015',
    projectId: '7392120209092800008',
    projectName: '家校沟通助手',
    ownerAccountId: null,
    ownerDisplayName: null,
    ownerKind: 2,
    ownerKindName: '访客',
    contractNo: 'SG-PD06',
    nodeId: '7398110209101300106',
    nodeName: '尾款',
    amount: '60000',
    settledAmount: '0',
    remainingAmount: '60000',
    voucherCount: 1,
    submittedAt: '2026-10-17T10:00:00'
  },
  // R9（2026-10-20）
  {
    orderId: '7393120209100200018',
    projectId: '7392120209090500003',
    projectName: '错题本同步工具',
    ownerAccountId: null,
    ownerDisplayName: null,
    ownerKind: 2,
    ownerKindName: '访客',
    contractNo: 'SG-PD09',
    nodeId: '7398110209101300109',
    nodeName: '加急费',
    amount: '9000',
    settledAmount: '0',
    remainingAmount: '9000',
    voucherCount: 1,
    submittedAt: '2026-10-20T10:00:00'
  },
  // R4（2026-10-15）
  {
    orderId: '7393120209100200013',
    projectId: '7392120209092500007',
    projectName: '口算天天练',
    ownerAccountId: '7395120209080100008',
    ownerDisplayName: '郑十一',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-PD04',
    nodeId: '7398110209101300104',
    nodeName: '首期进度款',
    amount: '88000',
    settledAmount: '0',
    remainingAmount: '88000',
    voucherCount: 1,
    submittedAt: '2026-10-15T10:00:00'
  },
  // R10（2026-10-21）
  {
    orderId: '7393120209100200019',
    projectId: '7392120209090100002',
    projectName: '听力训练助手',
    ownerAccountId: '7395120209080100002',
    ownerDisplayName: '王十二',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-PD10',
    nodeId: '7398110209101300110',
    nodeName: '尾款',
    amount: '70000',
    settledAmount: '20000',
    remainingAmount: '50000',
    voucherCount: 2,
    submittedAt: '2026-10-21T10:00:00'
  },
  // R7（2026-10-18）
  {
    orderId: '7393120209100200016',
    projectId: '7392120209091500005',
    projectName: '实验报告批改助手',
    ownerAccountId: '7395120209080100008',
    ownerDisplayName: '郑十一',
    ownerKind: 1,
    ownerKindName: '账号',
    contractNo: 'SG-PD07',
    nodeId: '7398110209101300107',
    nodeName: '质保金',
    amount: '30000',
    settledAmount: '0',
    remainingAmount: '30000',
    voucherCount: 1,
    submittedAt: '2026-10-18T10:00:00'
  }
];

/** 录入后节点 id 派生（harness applyPaymentNodes 生成行——TSID 形串递增）。 */
let enteredNodeSeq = 100;
export function nextEnteredNodeId() {
  enteredNodeSeq += 1;
  return `7398110211${String(enteredNodeSeq).padStart(8, '0')}`;
}

/** 留痕行 id 派生（harness applyPaymentVerify/Reject 落痕）。 */
let trailSeq = 60;
export function nextTrailId() {
  trailSeq += 1;
  return `7400110211${String(trailSeq).padStart(8, '0')}`;
}
