#!/bin/zsh
# Finder starts double-clicked scripts outside the project directory.
set -eu
cd -- "${0:A:h}"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"

url='http://127.0.0.1:5173/'
if page=$(curl --disable --silent --noproxy '*' --max-time 2 "$url"); then
  if [[ "$page" != *'<title>无限 · '* ]]; then
    print -u2 '本机的 5173 端口正在运行其他应用。关闭占用该端口的应用后再试。'
    exit 1
  fi
  print "《无限》已在运行，地址为 $url"
  if [[ "${BROWSER:-}" != none ]]; then
    open "$url"
  fi
  exit 0
fi

if ! command -v npm >/dev/null || ! command -v node >/dev/null; then
  print -u2 '启动《无限》需要 Node.js 和 npm。'
  exit 1
fi
if [[ ! -x node_modules/.bin/vite ]]; then
  print -u2 '首次运行请在项目目录执行 npm install 安装依赖。'
  exit 1
fi
if [[ ! -s dist/index.html || ! -s dist/assets/models/traveller.glb ]]; then
  npm run build
fi

print '正在启动《无限》。游玩时请保留这个终端窗口，按 Control+C 可停止服务。'
exec npm run preview -- --host 127.0.0.1 --port 5173 --strictPort --open
