#!/usr/bin/env bash
# 一键发布 admin-web 到 semgravio-eu-1（统一发布流程，对齐 wishift / aiplatform 模板）：
#   本机检查 → 站点配置与 SSH 连通 → 同步服务器环境值 → 服务器前置检查 → 发布批次
#   （快进合并 develop 到 main 并打 vYYYY.M.D.N 标签）→ 打包上传 → 服务器（清残留解包 →
#   给运行中镜像打「上一版」标签 → 构建 → 启动 → 共享 nginx 配置/证书经门禁安装 →
#   等就绪并冒烟）→ 切回 develop。
# 仓库根执行：deploy/release.sh（PowerShell 里：bash deploy/release.sh）
# 平台是 infra 的普通接入方（#93）：发布前置检查共享基础设施（semgravio-nginx 健康＋webnet 在），
# 自己的 conf 经门禁 install-nginx-conf.sh 安装（撞车即拒/语法门禁/失败回滚）；不触碰
# 基础设施的数据库/缓存/预览网络等其它职责（那些归 infra 单元管辖）。
# 任一阶段失败即非零退出；合并之后的失败会删掉这次打的标签、切回 develop，main 停在这次的
# 提交上，修好 develop 后重新执行。发布成功后自动推送 main、本次标签与 develop 到 origin
# （推送是发布流程的一部分；推送失败时本地已上线版本与标签保留，可手动补推）。
#
# 连接参数（可覆盖变量，默认＝法兰克福现网，沿用 aiplatform 连接参数）：
#   SERVER_HOST=3.70.172.160   SERVER_USER=ubuntu   SSH_KEY=$HOME/ssh/semgravio-eu-1.pem
#   REMOTE_DIR=semgravio-admin-web（相对服务器 $HOME；绝对路径以 / 开头也可）
#   INFRA_DIR=semgravio-infra（相对服务器 $HOME；共享 infra 单元目录，门禁脚本所在）
# 常用开关：
#   SKIP_VERIFY=1 应急开关：跳过本机检查（pnpm typecheck + pnpm build）
#   SKIP_BUILD=1  复用 dist/ 里最新的包只发布
#   ALLOW_DIRTY=1 带脏打包（醒目警告，见 build-bundle.sh）
# 服务器侧日常运维（看状态/日志/重启/回退/冒烟）用 deploy/server.sh。
# 证书由 deploy/tls.sh 自动签发与续期（acme.sh → ~/acme-certs/admin-web，发布时经门禁装进共享 nginx）。
set -euo pipefail
cd "$(dirname "$0")/.."

SERVER_HOST="${SERVER_HOST:-3.70.172.160}"
SERVER_USER="${SERVER_USER:-ubuntu}"
SSH_KEY="${SSH_KEY:-$HOME/ssh/semgravio-eu-1.pem}"
REMOTE_DIR="${REMOTE_DIR:-semgravio-admin-web}"
INFRA_DIR="${INFRA_DIR:-semgravio-infra}"
REMOTE="${SERVER_USER}@${SERVER_HOST}"
CONF=deploy/nginx/admin-web.conf

echo "== 0/7 本机检查（pnpm typecheck + 生产构建，不通过就停，什么都不变） =="
if [ "${SKIP_VERIFY:-0}" = "1" ]; then
  echo "   ⚠ SKIP_VERIFY=1：跳过本机检查（应急开关，只在显式设置时生效）"
else
  pnpm typecheck
  # 构建输出到临时目录：vite 默认 emptyOutDir 会清空 dist/，连带删掉 SKIP_BUILD 要复用的部署包
  VERIFY_OUT=".verify-dist"
  rm -rf "$VERIFY_OUT"
  pnpm exec vite build --mode prod --outDir "$VERIFY_OUT"
  rm -rf "$VERIFY_OUT"
fi

