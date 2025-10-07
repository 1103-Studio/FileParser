// 设置PDF.js所需的polyfills
import { createCanvas, loadImage, ImageData } from 'canvas';
import DOMMatrix from 'dommatrix';
import { ReadableStream, WritableStream, TransformStream } from 'web-streams-polyfill';

// 添加process.getBuiltinModule polyfill（用于officeparser兼容性）
if (!process.getBuiltinModule) {
  process.getBuiltinModule = function(name) {
    try {
      return require(name);
    } catch (e) {
      return null;
    }
  };
}

// 设置全局Canvas相关API
global.ImageData = ImageData;
global.DOMMatrix = DOMMatrix;
global.Path2D = createCanvas.Path2D || class Path2DPolyfill {
  constructor(path) {
    this.commands = [];
    if (path) {
      this.commands.push(['moveTo', 0, 0]);
    }
  }
  
  moveTo(x, y) {
    this.commands.push(['moveTo', x, y]);
  }
  
  lineTo(x, y) {
    this.commands.push(['lineTo', x, y]);
  }
  
  closePath() {
    this.commands.push(['closePath']);
  }
};

// 设置Web Streams API
global.ReadableStream = ReadableStream;
global.WritableStream = WritableStream;
global.TransformStream = TransformStream;

// 设置基本的DOM环境
global.window = {
  devicePixelRatio: 1,
  addEventListener: () => {},
  removeEventListener: () => {}
};

global.document = {
  createElement: (tagName) => {
    if (tagName === 'canvas') {
      return {
        width: 0,
        height: 0,
        getContext: (type) => {
          if (type === '2d') {
            const canvas = createCanvas(0, 0);
            return canvas.getContext('2d');
          }
          return null;
        }
      };
    }
    return {};
  }
};

Object.defineProperty(global, 'navigator', {
  value: {
    userAgent: 'Node.js'
  },
  writable: true,
  configurable: true
});

import express from 'express';
import multer from 'multer';
import cors from 'cors';
import { parseOfficeAsync } from 'officeparser';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4000;

// 简单的内存任务管理（生产可替换为Redis等持久化）
const jobs = new Map(); // jobId -> { status, bytes, filename, mimetype, config, text, error, createdAt, updatedAt }
const sseClients = new Map(); // jobId -> Set<res>

function createJob() {
  const jobId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const job = { status: 'pending', createdAt: Date.now(), updatedAt: Date.now() };
  jobs.set(jobId, job);
  return { jobId, job };
}

function updateJob(jobId, partial) {
  const job = jobs.get(jobId);
  if (!job) return;
  Object.assign(job, partial, { updatedAt: Date.now() });
  emitSse(jobId, { type: 'update', job: sanitizeJob(jobId) });
}

function sanitizeJob(jobId) {
  const { text, error, ...rest } = jobs.get(jobId) || {};
  // 为了初始状态轻量，事件里不回传大文本；结果查询接口返回全文
  return { id: jobId, ...rest };
}

function emitSse(jobId, data) {
  const set = sseClients.get(jobId);
  if (!set) return;
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  for (const res of set) {
    try { res.write(payload); } catch (_) {}
  }
}

// 配置 CORS
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));

app.use(express.json());

// 配置 multer 用于文件上传
const upload = multer({
  storage: multer.diskStorage({
    destination: 'uploads/',
    filename: (req, file, cb) => {
      // 生成唯一文件名
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, file.fieldname + '-' + uniqueSuffix);
    }
  }),
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB 限制
  },
  fileFilter: (req, file, cb) => {
    // 支持的文件类型
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
      'application/vnd.openxmlformats-officedocument.presentationml.presentation', // pptx
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // xlsx
      'application/vnd.oasis.opendocument.text', // odt
      'application/vnd.oasis.opendocument.presentation', // odp
      'application/vnd.oasis.opendocument.spreadsheet', // ods
      'application/msword', // doc
      'application/vnd.ms-powerpoint', // ppt
      'application/vnd.ms-excel', // xls
      'text/plain',
      'text/markdown',
      'application/rtf',
      'text/html'
    ];
    
    const allowedExts = [
      '.pdf', '.docx', '.pptx', '.xlsx',
      '.odt', '.odp', '.ods',
      '.doc', '.ppt', '.xls',
      '.txt', '.md', '.rtf', '.html'
    ];
    
    const ext = path.extname(file.originalname).toLowerCase();
    
    if (allowedMimes.includes(file.mimetype) || allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件类型'));
    }
  }
});

