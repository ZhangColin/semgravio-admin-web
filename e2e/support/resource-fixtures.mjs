/**
 * 资源面域 E2E mock fixtures（#108）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformResourceOverviewResponse`（GET /resources/overview）：host/docker/orphans 三面＋
 *   lostWorkspaceCount（primitive long → JSON 数字）/sampledAt/lastSweep——**null＝缺测、0＝真零**
 *   两态必须分开展示（从未采样整面 null＝「采样中」；docker 不可达轮 docker 列内 null＝「缺测」）；
 *   boxed Long（host 三字节/docker 计数与体量/orphans 计数）→ JSON **string**（Long-string 口径）
 * - `AiplatformResourceSweepResponse`（POST /resources/sweep）：回执头（sweptAt/operator 两列可空/
 *   registryReachable/graceLine 宽限线/四类计数 primitive int → JSON 数字）＋items 逐项处置
 *   （kind CONTAINER|VOLUME/disposition SWEPT|SKIPPED|FAILED/skipReason 三值仅 SKIPPED 非 null/
 *   resourceCreatedAt 可空——在册项未起 inspect 恒 null）
 *
 * 契约要点（admin #128 @Operation 镜像 aiplatform #489／ADR-0045，2026-11-13）：overview 纯读库
 * 秒级（provider 侧零 docker 调用——数据全部来自扫描轮采样落库）；体量为 docker 显示同基近似值
 * （十进制单位 3 位有效数字）——前端保留一位小数＋单位、不当精确字节求和；主机盘
 * usedBytes＝total−usable 派生（与 df Used 列含保留块口径略异）；lastSweep 从未手动清扫为 null。
 * sweep 与扫描轮自动收编同准绳（保留集＝注册表全量＋10 分钟宽限双闸、点名删非 prune）；
 * registryReachable=false＝库不可达一刀未动（如实呈报不重试）；docker CLI 自身失败 500 WSP_002
 * （未执行完不留痕不定格）；操作者两列＝X-User 透传头落痕回显（缺头落空 null）。
 * 收编判定不消费 docker system df「可回收」口径（休眠卷 ADR-0016 红线）。
 *
 * 覆盖矩阵：OVERVIEW 正常采样档（host/docker/orphans 全量＋lastSweep 陈运营痕＋lostWorkspaceCount
 * 非零）/SWEEP_RECEIPT 逐项处置全矩阵（SWEPT 容器＋卷、SKIPPED 三因齐〔REGISTERED 在册含休眠保卷/
 * GRACE_WINDOW 宽限窗内——resourceCreatedAt 动态晚于宽限线/TIMESTAMP_UNREADABLE 时刻解析不出〕、
 * FAILED 删除未成——计数 1/1/3/1 与 items 一致）。harness 就档变异：dockerUnreachable（docker 列
 * 全 null 缺测靶——orphans 面不动，缺测≠零两态断言锚）/neverSampled（host·docker·orphans 整面
 * null＋sampledAt null「采样中」靶）/lastSweepNone（从未手动清扫靶）/SWEEP_REGISTRY_UNREACHABLE
 * （一刀未动靶：registryReachable false、计数全零、items 空）/failNextSweep（500 WSP_002 透传靶）。
 * sampledAt 相对 now 动态生成（分钟前断言靶——静态旧日期会落入完整时刻兜底分支）。
 */