echo "== 1/7 站点配置与 SSH 连通 =="
[ -f "$SSH_KEY" ] || { echo "错误：找不到密钥 $SSH_KEY（可用 SSH_KEY=... 覆盖）"; exit 1; }
[ -f "$CONF" ] || { echo "错误：缺 $CONF"; exit 1; }
# 域名与证书文件名都以站点配置为准：换域名、换证书文件名只改那一个文件
DOMAIN=$(grep -m1 -E '^[[:space:]]*server_name[[:space:]]' "$CONF" | awk '{print $2}' | tr -d ';')
CERT_NAMES=$(grep -oE "/etc/nginx/certs/admin-web/[^;[:space:]]+" "$CONF" | sed 's#.*/##' | sort -u | tr '\n' ' ')
[ -n "$DOMAIN" ] && [ -n "$CERT_NAMES" ] || { echo "错误：从 $CONF 读不出 server_name 或证书路径"; exit 1; }
ssh -i "$SSH_KEY" -o BatchMode=yes -o ConnectTimeout=15 "$REMOTE" true
echo "   ✓ 域名 $DOMAIN"

echo "== 2/7 同步服务器环境值（本机有才上传；还含占位值就拒绝） =="
if [ -f .env.production ]; then
  if grep -qE '^[^#]*CHANGE_ME|^[^#]*__BACKEND_URL__' .env.production; then
    echo "错误：本机 .env.production 还含占位值——填好或删行，免得把服务器上可用的环境值覆盖成模板" >&2
    exit 1
  fi
  # 首次发布时服务器上还没有应用目录，先建再传（相对路径以远端 home 为基准，与解包目录同一处）
  ssh -i "$SSH_KEY" -o BatchMode=yes "$REMOTE" "mkdir -p '$REMOTE_DIR'"
  scp -q -i "$SSH_KEY" .env.production "$REMOTE:$REMOTE_DIR/.env.production"
  echo "   ✓ 已上传 .env.production"
else
  echo "   本机没有 .env.production，沿用服务器上现有的"
fi
ssh -i "$SSH_KEY" -o BatchMode=yes "$REMOTE" "REMOTE_DIR=$REMOTE_DIR bash -s" <<'REMOTE'
set -euo pipefail
if [ "${REMOTE_DIR:0:1}" = "/" ]; then APP_PATH="$REMOTE_DIR"; else APP_PATH="$HOME/$REMOTE_DIR"; fi
mkdir -p "$APP_PATH"
if [ ! -f "$APP_PATH/.env.production" ]; then
  printf '# 变量模板见 deploy/env.web.example\n' > "$APP_PATH/.env.production"
  echo "   服务器上没有 .env.production，已创建空文件（必填项见前置检查，补填后重跑）"
fi
chmod 600 "$APP_PATH/.env.production"
REMOTE

echo "== 3/7 服务器前置检查（上传与构建之前；缺项即停，服务器状态不变） =="
ssh -i "$SSH_KEY" -o BatchMode=yes "$REMOTE" \
  "REMOTE_DIR=$REMOTE_DIR INFRA_DIR=$INFRA_DIR CERT_NAMES='$CERT_NAMES' bash -s" <<'REMOTE'
set -euo pipefail
if [ "${REMOTE_DIR:0:1}" = "/" ]; then APP_PATH="$REMOTE_DIR"; else APP_PATH="$HOME/$REMOTE_DIR"; fi
if [ "${INFRA_DIR:0:1}" = "/" ]; then INFRA_PATH="$INFRA_DIR"; else INFRA_PATH="$HOME/$INFRA_DIR"; fi

bad=0
# 共享 nginx 健康（唯一对外入口）
st=$(docker inspect -f '{{.State.Health.Status}}' semgravio-nginx 2>/dev/null || echo missing)
if [ "$st" != "healthy" ]; then
  echo "   ✗ 共享 nginx semgravio-nginx：$st"
  bad=1
else
  echo "   ✓ semgravio-nginx healthy"
fi
# webnet（应用容器与共享 nginx 的共联网络）
if ! docker network inspect webnet >/dev/null 2>&1; then
  echo "   ✗ 网络 webnet 缺失"
  bad=1
else
  echo "   ✓ webnet 存在"
fi
# 服务器环境值：BACKEND_URL 已填、非占位、源站口径（不带 /api/admin）
ENV_FILE="$APP_PATH/.env.production"
BACKEND_URL=""
[ -f "$ENV_FILE" ] && BACKEND_URL=$(grep -E '^BACKEND_URL=' "$ENV_FILE" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true)
case "$BACKEND_URL" in
  ""|*BACKEND_URL*|*__*) echo "   ✗ $ENV_FILE 缺 BACKEND_URL 或仍为占位值"; bad=1 ;;
  */api/admin*)          echo "   ✗ BACKEND_URL=$BACKEND_URL 含 /api/admin——源站口径不含路径前缀"; bad=1 ;;
  http://*|https://*)    echo "   ✓ BACKEND_URL=$BACKEND_URL" ;;
  *)                    echo "   ✗ BACKEND_URL=$BACKEND_URL 不是合法 http(s) 源站地址"; bad=1 ;;
