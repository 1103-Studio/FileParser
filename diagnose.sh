#!/bin/bash

echo "🔍 Spark Document Parser 诊断工具"
echo "=================================="
echo ""

# 检查 Node.js
echo "1️⃣  检查 Node.js..."
if command -v node &> /dev/null; then
    NODE_VERSION=$(node -v)
    echo "   ✅ Node.js 已安装: $NODE_VERSION"
    
    # 检查版本
    MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$MAJOR_VERSION" -ge 18 ]; then
        echo "   ✅ 版本符合要求 (>=18)"
    else
        echo "   ⚠️  版本过低，需要 >= 18.0.0"
    fi
else
    echo "   ❌ Node.js 未安装"
    echo "   请访问 https://nodejs.org 下载安装"
fi

echo ""

# 检查依赖
echo "2️⃣  检查依赖..."
if [ -d "node_modules" ]; then
    echo "   ✅ node_modules 目录存在"
    
    if [ -d "node_modules/officeparser" ]; then
        echo "   ✅ officeparser 已安装"
        PARSER_VERSION=$(npm list officeparser --depth=0 2>/dev/null | grep officeparser | cut -d'@' -f2)
        echo "   📦 版本: $PARSER_VERSION"
    else
        echo "   ❌ officeparser 未安装"
        echo "   运行: npm install"
    fi
else
    echo "   ❌ node_modules 不存在"
    echo "   运行: npm install"
fi

echo ""

# 检查目录
echo "3️⃣  检查目录..."
if [ -d "uploads" ]; then
    echo "   ✅ uploads/ 目录存在"
    if [ -w "uploads" ]; then
        echo "   ✅ uploads/ 可写"
    else
        echo "   ⚠️  uploads/ 不可写"
        echo "   运行: chmod 755 uploads"
    fi
else
    echo "   ⚠️  uploads/ 不存在"
    echo "   运行: mkdir -p uploads"
fi

echo ""

# 检查端口
echo "4️⃣  检查端口 4000..."
if lsof -i :4000 &> /dev/null; then
    echo "   ✅ 端口 4000 正在使用"
    echo "   进程信息:"
    lsof -i :4000 | grep LISTEN
else
    echo "   ⚠️  端口 4000 未被监听"
    echo "   服务可能未启动"
fi

echo ""

# 检查服务响应
echo "5️⃣  检查服务响应..."
HEALTH_RESPONSE=$(curl -s http://localhost:4000/health 2>&1)
if echo "$HEALTH_RESPONSE" | grep -q "ok"; then
    echo "   ✅ 服务响应正常"
    echo "   响应: $HEALTH_RESPONSE"
else
    echo "   ❌ 服务无响应"
    echo "   错误: $HEALTH_RESPONSE"
fi

echo ""

# 测试文件上传
echo "6️⃣  测试文件上传..."
if [ -f "test.txt" ]; then
    TEST_RESULT=$(curl -s -X POST http://localhost:4000/api/parse -F "file=@test.txt" 2>&1)
    if echo "$TEST_RESULT" | grep -q '"ok":true'; then
        echo "   ✅ 文件上传和解析正常"
        TEXT_LENGTH=$(echo "$TEST_RESULT" | grep -o '"text":"[^"]*"' | wc -c)
        echo "   📊 提取文本长度: $TEXT_LENGTH 字符"
    else
        echo "   ❌ 文件上传失败"
        echo "   响应: $TEST_RESULT"
    fi
else
    echo "   ⚠️  test.txt 不存在，跳过测试"
    echo "   运行: echo 'test' > test.txt"
fi

echo ""
echo "=================================="
echo "📋 诊断总结"
echo "=================================="

# 总结
ISSUES=0

if ! command -v node &> /dev/null; then
    echo "❌ Node.js 未安装"
    ((ISSUES++))
fi

if [ ! -d "node_modules/officeparser" ]; then
    echo "❌ officeparser 未安装"
    ((ISSUES++))
fi

if ! lsof -i :4000 &> /dev/null; then
    echo "❌ 服务未启动"
    ((ISSUES++))
fi

if ! echo "$HEALTH_RESPONSE" | grep -q "ok"; then
    echo "❌ 服务无响应"
    ((ISSUES++))
fi

if [ $ISSUES -eq 0 ]; then
    echo ""
    echo "✅ 所有检查通过！服务正常运行"
    echo ""
    echo "🎯 下一步:"
    echo "   1. 在 Xcode 中运行 Spark App（Debug 模式）"
    echo "   2. 上传一个 docx 文件测试"
    echo "   3. 查看 Xcode 控制台和后端终端日志"
    echo ""
else
    echo ""
    echo "⚠️  发现 $ISSUES 个问题"
    echo ""
    echo "🔧 快速修复:"
    echo "   1. npm install              # 安装依赖"
    echo "   2. mkdir -p uploads         # 创建目录"
    echo "   3. ./start.sh               # 启动服务"
    echo ""
fi