/** 本地 ISO 形（YYYY-MM-DDTHH:mm:ss，无 Z——镜像 Java LocalDateTime 序列化墙上时钟形）。 */
function localIso(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 采样时刻基准：相对 now 倒推 n 分钟（新鲜度标注「N 分钟前」断言靶；E2E 全程 <1 分钟，分钟数稳定）。 */
const minutesAgo = n => localIso(new Date(Date.now() - n * 60_000));

/**
 * 资源大盘（正常采样档）：host 三字节＝500/300/200 GiB（1024 基干净值——df -h 对账口径）；
 * docker 四类体量＝十进制基干净值（4.4/2.1/12.9/3.2 GB——一位小数断言靶）；
 * orphans 1/1（无主计数非零档）＋lostWorkspaceCount 2（在册失联计数）＋sampledAt 3 分钟前；
 * lastSweep 陈运营痕（收编 1 容器＋1 卷、跳过 3、未成 0）。
 */
export const OVERVIEW = {
  host: {
    path: '/var/lib/docker',
    totalBytes: '536870912000',
    usableBytes: '322122547200',
    usedBytes: '214748364800'
  },
  docker: {
    imageCount: '12',
    imageSizeBytes: '4400000000',
    containerCount: '8',
    containerSizeBytes: '2100000000',
    volumeCount: '9',
    volumeSizeBytes: '12900000000',
    buildCacheCount: '20',
    buildCacheSizeBytes: '3200000000'
  },
  orphans: { containerCount: '1', volumeCount: '1' },
  lostWorkspaceCount: 2,
  sampledAt: minutesAgo(3),
  lastSweep: {
    sweptAt: '2026-11-13T08:00:00',
    operatorId: '3',
    operatorName: '陈运营',
    registryReachable: true,
    sweptContainers: 1,
    sweptVolumes: 1,
    skippedCount: 3,
    failedCount: 0
  }
};

/**
 * 手动清扫回执（逐项处置全矩阵）：SWEPT 容器＋卷各一（无主收编——orphans 清零的镜像叙事）、
 * SKIPPED 三因齐（REGISTERED 在册〔含休眠保卷——用户数据不动〕/GRACE_WINDOW 宽限窗内
 * 〔resourceCreatedAt 动态＝now-5min，晚于宽限线 now-10min〕/TIMESTAMP_UNREADABLE 时刻解析不出
 * 〔resourceCreatedAt null——无从判宽限〕）、FAILED 删除未成（下轮扫描自愈）；
 * 计数 sweptContainers 1/sweptVolumes 1/skippedCount 3/failedCount 1 与 items 逐项一致。
 * sweptAt/graceLine 动态生成（回执时刻断言锚定「存在」而非精确值——本地时区折算断言用 localFmt）。
 */
export const SWEEP_RECEIPT = {
  sweptAt: minutesAgo(0),
  operatorId: '1',
  operatorName: 'E2E Mock',
  registryReachable: true,
  graceLine: minutesAgo(10),
  sweptContainers: 1,
  sweptVolumes: 1,
  skippedCount: 3,
  failedCount: 1,
  items: [
    {
      kind: 'CONTAINER',
      identifier: 'ws-7394120209100500099',
      disposition: 'SWEPT',
      skipReason: null,
      resourceCreatedAt: '2026-11-13T08:40:00'
    },
    {
      kind: 'VOLUME',
      identifier: 'vol-ws-7394120209100500099',
      disposition: 'SWEPT',
      skipReason: null,
      resourceCreatedAt: '2026-11-13T08:40:00'
    },
    {
      kind: 'CONTAINER',
      identifier: 'ws-7394120209100500100',
      disposition: 'SKIPPED',
      skipReason: 'REGISTERED',
      resourceCreatedAt: '2026-11-13T08:41:00'
    },
    {
      kind: 'VOLUME',
      identifier: 'vol-ws-7394120209100500100',
      disposition: 'SKIPPED',
      skipReason: 'GRACE_WINDOW',
      resourceCreatedAt: minutesAgo(5)
    },
    {
      kind: 'CONTAINER',
      identifier: 'ws-7394120209100500101',
      disposition: 'SKIPPED',
      skipReason: 'TIMESTAMP_UNREADABLE',
      resourceCreatedAt: null
    },
    {
      kind: 'VOLUME',
      identifier: 'vol-ws-7394120209100500101',
      disposition: 'FAILED',
      skipReason: null,
      resourceCreatedAt: '2026-11-13T08:42:00'
    }
  ]
};

/** 库不可达清扫回执（registryReachable=false＝一刀未动如实呈报靶）：计数全零、items 空。 */
export const SWEEP_REGISTRY_UNREACHABLE = {
  ...SWEEP_RECEIPT,
  registryReachable: false,
  sweptContainers: 0,
  sweptVolumes: 0,
  skippedCount: 0,
  failedCount: 0,
  items: []
};

/** docker CLI 自身失败 500 WSP_002（域码 WSP=2×1000＋2）——未执行完的清扫不留痕不定格。 */
export const SWEEP_DOCKER_CLI_ERROR = { status: 500, code: 2002, message: 'docker CLI 调用失败，清扫未执行完（WSP_002）' };
