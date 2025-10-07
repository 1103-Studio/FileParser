# 📄 Spark Document Parser

一个基于 Node.js 的高性能文档解析服务，支持 PDF、Word、PowerPoint、Excel 等多种办公文档格式的文本提取。

## ✨ 特性

- 🚀 **高性能解析**: 基于 officeparser 库，支持多种文档格式
- ⚡ **异步处理**: 支持大文件的长时解析任务
- 📡 **实时进度**: SSE 事件流提供实时解析进度
- 🔒 **安全可靠**: 严格的文件类型验证和大小限制
- 🐳 **容器化**: 完整的 Docker 支持
- 📊 **监控完善**: 健康检查、详细日志、错误处理
- 🌐 **跨平台**: 支持多种部署方式

## 📋 支持的文件格式

| 格式 | 扩展名 | 说明 |
|------|--------|------|
| **PDF** | `.pdf` | PDF 文档 |
| **Word** | `.docx`, `.doc` | Microsoft Word 文档 |
| **PowerPoint** | `.pptx`, `.ppt` | Microsoft PowerPoint 演示文稿 |
| **Excel** | `.xlsx`, `.xls` | Microsoft Excel 电子表格 |
| **OpenDocument** | `.odt`, `.odp`, `.ods` | LibreOffice 文档 |
| **文本** | `.txt`, `.md`, `.html`, `.rtf` | 纯文本和标记文档 |

## 🚀 快速开始

### 环境要求

- **Node.js**: 18.0.0 或更高版本
- **内存**: 至少 2GB RAM
- **磁盘空间**: 至少 5GB 可用空间

### 安装依赖

```bash
# 克隆项目
git clone <repository-url>
cd officeparser

# 安装依赖
npm install
```

### 启动服务

```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

服务将在 `http://localhost:4000` 启动。

## 🐳 Docker 部署

### 使用 Docker Compose（推荐）

```bash
# 启动服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

### 手动 Docker 构建

```bash
# 构建镜像
docker build -t spark-parser .

# 运行容器
docker run -d \
  --name officeparser \
  -p 4000:4000 \
  --restart unless-stopped \
  -v $(pwd)/uploads:/app/uploads \
  spark-parser
```

## 🔧 生产环境部署

### 使用 PM2（推荐）

```bash
# 安装 PM2
npm install -g pm2

# 启动服务
pm2 start ecosystem.config.cjs

# 查看状态
pm2 status

# 查看日志
pm2 logs spark-parser

# 停止服务
pm2 stop spark-parser
```

### 服务器部署

1. **运行诊断脚本**
```bash
chmod +x diagnose-server.sh
./diagnose-server.sh
```

2. **修复环境问题**
```bash
chmod +x fix-server.sh
./fix-server.sh
```

3. **启动服务**
```bash
chmod +x start.sh
./start.sh
```

## 📡 API 端点

### 基础信息

- **基础URL**: `http://localhost:4000`
- **内容类型**: `application/json`
- **文件上传**: `multipart/form-data`

### 端点列表

#### 1. 健康检查
```http
GET /health
```

**响应示例**:
```json
{
  "status": "ok",
  "service": "Spark Document Parser",
  "version": "1.0.0",
  "uptime": 3600,
  "memory": {
    "heapUsed": "45.2MB",
    "heapTotal": "128.5MB"
  }
}
```

#### 2. 文档解析（同步）
```http
POST /api/parse
```

**请求参数**:
- `file`: 文件（必需）
- `newlineDelimiter`: 换行符（可选，默认 `\n`）
- `ignoreNotes`: 忽略注释（可选，默认 `false`）
- `putNotesAtLast`: 注释放最后（可选，默认 `false`）

**响应示例**:
```json
{
  "ok": true,
  "bytes": 1024000,
  "filename": "document.pdf",
  "mimetype": "application/pdf",
  "config": {
    "newlineDelimiter": "\n",
    "ignoreNotes": false,
    "putNotesAtLast": false
  },
  "text": "提取的文档内容..."
}
```

#### 3. 文档解析（异步）
```http
POST /api/parse?mode=async
```

**响应示例**:
```json
{
  "ok": true,
  "mode": "async",
  "jobId": "abc123def456"
}
```

#### 4. 查询解析结果
```http
GET /api/result/:jobId
```

**响应示例**:
```json
{
  "ok": true,
  "id": "abc123def456",
  "status": "succeeded",
  "filename": "document.pdf",
  "mimetype": "application/pdf",
  "bytes": 1024000,
  "text": "提取的文档内容...",
  "createdAt": 1703001600000,
  "updatedAt": 1703001605000
}
```

#### 5. 实时进度（SSE）
```http
GET /api/events/:jobId
```

**事件类型**:
- `snapshot`: 初始状态快照
- `update`: 状态更新

**事件示例**:
```
data: {"type":"update","job":{"id":"abc123def456","status":"running","filename":"document.pdf"}}

data: {"type":"update","job":{"id":"abc123def456","status":"succeeded","text":"提取的文档内容..."}}
```

## 💻 使用示例

### cURL 示例

#### 同步解析
```bash
curl -X POST http://localhost:4000/api/parse \
  -F "file=@document.pdf" \
  -F "newlineDelimiter=\n" \
  -F "ignoreNotes=false"
```

#### 异步解析
```bash
# 1. 提交解析任务
curl -X POST "http://localhost:4000/api/parse?mode=async" \
  -F "file=@document.pdf"

# 2. 查询结果
curl http://localhost:4000/api/result/abc123def456

# 3. 监听进度（SSE）
curl -N http://localhost:4000/api/events/abc123def456
```

### JavaScript 示例

