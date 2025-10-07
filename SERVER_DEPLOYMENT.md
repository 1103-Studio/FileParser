# 🚀 服务器部署指南

## 📋 部署前检查清单

### 1. 系统要求
- **操作系统**: Ubuntu 20.04+, CentOS 7+, Debian 10+
- **内存**: 至少 2GB RAM
- **磁盘空间**: 至少 5GB 可用空间
- **Node.js**: 版本 18.0.0 或更高
- **Docker**: 版本 20.10+ (可选)

### 2. 快速诊断
在服务器上运行诊断脚本：
```bash
chmod +x diagnose-server.sh
./diagnose-server.sh
```

## 🔧 解决方案

### 方案一：直接运行 (推荐)

1. **安装系统依赖**
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev pkg-config python3 python3-dev

# CentOS/RHEL
sudo yum groupinstall -y "Development Tools"
sudo yum install -y cairo-devel pango-devel libjpeg-turbo-devel giflib-devel librsvg2-devel pkgconfig python3 python3-devel
```

2. **运行修复脚本**
```bash
chmod +x fix-server.sh
./fix-server.sh
```

3. **启动服务**
```bash
npm start
```

### 方案二：Docker部署

1. **使用优化的Dockerfile**
```bash
docker build -f Dockerfile.server -t officeparser-server .
```

2. **运行容器**
```bash
docker run -d \
  --name officeparser \
  -p 4000:4000 \
  --restart unless-stopped \
  -v $(pwd)/uploads:/app/uploads \
  officeparser-server
```

### 方案三：PM2进程管理

1. **安装PM2**
```bash
npm install -g pm2
```

2. **创建PM2配置文件**
```json
{
  "apps": [{
    "name": "officeparser",
    "script": "server.js",
    "instances": 1,
    "exec_mode": "fork",
    "env": {
      "NODE_ENV": "production",
      "PORT": 4000
    },
    "error_file": "./logs/err.log",
    "out_file": "./logs/out.log",
    "log_file": "./logs/combined.log",
    "time": true
  }]
}
```

3. **启动服务**
```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

## 🐛 常见问题解决

### 问题1: Canvas编译失败
**错误**: `gyp ERR! build error`
**解决**: 确保安装了所有构建依赖
```bash
sudo apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
```

### 问题2: 内存不足
**错误**: `JavaScript heap out of memory`
**解决**: 增加Node.js内存限制
```bash
export NODE_OPTIONS="--max-old-space-size=4096"
npm start
```

### 问题3: 权限问题
**错误**: `EACCES: permission denied`
**解决**: 修复文件权限
```bash
sudo chown -R $USER:$USER /path/to/project
chmod -R 755 /path/to/project
```

### 问题4: Docker构建失败
**错误**: `failed to solve`
**解决**: 
1. 检查Docker版本
2. 清理Docker缓存: `docker system prune -a`
3. 使用优化的Dockerfile: `Dockerfile.server`

## 📊 性能优化

### 1. 系统优化
```bash
# 增加文件描述符限制
echo "* soft nofile 65536" >> /etc/security/limits.conf
echo "* hard nofile 65536" >> /etc/security/limits.conf

# 优化内核参数
echo "net.core.somaxconn = 65535" >> /etc/sysctl.conf
echo "net.ipv4.tcp_max_syn_backlog = 65535" >> /etc/sysctl.conf
sysctl -p
```

### 2. Node.js优化
```bash
# 设置环境变量
export NODE_ENV=production
export NODE_OPTIONS="--max-old-space-size=4096"
```

### 3. 监控和日志
```bash
# 使用PM2监控
pm2 monit

# 查看日志
pm2 logs officeparser
```

## 🔒 安全建议

1. **使用非root用户运行**
2. **配置防火墙**
3. **使用HTTPS**
4. **定期更新依赖**
5. **监控资源使用**

## 📞 技术支持

如果遇到问题，请提供以下信息：
1. 操作系统版本
2. Node.js版本
3. 错误日志
4. 系统资源使用情况
