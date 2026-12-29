#!/usr/bin/env bash
# 服务器运维小工具（semgravio-eu-1；连接参数与 deploy/release.sh 同套默认，可同法覆盖）：
#   deploy/server.sh status     容器概览（semgravio-admin-web ＋ semgravio-nginx）＋证书剩余有效期
#   deploy/server.sh logs web   跟应用容器日志（semgravio-admin-web；logs 单写也可）
#   deploy/server.sh restart    重启应用容器（不重建镜像、不动共享 nginx 配置，秒级；
#                               nginx 配置/证书更新统一走 deploy/release.sh 发布门禁）
#   deploy/server.sh smoke      HTTPS 冒烟（HTTP→HTTPS / 首页 200 / 未登录当前用户 401 /
#                               深层路由回退 200；与发布同一脚本 deploy/smoke-remote.sh）
#   deploy/server.sh rollback   切回上一版程序镜像（发布时打过的 :previous 标签；只退程序镜像，
#                               不重新构建，过冒烟才算完成）
#   deploy/server.sh sh         登服务器交互 shell
# 未知子命令打印本用法并以 64 退出；help/无参打印用法并以 0 退出。
# 换版上线（打包＋发布＋重建）不是这里，用 deploy/release.sh。
set -euo pipefail
cd "$(dirname "$0")/.."

SERVER_HOST="${SERVER_HOST:-3.70.172.160}"
SERVER_USER="${SERVER_USER:-ubuntu}"
SSH_KEY="${SSH_KEY:-$HOME/ssh/semgravio-eu-1.pem}"
REMOTE_DIR="${REMOTE_DIR:-semgravio-admin-web}"
INFRA_DIR="${INFRA_DIR:-semgravio-infra}"
CONF=deploy/nginx/admin-web.conf
REMOTE="${SERVER_USER}@${SERVER_HOST}"
SSH=(ssh -i "$SSH_KEY" -o BatchMode=yes "$REMOTE")

usage() { sed -n '2,13p' "$0"; }

remote_app_dir() { if [ "${REMOTE_DIR:0:1}" = "/" ]; then echo "$REMOTE_DIR"; else echo "\$HOME/$REMOTE_DIR"; fi; }

if [ "${1:-}" = logs ] && { [ $# -gt 2 ] || { [ $# -eq 2 ] && [ "$2" != web ]; }; }; then
  echo "用法：deploy/server.sh logs [web]（退出码 64）" >&2
  exit 64
fi

case "${1:-help}" in
  status)
    "${SSH[@]}" "docker ps -a --format 'table {{.Names}}\t{{.Status}}\t{{.Image}}' | grep -E 'semgravio-admin-web|semgravio-nginx' || echo '（没有相关容器）'"
    # 证书剩余有效期：看站点配置引用的那一张（证书目录只增不删，不能按通配取第一张）
    cert_name=$(grep -m1 -E '^[[:space:]]*ssl_certificate[[:space:]]' "$CONF" | awk '{print $2}' | tr -d ';' | sed 's#.*/##')
    "${SSH[@]}" "CERT_FILE=\$HOME/acme-certs/admin-web/$cert_name bash -s" <<'REMOTE'
set -euo pipefail
if [ -f "$CERT_FILE" ]; then
  end=$(date -d "$(openssl x509 -enddate -noout -in "$CERT_FILE" | cut -d= -f2)" +%s)
  subject=$(openssl x509 -subject -noout -in "$CERT_FILE" | sed -E 's/^subject=CN *= *//')
  echo "证书 $CERT_FILE（域名 $subject）"
  echo "  到期：$(date -u -d "@$end" '+%Y-%m-%d %H:%M UTC')，剩余 $(( (end - $(date +%s)) / 86400 )) 天"
else
  echo "（服务器上还没有证书——首次签发见 deploy/部署文档.md 证书一节）"
fi
REMOTE
    ;;
  logs)
    exec "${SSH[@]}" "docker logs -f --tail 200 semgravio-admin-web"
    ;;
  restart)
    "${SSH[@]}" 'docker restart semgravio-admin-web >/dev/null && echo 已重启 semgravio-admin-web（nginx 配置热更走 deploy/release.sh 门禁，无须重启）'
    ;;
  smoke)
    DOMAIN=$(grep -m1 -E '^[[:space:]]*server_name[[:space:]]' "$CONF" | awk '{print $2}' | tr -d ';')
    "${SSH[@]}" "APP_DIR=$(remote_app_dir) DOMAIN=$DOMAIN bash -s" <<'REMOTE'
set -euo pipefail
cd "$APP_DIR"
DOMAIN="$DOMAIN" bash deploy/smoke-remote.sh
REMOTE
    ;;
  rollback)
    DOMAIN=$(grep -m1 -E '^[[:space:]]*server_name[[:space:]]' "$CONF" | awk '{print $2}' | tr -d ';')
    "${SSH[@]}" "REMOTE_DIR=$REMOTE_DIR DOMAIN=$DOMAIN bash -s" <<'REMOTE'
set -euo pipefail
if [ "${REMOTE_DIR:0:1}" = "/" ]; then APP_PATH="$REMOTE_DIR"; else APP_PATH="$HOME/$REMOTE_DIR"; fi
cd "$APP_PATH"
if ! docker image inspect semgravio-admin-web:previous >/dev/null 2>&1; then
  echo "错误：没有 semgravio-admin-web:previous 可回退（「上一版」标签只在发布时打，且可能已被更新一次的发布覆盖）"
  exit 1
fi
docker tag semgravio-admin-web:previous semgravio-admin-web:latest
echo "-- 用上一版镜像重建容器（不重新构建）"
docker compose -f deploy/web.compose.yml up -d --force-recreate --no-build
echo "-- 等应用就绪并冒烟（最长 180s）"
wait_start=$SECONDS
until out=$(DOMAIN="$DOMAIN" bash deploy/smoke-remote.sh 2>&1); do
  if [ $((SECONDS - wait_start)) -ge 180 ]; then
    printf '%s\n' "$out"
    echo "回退后 180s 未通过冒烟；查日志：deploy/server.sh logs web"
    exit 1
  fi
  sleep 3
done
printf '%s\n' "$out"
echo "回退完成（只退程序镜像；前端无数据面）"
REMOTE
    ;;
  sh)
    exec "${SSH[@]}"
    ;;
  help)
    usage
    ;;
  *)
    usage >&2
    echo "未知子命令：${1:-}（退出码 64）" >&2
    exit 64
    ;;
esac
