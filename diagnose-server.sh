#!/bin/bash

echo "🔍 服务器环境诊断脚本"
echo "========================"

echo "📋 系统信息:"
echo "操作系统: $(uname -a)"
echo "架构: $(uname -m)"
echo "内存: $(free -h | grep Mem | awk '{print $2}')"
echo "磁盘空间: $(df -h / | tail -1 | awk '{print $4}')"

echo ""
echo "📦 Node.js环境:"
echo "Node.js版本: $(node --version 2>/dev/null || echo '未安装')"
echo "npm版本: $(npm --version 2>/dev/null || echo '未安装')"
echo "Python版本: $(python3 --version 2>/dev/null || echo '未安装')"

echo ""
echo "🔧 系统依赖检查:"
echo "gcc: $(which gcc 2>/dev/null || echo '未安装')"
echo "make: $(which make 2>/dev/null || echo '未安装')"
echo "pkg-config: $(which pkg-config 2>/dev/null || echo '未安装')"

echo ""
echo "📚 Canvas依赖检查:"
echo "cairo: $(pkg-config --modversion cairo 2>/dev/null || echo '未安装')"
echo "pango: $(pkg-config --modversion pango 2>/dev/null || echo '未安装')"
echo "jpeg: $(pkg-config --modversion libjpeg 2>/dev/null || echo '未安装')"

echo ""
echo "🐳 Docker环境:"
echo "Docker版本: $(docker --version 2>/dev/null || echo '未安装')"
echo "Docker Compose版本: $(docker-compose --version 2>/dev/null || echo '未安装')"

echo ""
echo "📁 项目文件检查:"
if [ -f "package.json" ]; then
    echo "✅ package.json 存在"
    echo "项目依赖:"
    cat package.json | grep -A 20 '"dependencies"' | head -10
else
    echo "❌ package.json 不存在"
fi

if [ -f "server.js" ]; then
    echo "✅ server.js 存在"
else
    echo "❌ server.js 不存在"
fi

echo ""
echo "🔍 建议的解决方案:"
echo "1. 如果是Ubuntu/Debian系统，运行:"
echo "   sudo apt-get update && sudo apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev"
echo ""
echo "2. 如果是CentOS/RHEL系统，运行:"
echo "   sudo yum groupinstall -y 'Development Tools'"
echo "   sudo yum install -y cairo-devel pango-devel libjpeg-turbo-devel giflib-devel"
echo ""
echo "3. 确保Node.js版本 >= 18.0.0"
echo "4. 运行 npm install 重新安装依赖"
echo "5. 检查服务器内存是否足够（建议至少2GB）"