// 健康检查端点
app.get('/health', (req, res) => {
  const uptime = process.uptime();
  const memUsage = process.memoryUsage();
  
  console.log(`💚 健康检查 - 运行时间: ${Math.floor(uptime)}秒, 内存: ${(memUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`);
  
  res.json({ 
    status: 'ok', 
    service: 'Spark Document Parser', 
    version: '1.0.0',
    uptime: Math.floor(uptime),
    memory: {
      heapUsed: `${(memUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`,
      heapTotal: `${(memUsage.heapTotal / 1024 / 1024).toFixed(2)}MB`
    }
  });
});

// 文档解析端点（支持 mode=async）
app.post('/api/parse', upload.single('file'), async (req, res) => {
  const requestId = Date.now().toString(36);
  let filePath = null;
  const isAsync = (req.query.mode === 'async');
  
  try {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🆔 请求ID: ${requestId}`);
    console.log(`⏰ 时间: ${new Date().toISOString()}`);
    console.log(`🌐 来源IP: ${req.ip}`);
    console.log(`📨 请求头: ${JSON.stringify(req.headers['content-type'])}`);
    
    // 验证文件是否上传
    if (!req.file) {
      console.log(`❌ [${requestId}] 错误: 没有上传文件`);
      return res.status(400).json({
        ok: false,
        error: '没有上传文件'
      });
    }
    
    filePath = req.file.path;
    const fileName = req.file.originalname;
    const mimeType = req.file.mimetype;
    const fileSize = req.file.size;
    
    console.log(`📄 [${requestId}] 收到文件: ${fileName}`);
    console.log(`   📏 大小: ${(fileSize / 1024).toFixed(2)} KB (${fileSize} bytes)`);
    console.log(`   📋 MIME: ${mimeType}`);
    console.log(`   💾 临时路径: ${filePath}`);

    // 根据原始扩展名重命名 multer 临时文件，避免解析器无法识别
    const ext = path.extname(fileName).toLowerCase();
    console.log(`🔍 [${requestId}] 原始扩展名: ${ext || '无'}`);

    if (ext && !filePath.endsWith(ext)) {
      const newPath = `${filePath}${ext}`;
      try {
        await fs.rename(filePath, newPath);
        console.log(`🔄 [${requestId}] 临时文件已重命名为: ${newPath}`);
        filePath = newPath;
      } catch (renameError) {
        console.error(`⚠️  [${requestId}] 重命名临时文件失败: ${renameError.message}`);
      }
    }

    // 获取配置参数
    const config = {
      newlineDelimiter: req.body.newlineDelimiter || '\n',
      ignoreNotes: req.body.ignoreNotes === 'true' || req.body.ignoreNotes === true,
      putNotesAtLast: req.body.putNotesAtLast === 'true' || req.body.putNotesAtLast === true,
      // 打开详细错误到控制台，便于定位PPTX/PDF问题
      outputErrorToConsole: true
    };

    console.log(`⚙️  [${requestId}] 解析配置:`, JSON.stringify(config));

    // 对于纯文本文件，直接读取
    const currentExt = path.extname(filePath).toLowerCase();
    console.log(`🔍 [${requestId}] 文件扩展名: ${currentExt}`);
    if (currentExt === '.pptx' || currentExt === '.ppt') {
      console.log(`📊 [${requestId}] 检测到PPT/PPTX文件，准备使用officeparser解析（异步:${isAsync}）`);
    }

    if (['.txt', '.md', '.markdown', '.html', '.htm', '.rtf'].includes(currentExt)) {
      if (isAsync) {
        const { jobId } = createJob();
        updateJob(jobId, { status: 'running', filename: fileName, mimetype: mimeType, bytes: fileSize, config: {
          newlineDelimiter: req.body.newlineDelimiter || '\n',
          ignoreNotes: req.body.ignoreNotes === 'true' || req.body.ignoreNotes === true,
          putNotesAtLast: req.body.putNotesAtLast === 'true' || req.body.putNotesAtLast === true,
          outputErrorToConsole: false
        }});
        res.json({ ok: true, mode: 'async', jobId });
        ;(async () => {
          try {
            const textContent = await fs.readFile(filePath, 'utf-8');
            await fs.unlink(filePath);
            updateJob(jobId, { status: 'succeeded', text: textContent });
          } catch (e) {
            if (filePath) { try { await fs.unlink(filePath); } catch(_){} }
            updateJob(jobId, { status: 'failed', error: e.message || '解析失败' });
          }
        })();
        return;
      }
      console.log(`📝 [${requestId}] 识别为纯文本文件，使用直接读取`);
      const textContent = await fs.readFile(filePath, 'utf-8');
      
      // 清理临时文件
      await fs.unlink(filePath);
      
      console.log(`✅ [${requestId}] 文本文件解析完成`);
      console.log(`   📊 提取文本: ${textContent.length} 字符`);
      console.log(`   📄 前100字符: ${textContent.substring(0, 100).replace(/\n/g, '\\n')}...`);
      console.log(`${'='.repeat(60)}\n`);
      
      return res.json({
        ok: true,
        bytes: fileSize,
        filename: fileName,
        mimetype: mimeType,
        config: config,
        text: textContent
      });
    }
    
    // 使用 officeparser 解析复杂文档
    console.log(`🔄 [${requestId}] 使用 officeparser 解析复杂文档...`);
    console.log(`   📁 临时文件: ${filePath}`);
    console.log(`   📋 文件类型: ${currentExt}`);
    
    // 验证文件存在
    try {
      await fs.access(filePath);
      const stats = await fs.stat(filePath);
      console.log(`✅ [${requestId}] 文件验证通过`);
      console.log(`   📊 实际大小: ${stats.size} bytes`);
    } catch (err) {
      console.error(`❌ [${requestId}] 文件不存在: ${filePath}`);
      throw new Error('临时文件不存在或无法访问');
    }
    
    if (isAsync) {
      const { jobId } = createJob();
      updateJob(jobId, { status: 'running', filename: fileName, mimetype: mimeType, bytes: fileSize, config });
      res.json({ ok: true, mode: 'async', jobId });
      ;(async () => {
        try {
          console.log(`⏳ [${requestId}](job:${jobId}) 开始解析（异步）...`);
          const startTime = Date.now();
          const parsedText = await parseOfficeAsync(filePath, config);
          const duration = Date.now() - startTime;
          await fs.unlink(filePath);
          console.log(`🧹 [${requestId}] 已清理临时文件 (job:${jobId})`);
          console.log(`✅ [${requestId}] 解析成功 (job:${jobId}) ⏱️ ${duration}ms`);
          updateJob(jobId, { status: 'succeeded', text: parsedText });
        } catch (e) {
          if (filePath) { try { await fs.unlink(filePath); } catch(_){} }
          console.error(`❌ [${requestId}] 异步解析失败 (job:${jobId}) ${e.message}`);
          updateJob(jobId, { status: 'failed', error: e.message || '解析失败' });
        }
      })();
      return;
    }

    console.log(`⏳ [${requestId}] 开始解析（这可能需要几秒钟）...`);
    const startTime = Date.now();
    const parsedText = await parseOfficeAsync(filePath, config);
    const duration = Date.now() - startTime;
    await fs.unlink(filePath);
    console.log(`🧹 [${requestId}] 已清理临时文件`);
    console.log(`✅ [${requestId}] 解析成功！`);
    console.log(`   ⏱️  耗时: ${duration}ms`);
    console.log(`   📊 提取文本: ${parsedText.length} 字符`);
    console.log(`   📄 前100字符: ${parsedText.substring(0, 100).replace(/\n/g, '\\n')}...`);
    console.log(`${'='.repeat(60)}\n`);
    res.json({ ok: true, bytes: fileSize, filename: fileName, mimetype: mimeType, config, text: parsedText });
    
  } catch (error) {
    const requestId = Date.now().toString(36);
    console.error(`\n${'!'.repeat(60)}`);
    console.error(`❌ [${requestId}] 解析失败！`);
    console.error(`   📄 文件名: ${req.file?.originalname || 'unknown'}`);
    console.error(`   📏 文件大小: ${req.file?.size || 0} bytes`);
    console.error(`   📋 MIME类型: ${req.file?.mimetype || 'unknown'}`);
    console.error(`   💾 临时路径: ${filePath || 'none'}`);
    console.error(`   🐛 错误类型: ${error.name}`);
    console.error(`   💬 错误消息: ${error.message}`);
    console.error(`   📚 堆栈信息:`);
    console.error(error.stack);
    console.error(`${'!'.repeat(60)}\n`);
    
    // 清理临时文件
    if (filePath) {
      try {
        await fs.unlink(filePath);
        console.log(`🧹 [${requestId}] 已清理临时文件`);
      } catch (e) {
        console.error(`⚠️  [${requestId}] 清理临时文件失败: ${e.message}`);
      }
    }
    
    res.status(500).json({
      ok: false,
      error: error.message || '文件解析失败',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// 结果查询
app.get('/api/result/:id', (req, res) => {
  const jobId = req.params.id;
  const job = jobs.get(jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'job not found' });
  res.json({ ok: true, id: jobId, ...job });
});

// 进度事件（SSE）
app.get('/api/events/:id', (req, res) => {
  const jobId = req.params.id;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let set = sseClients.get(jobId);
  if (!set) { set = new Set(); sseClients.set(jobId, set); }
  set.add(res);

  // 先推送一次当前状态
  if (jobs.has(jobId)) {
    res.write(`data: ${JSON.stringify({ type: 'snapshot', job: jobs.get(jobId) })}\n\n`);
  }

  req.on('close', () => {
    try {
      const s = sseClients.get(jobId);
      if (s) {
        s.delete(res);
        if (s.size === 0) sseClients.delete(jobId);
      }
    } catch (_) {}
  });
});

// 错误处理中间件
app.use((error, req, res, next) => {
  console.error(`\n${'!'.repeat(60)}`);
  console.error('⚠️  服务器中间件捕获错误');
  console.error(`   🐛 错误类型: ${error.name}`);
  console.error(`   💬 错误消息: ${error.message}`);
  console.error(`${'!'.repeat(60)}\n`);
  
  if (error instanceof multer.MulterError) {
    console.error(`📤 Multer错误: ${error.code}`);
    
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        ok: false,
        error: '文件太大，最大支持 50MB'
      });
    }
    return res.status(400).json({
      ok: false,
      error: `文件上传错误: ${error.message}`
    });
  }
  
  res.status(500).json({
    ok: false,
    error: error.message || '服务器内部错误'
  });
});

// 404 处理
app.use((req, res) => {
  console.log(`⚠️  404 - 未找到端点: ${req.method} ${req.path}`);
  res.status(404).json({
    ok: false,
    error: '端点不存在',
    path: req.path,
    method: req.method
  });
});

// 启动服务器
app.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔═══════════════════════════════════════════════════╗
║  🚀 Spark Document Parser Service                ║
║  📡 Server running on: http://0.0.0.0:${PORT}      ║
║  🌍 External URL: https://parser.spark-ai.top    ║
║  📄 API Endpoint: /api/parse                     ║
║  ❤️  Health Check: /health                       ║
╚═══════════════════════════════════════════════════╝
  `);
  
  console.log('✨ 支持的文件格式:');
  console.log('   - PDF (.pdf)');
  console.log('   - Word (.docx, .doc)');
  console.log('   - PowerPoint (.pptx, .ppt)');
  console.log('   - Excel (.xlsx, .xls)');
  console.log('   - OpenDocument (.odt, .odp, .ods)');
  console.log('   - 文本文件 (.txt, .md, .html, .rtf)');
  console.log('');
  console.log('📊 日志级别: 详细模式');
  console.log('🔍 每个请求都会显示完整的处理过程');
  console.log('');
  console.log('⏳ 等待请求...\n');
});

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('\n👋 收到 SIGTERM 信号，正在关闭服务器...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\n👋 收到 SIGINT 信号，正在关闭服务器...');
  process.exit(0);
});
