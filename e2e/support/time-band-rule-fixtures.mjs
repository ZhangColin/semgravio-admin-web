/**
 * 时段规则域 E2E mock fixtures（#106）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformTimeBandRuleResponse`（清单行 = 开行/停用回执行 = 改窗回执 closed/opened 行，同 schema）：
 *   id/provider/band·bandName/dayMask·dayMaskName/startMinute·endMinute/effectiveFrom·effectiveTo/
 *   operatorId·operatorName
 * - `AiplatformTimeWindowCommand`（open/rewindow body 的 windows 元素）：band Integer code（1=峰 2=谷）/
 *   dayMask bitmask（Mon=1…Sun=64）/startMinute·endMinute UTC 分钟（end 不含、上界 1440）
 *
 * 契约要点（admin #130 @Operation 镜像 aiplatform #497／ADR-0044，2026-11-13）：一行一窗口
 * 〔通道 × 生效区间 × 星期口径 × UTC 窗口行〕；一单 N 窗口＝一个规则版本（同版本各行共享
 * effectiveFrom）；清单含历史版本全量（规则史全貌）、排序服务端定死生效起点倒序（同起点 id 倒序
 * 稳定——一版本多窗口行同起点相邻）；effectiveTo null 即当前行（改窗/停用目标位，版本级操作
 * 任一行皆可达）；operator 两列＝该行最近管理动作留痕（改窗被关行保留**原**操作者；种子行/
 * 缺 X-User 头为 null）；窗不跨午夜（v1 不支持——start≥end 服务端拦 400 METER_013）；
 * 错误信封数字业务码＝METER 域码 3×1000＋序号（METER_008→3008 区间重叠 409 /
 * METER_013→3013 窗口非法 400 / METER_014→3014 关行时点 400 / METER_015→3015 行不存在 404 /
 * METER_016→3016 非当前行 409）。
 *
 * 覆盖矩阵：moonshot（预发布现行——未来起点靶）/ anthropic（现行两窗口＋历史）/ qwen（现行
 * 每天 127＋历史 24:00 终点形——谷 22:00–24:00 渲染靶）/ deepseek（现行两窗口峰——改窗靶，
 * 操作者陈运营痕〔被关行保留原操作者断言锚〕＋历史两版）/ glm（仅历史——开行成功靶：无现行
 * 版本 ⇒ 区间重叠自然守卫不拦）/ huge（100 行触 size=100 上界——改窗预填截断守卫靶：整版本
 * 替换下缺窗即丢窗，阻断提交）。开行/改窗/停用变异由 harness 就地改行（刷新后清单如实呈现）。
 */

/** 停用即时生效时刻（harness applyTimeBandDeactivate 固定产出；本地时区折算后断言）。 */
export const DEACTIVATED_AT = '2026-11-13T08:00:00Z';

/** 缺省即时等价时刻（open/rewindow 的 effectiveFrom 为 null 时 harness 采用——服务端「缺省即时」的 mock 等价）。 */
export const DEFAULT_EFFECTIVE_FROM = '2026-11-13T08:00:00Z';

/** huge 通道当前行下标（最新起点＝现行版；其余历史行首尾相衔成版本链）。 */
const HUGE_CURRENT_INDEX = 99;

/**
 * huge 通道规则行（100 行＝触契约 size 上界——改窗预填截断守卫靶）：现行 1 行（i=99，2024 年
 * 最末起点）＋历史 99 行（from/to 首尾相衔）。起点全在 2024 年 ⇒ 排序落在既有 12 行之后，
 * 不干扰首屏/分页断言。
 */
const HUGE_ROWS = Array.from({ length: 100 }, (_, i) => {
  const iso = d => `${d.toISOString().slice(0, 19)}Z`;
  return {
    id: `35770105000000${String(i).padStart(2, '0')}`,
    provider: 'huge',
    band: 2,
    bandName: '谷',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 540,
    endMinute: 660,
    effectiveFrom: iso(new Date(Date.UTC(2024, 0, 1 + i))),
    effectiveTo: i === HUGE_CURRENT_INDEX ? null : iso(new Date(Date.UTC(2024, 0, 2 + i))),
    operatorId: null,
    operatorName: null
  };
});

/**
 * 规则行清单（12 条 = 两页 @size10；预排生效起点倒序、同起点 id 倒序——harness listResponse
 * 每次请求重排同序，变异 unshift 后亦不漂移）。
 */
