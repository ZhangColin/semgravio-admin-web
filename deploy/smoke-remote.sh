#!/usr/bin/env bash
# 冒烟断言（对齐 wishift/aiplatform 统一模板；单一事实源）：HTTP→HTTPS 跳转 / HTTPS 首页 200 /
# 未登录当前用户 401 / 深层 history 路由回退 200。
# 消费方两处——运维入口 `deploy/server.sh smoke`（ssh 'bash -s' < 本脚本）与一键发布
# `deploy/release.sh` 阶段 6（解包后的部署单元内 `DOMAIN=... bash deploy/smoke-remote.sh`）——
# 同一组断言，改断言只改这里。
# 判定面 = 共享 nginx 的公网入口行为：Host/SNI 都用真实域名、--resolve 指到 127.0.0.1
# （真实 TLS 握手，不依赖「admin-web 是唯一 listen 443 的 server 块」的隐式兜底）。
# 不加 -k：用系统信任库校验证书链（acme.sh 签发的 Let's Encrypt 证书）。
# 实际状态码如实输出；任一断言不过即非零退出。
set -euo pipefail
: "${DOMAIN:?用法：DOMAIN=<站点域名> bash deploy/smoke-remote.sh（域名取自 deploy/nginx/admin-web.conf）}"

fail=0
check() { # $1=描述 $2=期望 $3=实际
  if [ "$2" = "$3" ]; then echo "   ✓ $1（$3）"; else echo "   ✗ $1（期望 $2，实际 $3）"; fail=1; fi
}

http_code=$(curl -s -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:80:127.0.0.1" "http://$DOMAIN/")
http_loc=$(curl -s -o /dev/null -w '%{redirect_url}' --resolve "$DOMAIN:80:127.0.0.1" "http://$DOMAIN/")
if [ "$http_code" = "301" ] && [[ "$http_loc" == https://$DOMAIN/* ]]; then
  echo "   ✓ HTTP→HTTPS 跳转：$http_code → $http_loc"
else
  echo "   ✗ HTTP→HTTPS 跳转断言失败：实际 $http_code，Location=$http_loc（期望 301 → https://$DOMAIN/...）"
  fail=1
fi

https_code=$(curl -s -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/")
check "HTTPS 首页（证书链经系统信任库校验）" 200 "$https_code"

api_code=$(curl -s -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/api/admin/auth/current")
check "未登录当前用户接口（正向鉴权证据）" 401 "$api_code"

deep_code=$(curl -s -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/system/user")
check "深层路由回退到首页（SPA fallback）" 200 "$deep_code"

[ "$fail" = 0 ] || exit 1
