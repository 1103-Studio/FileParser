import http from 'http';

const testFiles = [
  { name: 'test.pdf', path: './test-files/sample.pdf' },
  { name: 'test.docx', path: './test-files/sample.docx' },
  { name: 'test.txt', path: './test-files/sample.txt' }
];

console.log('🧪 测试服务器连接...\n');

// 测试健康检查
http.get('http://localhost:3000/health', (res) => {
  let data = '';
  
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('✅ 健康检查:');
    console.log(JSON.parse(data));
    console.log('');
    console.log('💡 提示：使用 cURL 或 Postman 测试文件上传');
    console.log('');
    console.log('测试命令示例:');
    console.log('curl -X POST http://localhost:3000/api/parse \\');
    console.log('  -F "file=@/path/to/your/document.pdf" \\');
    console.log('  -F "newlineDelimiter=\\n"');
    console.log('');
  });
}).on('error', (err) => {
  console.error('❌ 连接失败:', err.message);
  console.log('');
  console.log('请确保服务器正在运行:');
  console.log('  npm start');
  console.log('');
});