esac
# 证书在场（acme.sh 投放点 ~/acme-certs/admin-web；文件名取自站点配置，首次签发见部署文档证书一节）
for f in $CERT_NAMES; do
  if [ -f "$HOME/acme-certs/admin-web/$f" ]; then
    echo "   ✓ acme-certs/admin-web/$f"
  else
    echo "   ✗ 缺证书文件 ~/acme-certs/admin-web/$f（先跑 deploy/tls.sh issue 签发）"
    bad=1
  fi
done
# 门禁脚本在场
if [ -x "$INFRA_PATH/install-nginx-conf.sh" ]; then
  echo "   ✓ 门禁 $INFRA_PATH/install-nginx-conf.sh"
else
  echo "   ✗ 缺门禁脚本 $INFRA_PATH/install-nginx-conf.sh（infra 未起栈或路径不对）"
  bad=1
fi
[ "$bad" = 0 ] || { echo "远端前置检查未过：按上面 ✗ 补齐后重跑（nginx/webnet 先跑 infra 起栈）"; exit 1; }
REMOTE

echo "== 4/7 发布批次：合 develop 到 main 并打标签 =="
git checkout main
if ! git merge --ff-only develop; then
  echo "错误：develop 合不进 main 的快进——先在本地把 main 推进或变基后再发布；已切回 develop，未做任何其他改动" >&2
  git checkout develop
  exit 1
fi
DATE_TAG=$(date +%Y.%-m.%-d)
N=$(git tag -l "v${DATE_TAG}.*" | wc -l | tr -d ' ')
TAG="v${DATE_TAG}.$((N + 1))"
git tag "$TAG"
echo "   ✓ main=$(git rev-parse --short main) 标签 $TAG"
# 批次之后的任一步失败：删掉这次打的标签、切回 develop，main 停在这次的提交上
cleanup_on_fail() {
  code=$?
  if [ "$code" != 0 ] && [ "${DEPLOY_SUCCEEDED:-0}" != 1 ]; then
    git tag -d "$TAG" >/dev/null 2>&1 || true
    echo "发布失败（已删标签 $TAG，main 停在 $(git rev-parse --short main)）；修好 develop 后重新执行 deploy/release.sh" >&2
  fi
  git checkout develop >/dev/null 2>&1 || true
  exit "$code"
}
trap cleanup_on_fail EXIT

echo "== 5/7 打包（main HEAD）并上传 =="
if [ "${SKIP_BUILD:-0}" = "1" ]; then
  BUNDLE=$(ls -t dist/admin-web-deploy-*.tar.gz 2>/dev/null | head -1 || true)
  [ -n "$BUNDLE" ] || { echo "错误：dist/ 没有现成包；去掉 SKIP_BUILD 全新打包，或先跑 deploy/build-bundle.sh"; exit 1; }
  echo "复用现有包：$BUNDLE"
else
  BUNDLE=$(deploy/build-bundle.sh | tee /dev/stderr | tail -n 1)
  [ -n "$BUNDLE" ] || exit 1
fi
BASENAME=$(basename "$BUNDLE")
echo "   上传 $(du -h "$BUNDLE" | cut -f1) → $REMOTE"
scp -q -i "$SSH_KEY" "$BUNDLE" "$REMOTE:"

echo "== 6/7 服务器：清场解包 → 上一版标签 → 构建 → 启动 → 门禁安装 → 等就绪并冒烟 =="
ssh -i "$SSH_KEY" -o BatchMode=yes "$REMOTE" \
  "BUNDLE_FN=$BASENAME REMOTE_DIR=$REMOTE_DIR INFRA_DIR=$INFRA_DIR DOMAIN=$DOMAIN bash -s" <<'REMOTE'
set -euo pipefail
if [ "${REMOTE_DIR:0:1}" = "/" ]; then cd "$REMOTE_DIR"; else cd "$HOME/$REMOTE_DIR"; fi
if [ "${INFRA_DIR:0:1}" = "/" ]; then INFRA_PATH="$INFRA_DIR"; else INFRA_PATH="$HOME/$INFRA_DIR"; fi