export const TIME_BAND_RULE_ROWS = [
  // moonshot 预发布现行版（未来起点＝预发布靶；effectiveTo null 仍是当前行——改窗/停用钮在）
  {
    id: '357701040000000006',
    provider: 'moonshot',
    band: 1,
    bandName: '峰',
    dayMask: 96,
    dayMaskName: '周六至周日',
    startMinute: 1200,
    endMinute: 1380,
    effectiveFrom: '2027-01-01T00:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  // anthropic 现行版（两窗口一单——同起点相邻）
  {
    id: '357701040000000005',
    provider: 'anthropic',
    band: 1,
    bandName: '峰',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 1080,
    endMinute: 1380,
    effectiveFrom: '2026-03-01T00:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701040000000004',
    provider: 'anthropic',
    band: 2,
    bandName: '谷',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 480,
    endMinute: 720,
    effectiveFrom: '2026-03-01T00:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  // qwen 现行版（每天 127 压缩名靶）
  {
    id: '357701040000000003',
    provider: 'qwen',
    band: 2,
    bandName: '谷',
    dayMask: 127,
    dayMaskName: '每天',
    startMinute: 720,
    endMinute: 840,
    effectiveFrom: '2026-02-01T00:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  // deepseek 现行版（两窗口峰——原子改窗靶；陈运营改窗痕＝被关行保留原操作者断言锚）
  {
    id: '357701040000000002',
    provider: 'deepseek',
    band: 1,
    bandName: '峰',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 60,
    endMinute: 240,
    effectiveFrom: '2026-01-01T00:00:00Z',
    effectiveTo: null,
    operatorId: '3',
    operatorName: '陈运营'
  },
  {
    id: '357701040000000001',
    provider: 'deepseek',
    band: 1,
    bandName: '峰',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 360,
    endMinute: 600,
    effectiveFrom: '2026-01-01T00:00:00Z',
    effectiveTo: null,
    operatorId: '3',
    operatorName: '陈运营'
  },
  // deepseek 历史版 v2（种子行 operator null）
  {
    id: '357701030000000003',
    provider: 'deepseek',
    band: 1,
    bandName: '峰',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 0,
    endMinute: 120,
    effectiveFrom: '2025-09-01T00:00:00Z',
    effectiveTo: '2026-01-01T00:00:00Z',
    operatorId: null,
    operatorName: null
  },
  // qwen 历史版（endMinute 1440＝「24:00」终点形渲染靶；陈运营停用痕）
  {
    id: '357701030000000002',
    provider: 'qwen',
    band: 2,
    bandName: '谷',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 1320,
    endMinute: 1440,
    effectiveFrom: '2025-06-01T00:00:00Z',
    effectiveTo: '2026-02-01T00:00:00Z',
    operatorId: '3',
    operatorName: '陈运营'
  },
  // anthropic 历史版（种子行 operator null）
  {
    id: '357701030000000001',
    provider: 'anthropic',
    band: 2,
    bandName: '谷',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 480,
    endMinute: 720,
    effectiveFrom: '2025-06-01T00:00:00Z',
    effectiveTo: '2026-03-01T00:00:00Z',
    operatorId: null,
    operatorName: null
  },
  // glm 历史版（仅历史＝开行成功靶：无现行版本 ⇒ 区间重叠自然守卫不拦）
  {
    id: '357701020000000003',
    provider: 'glm',
    band: 2,
    bandName: '谷',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 540,
    endMinute: 660,
    effectiveFrom: '2025-01-01T00:00:00Z',
    effectiveTo: '2025-12-01T00:00:00Z',
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701020000000002',
    provider: 'glm',
    band: 1,
    bandName: '峰',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 1140,
    endMinute: 1260,
    effectiveFrom: '2025-01-01T00:00:00Z',
    effectiveTo: '2025-12-01T00:00:00Z',
    operatorId: null,
    operatorName: null
  },
  // deepseek 历史版 v1（最老）
  {
    id: '357701020000000001',
    provider: 'deepseek',
    band: 1,
    bandName: '峰',
    dayMask: 31,
    dayMaskName: '周一至周五',
    startMinute: 60,
    endMinute: 240,
    effectiveFrom: '2025-01-01T00:00:00Z',
    effectiveTo: '2025-09-01T00:00:00Z',
    operatorId: null,
    operatorName: null
  },
  // huge 通道（100 行触上界——改窗预填截断守卫靶；程序生成，见文件头 HUGE_ROWS）
  ...HUGE_ROWS
];
