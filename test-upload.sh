#!/bin/bash

# 测试文件上传脚本

echo "🧪 测试 Spark Document Parser Service"
echo ""

# 检查服务器是否运行
echo "1️⃣  检查服务器状态..."
HEALTH=$(curl -s http://localhost:4000/health 2>/dev/null)
if [ $? -eq 0 ]; then
    echo "✅ 服务器正在运行"
    echo "   响应: $HEALTH"
else
    echo "❌ 服务器未运行"
    echo "   请先启动: ./start.sh"
    exit 1
fi

echo ""
echo "2️⃣  准备测试文件..."

# 创建测试目录
mkdir -p test-files

# 创建测试文本文件
echo "这是一个测试文本文件。
用于测试文档解析服务。
支持中文和English。" > test-files/test.txt

echo "✅ 创建了 test.txt"

# 测试文本文件
echo ""
echo "3️⃣  测试解析文本文件..."
RESULT=$(curl -s -X POST http://localhost:4000/api/parse \
  -F "file=@test-files/test.txt" \
  -F "newlineDelimiter=\n")

if echo "$RESULT" | grep -q '"ok":true'; then
    echo "✅ 文本文件解析成功"
    echo "   响应: $(echo $RESULT | head -c 200)..."
else
    echo "❌ 文本文件解析失败"
    echo "   响应: $RESULT"
fi

echo ""
echo "4️⃣  测试说明"
echo ""
echo "如果要测试 Word/PDF 文件，请手动上传："
echo ""
echo "curl -X POST http://localhost:4000/api/parse \\"
echo "  -F \"file=@/path/to/your/document.docx\" \\"
echo "  -F \"newlineDelimiter=\\n\""
echo ""
echo "或者使用 iOS App 上传测试"
echo ""
echo "查看服务器日志以获取详细信息"
echo ""

