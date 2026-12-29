#!/usr/bin/env bash
# 证书与域名解析（acme.sh 自动续期，Let's Encrypt DNS-01 经阿里云 API；对齐 wishift/aiplatform 统一口径）：
#   issue            首次签发：先自动补域名 A 记录，再签发、建证书目录、生成续期钩子、登记自动续期
#   renew            立即续期（不等续期窗口，强制续一次；续完自动经钩子装回）
#   info             查看到期时间（投放点各张证书，标注站点配置当前引用的那张）
#   dns              查询/补齐域名 A 记录（幂等：没有就加、指向本服务器就过、指向别处只报告）
# 服务名与域名从 deploy/nginx/ 下的站点配置读（服务名＝conf 文件名、域名＝server_name、
# 证书文件名＝ssl_certificate 两行）——脚本各项目同文件不改。
# 操作地点：开发机仓库根；连接参数与 deploy/release.sh 同一套默认值（法兰克福现网），
# 环境变量可覆盖：SERVER_HOST / SERVER_USER / SSH_KEY / REMOTE_DIR / INFRA_DIR。
# 前置：服务器上已装 acme.sh 并配好阿里云 DNS API 凭据（共享基础设施，见 aiplatform
# deploy/tls证书自动化.md）；A 记录与 DNS-01 的 TXT 用同一把 AccessKey（账号级 DNS 权限，
# 只在服务器上读），全程自动，无需到控制台手工加解析。
# 注意：issue / dns / renew 真正动服务器与阿里云（dns 动的是域名解析）、info 只读。
set -euo pipefail
cd "$(dirname "$0")/.."

SERVER_HOST="${SERVER_HOST:-3.70.172.160}"
SERVER_USER="${SERVER_USER:-ubuntu}"
SSH_KEY="${SSH_KEY:-$HOME/ssh/semgravio-eu-1.pem}"
REMOTE_DIR="${REMOTE_DIR:-semgravio-admin-web}"
INFRA_DIR="${INFRA_DIR:-semgravio-infra}"

usage() { sed -n '2,14p' "$0"; }

cmd="${1:-}"
case "$cmd" in
  issue|renew|info|dns) ;;
  *)
    usage >&2
    exit 64
    ;;
esac

[ -f "$SSH_KEY" ] || { echo "错误：找不到密钥 $SSH_KEY" >&2; exit 1; }
REMOTE="${SERVER_USER}@${SERVER_HOST}"

