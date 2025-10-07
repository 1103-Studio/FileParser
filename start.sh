#!/bin/bash

# Spark Document Parser 启动脚本

echo "🚀 启动 Spark Document Parser Service..."
echo ""

# 检查 Node.js 版本
NODE_VERSION=$(node -v 2>/dev/null)
if [ $? -ne 0 ]; then
    echo "❌ 错误: 未安装 Node.js"
    echo "请访问 https://nodejs.org 下载安装"
    exit 1
fi

echo "✅ Node.js 版本: $NODE_VERSION"

# 检查依赖
if [ ! -d "node_modules" ]; then
    echo "📦 安装依赖..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ 依赖安装失败"
        exit 1
    fi
    echo "✅ 依赖安装完成"
fi

# 创建必要的目录
mkdir -p uploads
mkdir -p logs
echo "✅ 创建目录: uploads/, logs/"

# 检查uploads目录权限
if [ -w "uploads" ]; then
    echo "✅ uploads/ 目录可写"
else
    echo "⚠️  uploads/ 目录不可写，尝试修复..."
    chmod 755 uploads
fi

# 启动服务
echo ""
echo "🎯 启动服务器..."
echo ""

if command -v pm2 &> /dev/null; then
    echo "使用 PM2 启动..."
    pm2 start ecosystem.config.cjs
    pm2 save
    echo ""
    echo "✅ 服务已启动！"
    echo ""
    echo "查看状态: pm2 status"
    echo "查看日志: pm2 logs spark-parser"
    echo "停止服务: pm2 stop spark-parser"
else
    echo "使用 Node.js 直接启动..."
    echo "💡 提示: 安装 PM2 获得更好的进程管理"
    echo "   npm install -g pm2"
    echo ""
    node server.js
fi

