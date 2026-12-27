#!/usr/bin/env bash
# 打安卓正式包，并发布到更新服务器。用法见 docs/HANDOFF.md 的「发布安卓正式版」
#   scripts/release-android.sh build                     打包，输出到 dist/
#   scripts/release-android.sh publish                   发布 dist/ 里当前版本的包，更新说明取自更新日志
# 强制旧版本每次启动都提示：MIN_VERSION_CODE=3 scripts/release-android.sh publish ...
# 安装包已自行上传到别处：  APK_URL=https://... scripts/release-android.sh publish ...
set -euo pipefail

DISTRO=rn-android
SSH_HOST=vps1
REMOTE_DIR=/root/tt-music/release/app
# 直连服务器丢包严重，上传很慢，所以 SSH 走 Windows 上的本机代理；代理没开就直连
SSH_PROXY=${SSH_PROXY-127.0.0.1:7890}
CONNECT="C:/Program Files/Git/mingw64/bin/connect.exe"
PACKAGE=com.ttmusic.app
# 正式签名的指纹。对不上就拒绝发布：签名不同的包无法覆盖安装
CERT=6a78573db2df1a3676ba4fe823ea513545b8ccf436058602b3d15981263cb5fc

cd "$(dirname "$0")/.."
ROOT=$(git rev-parse --show-toplevel)
read -r VERSION CODE URL < <(python3 -c '
import json
e = json.load(open("app.json"))["expo"]
print(e["version"], e["android"]["versionCode"], e["extra"]["updateUrl"])')
NAME=tt-music-$VERSION-$CODE.apk
APK=$PWD/dist/$NAME

die() { echo "错误：$*" >&2; exit 1; }
# 从 C 盘启动，否则 Windows 程序会警告当前目录无法识别
rn() { (cd /mnt/c && wsl.exe -d "$DISTRO" -e bash -c "$1"); }
# 用 Windows 里的 SSH 配置和密钥
SSH_OPTIONS=(-o BatchMode=yes -o ServerAliveInterval=15)
if [ -n "$SSH_PROXY" ] && [ -x "/mnt/c/${CONNECT#C:/}" ] &&
  timeout 2 bash -c "< /dev/tcp/${SSH_PROXY/://}" 2>/dev/null; then
  SSH_OPTIONS+=(-o "ProxyCommand=\"$CONNECT\" -S $SSH_PROXY %h %p")
fi
remote() { (cd /mnt/c && /mnt/c/Windows/System32/OpenSSH/ssh.exe "${SSH_OPTIONS[@]}" "$SSH_HOST" "$1"); }
sha() { sha256sum "$1" | cut -d' ' -f1; }

# 核对包名、版本号和签名
verify() {
  local info
  info=$(rn '
    set -e; . ~/.rn-android-env.sh; t=$(mktemp); trap "rm -f $t" EXIT; cat > "$t"
    tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
    "$tools/aapt2" dump badging "$t" | head -1
    "$tools/apksigner" verify --print-certs "$t"' < "$APK" | tr -d '\r')
  grep -q "name='$PACKAGE' versionCode='$CODE' versionName='$VERSION'" <<< "$info" ||
    die "包名或版本号不对：$(head -1 <<< "$info")"
  grep -q "certificate SHA-256 digest: $CERT" <<< "$info" || die "不是正式签名，不能发布"
}

# 上传安装包。到服务器的线路慢，断了从已收到的位置接着传；传完核对 sha256 才改成正式文件名
upload() {
  local sum=$1 size got part=$NAME.${1:0:12}.part
  size=$(stat -c %s "$APK")
  # 上次已经传完，只是后面的步骤没成功
  if remote "cd $REMOTE_DIR && echo '$sum  $NAME' | sha256sum -c --status >/dev/null 2>&1" < /dev/null; then return; fi
  for _ in {1..20}; do
    got=$(remote "stat -c %s $REMOTE_DIR/$part 2>/dev/null || echo 0" < /dev/null | tr -d '\r') || { sleep 5; continue; }
    [ "$got" -lt "$size" ] || break
    echo "上传 $NAME：$((got * 100 / size))%"
    tail -c "+$((got + 1))" "$APK" | remote "cat >> $REMOTE_DIR/$part" || sleep 5
  done
  remote "cd $REMOTE_DIR && if echo '$sum  $part' | sha256sum -c --quiet; then chmod 644 $part && mv $part $NAME; else rm -f $part; exit 1; fi" < /dev/null ||
    die "上传没有完成或内容不对，请重新运行"
}

# 更新日志和版本号要一起更新，否则 App 里显示的是上一版的内容
check_changelog() {
  python3 -c 'import json, sys; log = json.load(open("src/update/changelog.json")); sys.exit(log["version"] != sys.argv[1] or not log["commits"])' "$VERSION" ||
    die "更新日志不是 $VERSION 的，请先运行 scripts/changelog.py 并提交"
}

build() {
  check_changelog
  # 只打包已提交的代码，这样每个版本都能对应到提交
  [ -z "$(git -C "$ROOT" status --porcelain -- apps/mobile packages patches package.json pnpm-lock.yaml pnpm-workspace.yaml)" ] ||
    die "有未提交的改动，请先提交"
  echo "打包 $VERSION（$CODE），提交 $(git rev-parse --short HEAD)"
  git -C "$ROOT" archive HEAD | rn 'rm -rf ~/tt-music-release && mkdir ~/tt-music-release && tar -x -C ~/tt-music-release'
  rn '
    set -e; . ~/.rn-android-env.sh; unset APP_VARIANT; export CI=1
    cd ~/tt-music-release && pnpm install --frozen-lockfile
    cd apps/mobile && npx expo prebuild -p android --no-install
    cd android && ./gradlew app:assembleRelease --no-daemon --max-workers=4 -PreactNativeArchitectures=arm64-v8a
    # Gradle 打出来的是调试签名，这里换成正式签名。密码从文件读，不出现在进程列表里
    key=~/.android-keystores/tt-music-release; tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
    "$tools/apksigner" sign --ks $key.jks --ks-key-alias tt-music-release --ks-pass file:$key.password \
      --out ~/tt-music-release/release.apk app/build/outputs/apk/release/app-release.apk' < /dev/null
  mkdir -p dist
  rn 'cat ~/tt-music-release/release.apk' < /dev/null > "$APK"
  verify
  echo "完成：$APK（$(du -h "$APK" | cut -f1)）"
}

publish() {
  check_changelog
  [ -f "$APK" ] || die "没有 $APK，请先打包"
  verify

  local online
  online=$(remote "cat $REMOTE_DIR/latest.json 2>/dev/null || echo '{}'" < /dev/null |
    python3 -c 'import json, sys; print(json.load(sys.stdin).get("versionCode", 0))')
  [ "$CODE" -gt "$online" ] || die "线上已经是 versionCode $online，请先增大 app.json 里的 versionCode"

  local sum json
  sum=$(sha "$APK")
  json=$(FILE=$NAME VERSION=$VERSION CODE=$CODE SIZE=$(stat -c %s "$APK") SUM=$sum python3 -c '
import json, os, sys
e = os.environ
info = {"versionCode": int(e["CODE"]), "version": e["VERSION"], "file": e["FILE"],
        "size": int(e["SIZE"]), "sha256": e["SUM"], "notes": [c["title"] for c in json.load(open("src/update/changelog.json"))["commits"]]}
if e.get("APK_URL"): info["url"] = e["APK_URL"]
if e.get("MIN_VERSION_CODE"): info["minVersionCode"] = int(e["MIN_VERSION_CODE"])
print(json.dumps(info, ensure_ascii=False, indent=2))')

  local apk_url=${APK_URL:-${URL%/*}/$NAME}
  [ -n "${APK_URL:-}" ] || upload "$sum"

  # 先确认安装包能从公网地址完整下载，再更新 latest.json，避免用户看到新版本却下载不了。
  # 在服务器上请求，同样会经过 Cloudflare；本机到 Cloudflare 的线路太慢
  [ "$(remote "curl -fsSL --retry 3 -m 120 '$apk_url' | sha256sum" < /dev/null | cut -d' ' -f1)" = "$sum" ] ||
    die "从 $apk_url 下载到的文件不对，latest.json 没有更新"

  remote "set -e; cd $REMOTE_DIR; cat > latest.json.tmp; chmod 644 latest.json.tmp; mv latest.json.tmp latest.json" <<< "$json"
  [ "$(curl -fsS --retry 3 -m 30 "$URL")" = "$json" ] || die "$URL 的内容不是刚发布的版本，请检查"
  echo "已发布 $VERSION（$CODE）：$URL"
}

case "${1:-}" in
  build) build ;;
  publish) publish ;;
  *) sed -n '2,7s/^# \{0,1\}//p' scripts/release-android.sh; exit 1 ;;
esac
