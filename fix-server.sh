#!/bin/bash

echo "🔧 服务器环境修复脚本"
echo "======================"

# 检测操作系统
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS=$NAME
    VER=$VERSION_ID
else
    echo "无法检测操作系统"
    exit 1
fi

echo "检测到操作系统: $OS $VER"

# 安装系统依赖
if [[ "$OS" == *"Ubuntu"* ]] || [[ "$OS" == *"Debian"* ]]; then
    echo "📦 安装Ubuntu/Debian依赖..."
    sudo apt-get update
    sudo apt-get install -y \
        build-essential \
        libcairo2-dev \
        libpango1.0-dev \
        libjpeg-dev \
        libgif-dev \
        librsvg2-dev \
        pkg-config \
        python3 \
        python3-dev \
        python3-pip
        
elif [[ "$OS" == *"CentOS"* ]] || [[ "$OS" == *"Red Hat"* ]] || [[ "$OS" == *"Rocky"* ]]; then
    echo "📦 安装CentOS/RHEL依赖..."
    sudo yum groupinstall -y "Development Tools"
    sudo yum install -y \
        cairo-devel \
        pango-devel \
        libjpeg-turbo-devel \
        giflib-devel \
        librsvg2-devel \
        pkgconfig \
        python3 \
        python3-devel \
        python3-pip
        
else
    echo "❌ 不支持的操作系统: $OS"
    exit 1
fi

echo "✅ 系统依赖安装完成"

# 检查Node.js版本
NODE_VERSION=$(node --version 2>/dev/null | cut -d'v' -f2)
if [ -z "$NODE_VERSION" ]; then
    echo "❌ Node.js未安装，请先安装Node.js 18+"
    exit 1
fi

echo "Node.js版本: $NODE_VERSION"

# 检查Node.js版本是否满足要求
NODE_MAJOR=$(echo $NODE_VERSION | cut -d'.' -f1)
if [ "$NODE_MAJOR" -lt 18 ]; then
    echo "❌ Node.js版本过低，需要18+，当前版本: $NODE_VERSION"
    echo "请升级Node.js版本"
    exit 1
fi

echo "✅ Node.js版本检查通过"

# 清理并重新安装npm依赖
echo "🧹 清理旧的依赖..."
rm -rf node_modules package-lock.json

echo "📦 重新安装依赖..."
npm install

# 检查关键依赖是否正确安装
echo "🔍 检查关键依赖..."
if npm list canvas >/dev/null 2>&1; then
    echo "✅ canvas 安装成功"
else
    echo "❌ canvas 安装失败"
    echo "尝试手动安装canvas..."
    npm install canvas --build-from-source
fi

if npm list officeparser >/dev/null 2>&1; then
    echo "✅ officeparser 安装成功"
else
    echo "❌ officeparser 安装失败"
fi

echo ""
echo "🎉 修复完成！"
echo "现在可以尝试运行: npm start"
echo "或者构建Docker镜像: docker build -t officeparser ."