# ---- 从站点配置读服务名、域名与证书文件名 --------------------------------------
# deploy/nginx/ 下应恰好一个 .conf：服务名＝它的文件名（投放点、门禁、镜像前缀三方按这个名字相认）
shopt -s nullglob
confs=(deploy/nginx/*.conf)
shopt -u nullglob
if [ "${#confs[@]}" -ne 1 ]; then
  echo "错误：deploy/nginx/ 下应恰好一个站点配置（实际 ${#confs[@]} 个）——服务名取自它的文件名" >&2
  exit 1
fi
CONF=${confs[0]}
SERVICE=$(basename "$CONF" .conf)
DOMAIN=$(grep -m1 -E '^[[:space:]]*server_name[[:space:]]' "$CONF" | awk '{print $2}' | tr -d ';')
CERT_PEM=$(grep -m1 -E '^[[:space:]]*ssl_certificate[[:space:]]' "$CONF" | awk '{print $2}' | tr -d ';' | sed 's#.*/##')
CERT_KEY=$(grep -m1 -E '^[[:space:]]*ssl_certificate_key[[:space:]]' "$CONF" | awk '{print $2}' | tr -d ';' | sed 's#.*/##')
[ -n "$DOMAIN" ] && [ -n "$CERT_PEM" ] && [ -n "$CERT_KEY" ] || {
  echo "错误：从 $CONF 读不出 server_name 或 ssl_certificate / ssl_certificate_key" >&2
  exit 1
}
# 证书路径里的服务名目录必须与 conf 文件名一致：发布脚本、门禁、本脚本都按这个名字相认，
# 两处来源不同名时立即拒绝（防只改了文件名或只改了路径的半吊子改动）
cert_dir_hits=$(grep -oE '/etc/nginx/certs/[a-z0-9_-]+/' "$CONF" | sort -u)
if [ "$(printf '%s\n' "$cert_dir_hits" | grep -c .)" -ne 1 ] \
   || [ "$cert_dir_hits" != "/etc/nginx/certs/$SERVICE/" ]; then
  echo "错误：证书路径与服务名不一致——conf 文件名是 $SERVICE，证书路径实际引用 $(printf '%s\n' "$cert_dir_hits" | tr '\n' ' ')；两者必须相同" >&2
  exit 1
fi

ssh_run() { ssh -i "$SSH_KEY" -o BatchMode=yes "$REMOTE" "$@"; }

# ---- 域名 A 记录（阿里云 DNS API，凭据＝服务器上 acme.sh 的同一把 AccessKey） ----
# 幂等：没有 A 记录就加一条指向 $SERVER_HOST（TTL 600）；已指向本服务器则通过；
# 指向别处只报告、不改动（可能是故意指到别处的，不替人决定）。脚本在服务器上运行，
# AccessKey 只在服务器上读，不回传开发机。
dns_ensure() {
  ssh_run "DOMAIN=$DOMAIN TARGET_IP=$SERVER_HOST python3 -" <<'PY'
import base64, datetime, hashlib, hmac, json, os, random, sys, time
import urllib.error, urllib.parse, urllib.request

try:
    conf = open(os.path.expanduser('~/.acme.sh/account.conf')).read()
except OSError:
    sys.exit('错误：服务器上没有 ~/.acme.sh/account.conf（acme.sh 未装或未配 DNS API 凭据，见 aiplatform deploy/tls证书自动化.md）')

def pick(key):
    for line in conf.splitlines():
        line = line.strip()
        for prefix in ('SAVED_' + key + '=', key + '='):
            if line.startswith(prefix):
                return line.split('=', 1)[1].strip().strip("'").strip('"')
    return None

ak, sk = pick('Ali_Key'), pick('Ali_Secret')
if not ak or not sk:
    sys.exit('错误：account.conf 里没有 Ali_Key/Ali_Secret（dns_ali 凭据）')

domain, target = os.environ['DOMAIN'], os.environ['TARGET_IP']

def pct(s):
    return urllib.parse.quote(str(s), safe='-_.~')

def call(action, extra):
    p = {
        'AccessKeyId': ak, 'Action': action, 'Format': 'JSON',
        'SignatureMethod': 'HMAC-SHA1',
        'SignatureNonce': '%d%d' % (int(time.time() * 1000), random.randrange(10 ** 6)),
        'SignatureVersion': '1.0',
        'Timestamp': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'Version': '2015-01-09',
    }
    p.update(extra)
    q = '&'.join('%s=%s' % (pct(k), pct(v)) for k, v in sorted(p.items()))
    sts = 'GET&%s&%s' % (pct('/'), pct(q))
    sig = base64.b64encode(hmac.new((sk + '&').encode(), sts.encode(), hashlib.sha1).digest()).decode()
    try:
        with urllib.request.urlopen('https://dns.aliyuncs.com/?' + q + '&Signature=' + pct(sig), timeout=20) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        sys.exit('错误：阿里云 DNS API %s 失败（HTTP %s）：%s' % (action, e.code, e.read().decode()[:300]))

zones = [d.get('DomainName') for d in call('DescribeDomains', {}).get('Domains', {}).get('Domain', [])]
zone = next((z for z in sorted(zones, key=len, reverse=True) if domain == z or domain.endswith('.' + z)), None)
if not zone:
    sys.exit('错误：阿里云账号里没有覆盖 %s 的域名（现有：%s）' % (domain, '、'.join(zones) or '无'))
rr = domain[:-(len(zone) + 1)] if domain != zone else '@'

recs = call('DescribeSubDomainRecords', {'SubDomain': domain, 'Type': 'A'}).get('DomainRecords', {}).get('Record', [])
for r in recs:
    print('   现有 A 记录：RR=%s Value=%s TTL=%s' % (r.get('RR'), r.get('Value'), r.get('TTL')))
if any(r.get('Value') == target for r in recs):
    print('   ✓ A 记录已指向本服务器（%s），无需改动' % target)
elif recs:
    print('错误：A 记录指向别处，不自动改动——确认是故意的，或到阿里云控制台处理', file=sys.stderr)
    sys.exit(1)
else:
    res = call('AddDomainRecord', {'DomainName': zone, 'RR': rr, 'Type': 'A', 'Value': target, 'TTL': 600})
    print('   ✓ 已新增 A 记录 %s -> %s（RecordId=%s，TTL 600，一般几分钟内生效）' % (domain, target, res.get('RecordId')))
PY
}

case "$cmd" in
  issue)
    echo "首次签发：服务名 $SERVICE，域名 $DOMAIN（取自 $CONF）"
    echo "-- 先确保域名 A 记录指向本服务器（阿里云 API，凭据在服务器上 acme.sh 自己的配置里）"
    dns_ensure
    ssh_run "SERVICE=$SERVICE DOMAIN=$DOMAIN CERT_PEM=$CERT_PEM CERT_KEY=$CERT_KEY \
REMOTE_DIR=$REMOTE_DIR INFRA_DIR=$INFRA_DIR bash -s" <<'REMOTE'
set -euo pipefail
ACME="$HOME/.acme.sh/acme.sh"
[ -x "$ACME" ] || { echo "错误：服务器上没有 acme.sh（$ACME）——共享基础设施，归 infra 管（见 aiplatform deploy/tls证书自动化.md）" >&2; exit 1; }
CERT_DIR="$HOME/acme-certs/$SERVICE"
mkdir -p "$CERT_DIR"

