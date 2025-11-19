# Excel数据解析处理器 - 部署指南

## 项目简介

这是一个纯前端的 Excel 数据解析处理工具，支持：
- Excel 文件上传和解析
- 数据预览和在线编辑
- 数据筛选和范围选择
- 键值对解析和关键字提取
- 数据导出功能

## 技术栈

- **前端框架**: React 18
- **构建工具**: Vite
- **UI 组件**: shadcn/ui + Tailwind CSS
- **Excel 处理**: SheetJS (xlsx)
- **路由**: React Router (HashRouter)
- **图标**: Lucide React

## 本地开发

### 环境要求
- Node.js 16+ 
- npm 或 yarn

### 安装依赖
```bash
npm install
```

### 启动开发服务器
```bash
npm run dev
```

访问 http://localhost:8080

### 构建生产版本
```bash
npm run build
```

构建文件将输出到 `dist` 目录。

## 部署选项

### 1. 静态网站托管服务

**推荐平台：**
- **Vercel**: 零配置部署，自动 HTTPS
- **Netlify**: 拖拽部署，CDN 加速
- **GitHub Pages**: 免费托管
- **Cloudflare Pages**: 全球 CDN

**部署步骤：**
1. 运行 `npm run build` 构建项目
2. 将 `dist` 目录上传到托管平台
3. 配置域名（可选）

### 2. 自己的服务器

**Nginx 配置示例：**
```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /path/to/dist;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # 静态资源缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

**Apache 配置示例：**
```apache
<VirtualHost *:80>
    ServerName your-domain.com
    DocumentRoot /path/to/dist
    
    <Directory /path/to/dist>
        Options -Indexes
        AllowOverride All
        Require all granted
        
        # SPA 路由支持
        RewriteEngine On
        RewriteBase /
        RewriteRule ^index\.html$ - [L]
        RewriteCond %{REQUEST_FILENAME} !-f
        RewriteCond %{REQUEST_FILENAME} !-d
        RewriteRule . /index.html [L]
    </Directory>
</VirtualHost>
```

### 3. Docker 部署

**Dockerfile:**
```dockerfile
FROM nginx:alpine
COPY dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

**nginx.conf:**
```nginx
server {
    listen 80;
    location / {
        root /usr/share/nginx/html;
        index index.html index.htm;
        try_files $uri $uri/ /index.html;
    }
}
```

**构建和运行：**
```bash
docker build -t excel-processor .
docker run -p 8080:80 excel-processor
```

## 自定义配置

### 修改端口
编辑 `vite.config.js` 中的 `server.port` 配置。

### 修改基础路径
如果需要部署到子目录，修改 `vite.config.js` 中的 `base` 配置：
```javascript
export default defineConfig({
  base: '/your-subdirectory/',
  // ...
});
```

### 添加自定义 favicon
将您的 favicon.png 文件放置在 `public` 目录下。

## 功能特性

### 数据安全
- 所有数据处理都在客户端进行
- 不会上传任何数据到服务器
- 支持大文件本地处理

### 浏览器兼容性
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

### 性能优化
- 虚拟滚动支持大数据集
- 分批处理避免界面卡死
- 懒加载和代码分割

## 故障排除

### 常见问题

1. **文件上传失败**
   - 检查文件格式是否为 .xlsx 或 .xls
   - 确认文件大小不超过 10MB

2. **页面空白**
   - 检查浏览器控制台错误信息
   - 确认所有静态资源路径正确

3. **路由不工作**
   - 确保服务器配置了 SPA 路由支持
   - 检查 HashRouter 配置

### 性能调优

1. **大文件处理**
   - 建议单个文件不超过 50MB
   - 超过 10000 行数据时会自动分批处理

2. **内存优化**
   - 及时清理不需要的数据
   - 使用范围选择减少渲染数据量

## 许可证

MIT License - 可自由使用、修改和分发。