```javascript
// 同步解析
async function parseDocument(file) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('newlineDelimiter', '\n');
  
  const response = await fetch('http://localhost:4000/api/parse', {
    method: 'POST',
    body: formData
  });
  
  return await response.json();
}

// 异步解析
async function parseDocumentAsync(file) {
  const formData = new FormData();
  formData.append('file', file);
  
  // 提交任务
  const response = await fetch('http://localhost:4000/api/parse?mode=async', {
    method: 'POST',
    body: formData
  });
  
  const { jobId } = await response.json();
  
  // 监听进度
  const eventSource = new EventSource(`http://localhost:4000/api/events/${jobId}`);
  
  eventSource.onmessage = (event) => {
    const data = JSON.parse(event.data);
    console.log('进度更新:', data);
    
    if (data.job.status === 'succeeded') {
      console.log('解析完成:', data.job.text);
      eventSource.close();
    }
  };
  
  return jobId;
}
```

### Python 示例

```python
import requests
import json

def parse_document(file_path):
    """同步解析文档"""
    url = "http://localhost:4000/api/parse"
    
    with open(file_path, 'rb') as f:
        files = {'file': f}
        data = {
            'newlineDelimiter': '\n',
            'ignoreNotes': 'false'
        }
        
        response = requests.post(url, files=files, data=data)
        return response.json()

def parse_document_async(file_path):
    """异步解析文档"""
    url = "http://localhost:4000/api/parse?mode=async"
    
    with open(file_path, 'rb') as f:
        files = {'file': f}
        response = requests.post(url, files=files)
        result = response.json()
        
        if result['ok']:
            job_id = result['jobId']
            print(f"任务已提交: {job_id}")
            
            # 查询结果
            result_url = f"http://localhost:4000/api/result/{job_id}"
            while True:
                result_response = requests.get(result_url)
                job_result = result_response.json()
                
                if job_result['status'] == 'succeeded':
                    return job_result['text']
                elif job_result['status'] == 'failed':
                    raise Exception(f"解析失败: {job_result.get('error', '未知错误')}")
                
                time.sleep(1)  # 等待1秒后重试
```

## ⚙️ 配置选项

### 环境变量

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `PORT` | `4000` | 服务端口 |
| `NODE_ENV` | `development` | 运行环境 |
| `NODE_OPTIONS` | - | Node.js 选项（如内存限制） |

### 解析配置

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `newlineDelimiter` | string | `\n` | 换行符 |
| `ignoreNotes` | boolean | `false` | 是否忽略注释 |
| `putNotesAtLast` | boolean | `false` | 是否将注释放在最后 |

### PM2 配置

```javascript
// ecosystem.config.cjs
module.exports = {
  apps: [{
    name: 'spark-parser',
    script: './server.js',
    instances: 2,           // 集群实例数
    exec_mode: 'cluster',   // 集群模式
    max_memory_restart: '500M',  // 内存限制
    env: {
      NODE_ENV: 'production',
      PORT: 4000
    }
  }]
};
```

## 🔍 监控和日志

### 健康检查

```bash
# 检查服务状态
curl http://localhost:4000/health

# 使用诊断脚本
./diagnose.sh
```

### 日志查看

```bash
# PM2 日志
pm2 logs spark-parser

# Docker 日志
docker-compose logs -f

# 直接运行日志
# 日志会直接输出到控制台
```

### 性能监控

```bash
# PM2 监控
pm2 monit

# 系统资源监控
pm2 show spark-parser
```

## 🐛 故障排除

### 常见问题

#### 1. Canvas 编译失败
```bash
# Ubuntu/Debian
sudo apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev

# CentOS/RHEL
sudo yum groupinstall -y "Development Tools"
sudo yum install -y cairo-devel pango-devel libjpeg-turbo-devel giflib-devel librsvg2-devel
```

#### 2. 内存不足
```bash
# 增加 Node.js 内存限制
export NODE_OPTIONS="--max-old-space-size=4096"
npm start
```

#### 3. 权限问题
```bash
# 修复文件权限
sudo chown -R $USER:$USER /path/to/project
chmod -R 755 /path/to/project
```

#### 4. 端口占用
```bash
# 检查端口使用
lsof -i :4000

# 杀死占用进程
kill -9 <PID>
```

### 诊断工具

```bash
# 运行完整诊断
./diagnose.sh

# 修复环境问题
./fix-server.sh

# 测试文件上传
./test-upload.sh
```

## 🔒 安全建议

1. **使用 HTTPS**: 生产环境建议使用 HTTPS
2. **文件大小限制**: 默认限制 50MB，可根据需要调整
3. **文件类型验证**: 严格的文件类型检查
4. **临时文件清理**: 自动清理上传的临时文件
5. **资源监控**: 定期监控内存和CPU使用情况

## 📊 性能优化

### 系统优化

```bash
# 增加文件描述符限制
echo "* soft nofile 65536" >> /etc/security/limits.conf
echo "* hard nofile 65536" >> /etc/security/limits.conf

# 优化内核参数
echo "net.core.somaxconn = 65535" >> /etc/sysctl.conf
echo "net.ipv4.tcp_max_syn_backlog = 65535" >> /etc/sysctl.conf
sysctl -p
```

### 应用优化

```bash
# 设置环境变量
export NODE_ENV=production
export NODE_OPTIONS="--max-old-space-size=4096"

# 使用 PM2 集群模式
pm2 start ecosystem.config.cjs
```

## 🤝 贡献指南

1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 📞 技术支持

如果遇到问题，请提供以下信息：

1. 操作系统版本
2. Node.js 版本
3. 错误日志
4. 系统资源使用情况

---

**Spark Document Parser** - 让文档解析变得简单高效！ 🚀
