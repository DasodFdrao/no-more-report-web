#!/usr/bin/env bash
# Linux 快速启动「工作台（本地版）」。
set -euo pipefail

cd "$(dirname "$0")/../.."

PORT=5173
URL="http://localhost:${PORT}"
MODE="preview"
OPEN_BROWSER=1

for arg in "$@"; do
  case "$arg" in
    --dev)
      MODE="dev"
      ;;
    --no-open)
      OPEN_BROWSER=0
      ;;
    -h|--help)
      echo "用法: ./start.sh [--dev] [--no-open]"
      echo "  默认: 构建（如有变更）后预览生产产物；--dev: 启动开发服务器"
      echo "  --no-open: 不自动打开浏览器"
      exit 0
      ;;
    *)
      echo "未知参数: $arg" >&2
      exit 1
      ;;
  esac
done

if ! command -v node >/dev/null 2>&1 || ! command -v pnpm >/dev/null 2>&1; then
  echo "需要安装 Node.js >=20.19.0 与 pnpm >=11.13.0" >&2
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "首次运行，安装依赖..."
  pnpm install --frozen-lockfile
fi

# 固定端口：localStorage 按 origin 隔离，端口变化会导致看不到原有数据
if curl -fsS "${URL}" >/dev/null 2>&1; then
  echo "工作台已在 ${URL} 运行。"
  if [ "${OPEN_BROWSER}" -eq 1 ] && command -v xdg-open >/dev/null 2>&1; then
    xdg-open "${URL}"
  fi
  exit 0
fi

VITE_ARGS=(--port "${PORT}" --strictPort)
if [ "${OPEN_BROWSER}" -eq 1 ] && command -v xdg-open >/dev/null 2>&1; then
  VITE_ARGS+=(--open)
fi

if [ "${MODE}" = "preview" ]; then
  needs_build=0
  if [ ! -f dist/index.html ]; then
    needs_build=1
  elif [ -n "$(find src index.html package.json vite.config.ts -type f -newer dist/index.html -print -quit 2>/dev/null)" ]; then
    needs_build=1
  fi
  if [ "${needs_build}" -eq 1 ]; then
    echo "检测到源码变更或缺少构建产物，正在构建..."
    pnpm build
  fi
  echo "启动工作台（生产预览）: ${URL}"
  exec pnpm exec vite preview "${VITE_ARGS[@]}"
fi

echo "启动工作台（开发模式）: ${URL}"
exec pnpm exec vite "${VITE_ARGS[@]}"