echo "-- 清场解包 $BUNDLE_FN（git archive 产物，不含 .env.production——现网 env 不被覆盖）"
# 清场：应用目录里不在新包清单上的文件是上一版已删除或改名的残留——路由插件按目录扫页面，
# 旧页面留着会被一并编译、引用已退役的导出而构建失败。清单取自新包在临时目录的解包结果（与 find 同口径）。
WORK=$(mktemp -d)
mkdir "$WORK/new"
tar -xzf "$HOME/$BUNDLE_FN" -C "$WORK/new"
TOP="${BUNDLE_FN%.tar.gz}"
( cd "$WORK/new/$TOP" && find . \( -type f -o -type l \) | sed 's|^\./||' | LC_ALL=C sort -u ) > "$WORK/manifest"
for a in package.json deploy/web.compose.yml REVISION; do
  grep -qxF "$a" "$WORK/manifest" || { echo "   ✗ 部署包清单异常（缺 $a）——中止，未改动应用目录"; rm -rf "$WORK" "$HOME/$BUNDLE_FN"; exit 1; }
done
find . \( -type f -o -type l \) -not -name '.env.production' | sed 's|^\./||' | LC_ALL=C sort -u > "$WORK/present"
stale=$(comm -23 "$WORK/present" "$WORK/manifest")
rm -rf "$WORK"
if [ -n "$stale" ]; then
  echo "   清理上一版残留 $(printf '%s\n' "$stale" | wc -l) 个文件："
  printf '%s\n' "$stale" | sed 's/^/     - /'
  printf '%s\n' "$stale" | while IFS= read -r f; do rm -f -- "$f"; done
  find . -depth -type d -empty -not -path '.' -delete
fi
tar -xzf "$HOME/$BUNDLE_FN" --strip-components=1
rm "$HOME/$BUNDLE_FN"
echo "   REVISION: $(cat REVISION)"
# 双保险：解包后现网输入必须仍在（前置检查已验过它在）
[ -f .env.production ] || { echo "   ✗ 解包后 .env.production 丢失——立即人工排查"; exit 1; }

echo "-- 给运行中的镜像打「上一版」标签（回退用；须在构建之前——构建会覆写 :latest）"
if docker image inspect semgravio-admin-web:latest >/dev/null 2>&1; then
  docker tag semgravio-admin-web:latest semgravio-admin-web:previous
else
  echo "   （semgravio-admin-web:latest 不在场——首发布，跳过；server.sh rollback 会明示无标签）"
fi

echo "-- 构建镜像（构建失败时线上不受影响）"
docker compose -f deploy/web.compose.yml build

echo "-- 启动新版本（不重新构建）"
docker compose -f deploy/web.compose.yml up -d --no-build

echo "-- 共享 nginx 配置与证书经门禁安装（撞车即拒/语法门禁/失败回滚；conf.d 挂载热更）"
"$INFRA_PATH/install-nginx-conf.sh" admin-web "$PWD/deploy/nginx/admin-web.conf" "$HOME/acme-certs/admin-web"

# 就绪用整组冒烟断言判定并重试：门禁 reload 共享 nginx 的瞬间新旧配置并存，容器重建后上游地址也要几秒才稳定
echo "-- 等应用就绪并冒烟（最长 180s；与 deploy/server.sh smoke 同一脚本 deploy/smoke-remote.sh）"
wait_start=$SECONDS
until out=$(DOMAIN="$DOMAIN" bash deploy/smoke-remote.sh 2>&1); do
  if [ $((SECONDS - wait_start)) -ge 180 ]; then
    printf '%s\n' "$out"
    echo "应用 180s 内未通过冒烟；查日志：deploy/server.sh logs web"
    exit 1
  fi
  echo "   尚未就绪（已等 $((SECONDS - wait_start))s），3 秒后重试冒烟"
  sleep 3
done
printf '%s\n' "$out"
docker ps --format 'table {{.Names}}\t{{.Status}}' | grep -E 'semgravio-admin-web|semgravio-nginx' || true
REMOTE

DEPLOY_SUCCEEDED=1
echo "== 7/7 推送 main、标签 $TAG 与 develop =="
git push origin main
git push origin "$TAG"
git push origin develop
echo "== 完成：$BASENAME 已上线，https://$DOMAIN（main=$(git rev-parse --short main) 标签 $TAG 已推送；已切回 develop） =="