if [ -d "$HOME/.acme.sh/${DOMAIN}_ecc" ]; then
  echo "-- 证书已签过（~/.acme.sh/${DOMAIN}_ecc 在场），跳过签发，只投放与登记"
else
  echo "-- 签发（Let's Encrypt；DNS-01 经阿里云 API，凭据在服务器上 acme.sh 自己的配置里）"
  "$ACME" --issue --server letsencrypt --dns dns_ali -d "$DOMAIN" --keylength ec-256
fi

echo "-- 生成续期钩子 ~/acme-certs/install-$SERVICE.sh（证书经门禁装进共享 nginx；conf 未装时只放证书跳过门禁）"
cat > "$HOME/acme-certs/install-$SERVICE.sh" <<HOOK
#!/usr/bin/env bash
# acme.sh 续期钩子（deploy/tls.sh issue 生成，勿手改）：证书经门禁装进共享 nginx。
set -euo pipefail
CONF="\$HOME/$REMOTE_DIR/deploy/nginx/$SERVICE.conf"
if [ ! -f "\$CONF" ]; then
  echo "tls 钩子：\$CONF 不在（还没首次发布）——证书已放好，跳过门禁安装"
  exit 0
fi
exec "\$HOME/$INFRA_DIR/install-nginx-conf.sh" $SERVICE "\$CONF" "\$HOME/acme-certs/$SERVICE"
HOOK
chmod +x "$HOME/acme-certs/install-$SERVICE.sh"

echo "-- 投放证书并登记自动续期（reloadcmd 记进 acme.sh；cron 到期自动续、续完自动装回）"
"$ACME" --install-cert -d "$DOMAIN" --ecc \
  --fullchain-file "$CERT_DIR/$CERT_PEM" \
  --key-file "$CERT_DIR/$CERT_KEY" \
  --reloadcmd "\$HOME/acme-certs/install-$SERVICE.sh"
echo "   ✓ $CERT_DIR/$CERT_PEM 与 $CERT_KEY 就位，钩子 ~/acme-certs/install-$SERVICE.sh 已登记"
REMOTE
    ;;
  renew)
    echo "立即续期：域名 $DOMAIN（服务名 $SERVICE）"
    ssh_run "SERVICE=$SERVICE DOMAIN=$DOMAIN bash -s" <<'REMOTE'
set -euo pipefail
ACME="$HOME/.acme.sh/acme.sh"
[ -x "$ACME" ] || { echo "错误：服务器上没有 acme.sh（$ACME）——共享基础设施，归 infra 管（见 aiplatform deploy/tls证书自动化.md）" >&2; exit 1; }
if [ ! -d "$HOME/.acme.sh/${DOMAIN}_ecc" ]; then
  echo "错误：还没签过 $DOMAIN 的证书——先 deploy/tls.sh issue" >&2
  exit 1
fi
echo "-- 立即续期 $DOMAIN（--force 不等续期窗口；成功后 acme.sh 自动重跑投放与钩子）"
"$ACME" --renew -d "$DOMAIN" --ecc --force
REMOTE
    ;;
  info)
    ssh_run "SERVICE=$SERVICE DOMAIN=$DOMAIN CERT_PEM=$CERT_PEM bash -s" <<'REMOTE'
set -euo pipefail
CERT_DIR="$HOME/acme-certs/$SERVICE"
echo "服务名 $SERVICE，域名 $DOMAIN，投放点 $CERT_DIR"
if [ ! -d "$CERT_DIR" ]; then
  echo "（还没有证书——首次签发：deploy/tls.sh issue）"
  exit 0
fi
# 投放点可能留有多张（从人工证书迁移后旧证不删）：全部列出，标注站点配置当前引用的那张
for pem in "$CERT_DIR"/*.pem; do
  [ -f "$pem" ] || continue
  if ! end=$(openssl x509 -enddate -noout -in "$pem" 2>/dev/null | cut -d= -f2); then
    echo "  $(basename "$pem")（不是证书，跳过）"
    continue
  fi
  subject=$(openssl x509 -subject -noout -in "$pem" 2>/dev/null | sed -E 's/^subject=CN *= *//')
  end_s=$(date -d "$end" +%s)
  mark=""
  if [ "$(basename "$pem")" = "$CERT_PEM" ]; then mark="  ← 站点配置当前引用"; fi
  printf '  %s（CN=%s）\n    到期 %s，剩余 %d 天%s\n' "$(basename "$pem")" "$subject" "$end" \
    "$(( (end_s - $(date +%s)) / 86400 ))" "$mark"
done
echo "（acme.sh 按续期窗口自动续，无需人工；要立即续期：deploy/tls.sh renew）"
REMOTE
    ;;
  dns)
    echo "域名解析：$DOMAIN（A 记录应指向 $SERVER_HOST）"
    dns_ensure
    ;;
esac
