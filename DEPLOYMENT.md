
# Excel数据解析处理器 - 部署指南

## 项目简介

这是一个功能强大的纯前端 Excel 数据解析处理工具，支持：
- Excel 文件上传和解析
- 数据预览和在线编辑
- 数据筛选和范围选择
- 智能键值对解析和关键字提取
- 列批量编辑功能
- 数据导出功能

## 核心功能特性

### 📊 数据处理能力
- **文件支持**：支持 .xlsx 和 .xls 格式，最大 10MB
- **大数据处理**：支持大文件本地处理，分批处理避免界面卡死
- **实时编辑**：单击查看详情，双击编辑内容和列名
- **范围选择**：灵活的行列范围选择，支持快速预设

### 🔍 智能数据提取
- **键值对解析**：自动识别 `{键:值}` 格式数据，支持嵌套花括号
- **关键字提取**：按行关键字筛选，支持精确空格匹配
- **分列模式**：可将键值对分别提取到独立列中
- **格式选项**：支持保留花括号、仅提取值等多种格式

### ⚡ 批量编辑功能
- **列批量编辑**：点击表头进行整列批量操作
- **前后缀添加**：为整列数据添加统一的前缀或后缀
- **批量替换**：支持精确字符串替换，包括换行符处理
- **实时预览**：编辑前可预览效果，确保操作准确

### 🎛️ 数据筛选与导出
- **多条件筛选**：支持空值、包含、正则等多种筛选条件
- **列显示控制**：灵活控制哪些列显示或隐藏
- **智能导出**：支持当前显示数据和全部数据导出
- **大数据优化**：大数据量导出时自动分批处理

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

## 使用指南

### 基础操作
1. **文件上传**：拖拽或点击上传 Excel 文件
2. **数据预览**：自动显示数据表格，支持横向滚动
3. **单元格编辑**：单击查看详情，双击编辑内容
4. **列名编辑**：在预览对话框中双击列名进行编辑

### 高级功能

#### 键值对解析
1. 点击包含 `{键:值}` 格式的单元格
2. 系统自动解析出所有键值对
3. 选择需要提取的键值对
4. 选择提取模式（合并或分列）
5. 设置格式选项（保留花括号、仅提取值等）
6. 应用到整列

#### 列批量编辑
1. 点击表头进入批量编辑模式
2. 选择操作类型：
   - **添加前后缀**：为整列添加统一前缀或后缀
   - **批量替换**：精确替换指定字符串
3. 预览效果确认无误后应用

#### 数据筛选
1. 展开"数据筛选"面板
2. 添加筛选条件（支持多条件组合）
3. 实时查看筛选结果
4. 可配合导出功能使用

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

## 性能优化

### 数据处理优化
- **虚拟滚动**：支持大数据集的流畅显示
- **分批处理**：避免大量数据操作时界面卡死
- **懒加载**：按需加载和渲染数据
- **内存管理**：及时清理不需要的数据

### 用户体验优化
- **实时预览**：所有操作都有预览功能
- **进度提示**：大数据量操作显示进度条
- **错误处理**：友好的错误提示和恢复机制
- **响应式设计**：适配各种屏幕尺寸

## 浏览器兼容性
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## 故障排除

### 常见问题

1. **文件上传失败**
   - 检查文件格式是否为 .xlsx 或 .xls
   - 确认文件大小不超过 10MB
   - 检查文件是否损坏

2. **键值对解析失败**
   - 确认数据格式为 `{键:值}` 
   - 检查花括号是否配对
   - 尝试手动修正格式后重新解析

3. **页面空白或加载缓慢**
   - 检查浏览器控制台错误信息
   - 确认所有静态资源路径正确
   - 清除浏览器缓存后重试

4. **大文件处理卡顿**
   - 使用范围选择功能减少显示数据量
   - 利用筛选功能过滤不需要的数据
   - 考虑分批处理大文件

### 性能调优建议

1. **文件大小控制**
   - 建议单个文件不超过 50MB
   - 超过 10000 行数据时会自动分批处理

2. **内存使用优化**
   - 及时清理不需要的数据
   - 使用范围选择减少渲染数据量
   - 关闭不需要的列显示

3. **操作效率提升**
   - 使用批量编辑功能处理重复操作
   - 利用筛选功能快速定位目标数据
   - 合理使用预览功能避免错误操作

## 数据安全

### 隐私保护
- **本地处理**：所有数据处理都在客户端进行
- **无服务器传输**：不会上传任何数据到服务器
- **内存清理**：页面关闭时自动清理所有数据

### 数据完整性
- **自动备份**：编辑操作支持撤销
- **格式验证**：自动检查数据格式完整性
- **错误恢复**：操作失败时保持原始数据不变

## 更新日志

### v2.0.0 (最新版本)
- ✨ 新增列批量编辑功能
- ✨ 改进键值对解析算法，支持嵌套花括号
- ✨ 新增分列提取模式
- ✨ 优化大数据量处理性能
- 🐛 修复多个已知问题
- 💄 改进用户界面和交互体验

### v1.0.0
- 🎉 初始版本发布
- 📊 基础 Excel 文件处理功能
- 🔍 数据预览和编辑功能
- 📤 数据导出功能

## 许可证

MIT License - 可自由使用、修改和分发。

## 技术支持

如果您在使用过程中遇到问题，请：
1. 查看本文档的故障排除部分
2. 检查浏览器控制台的错误信息
3. 确认文件格式和数据结构是否正确
4. 尝试使用较小的测试文件验证功能

---

**注意**：本工具专为提高数据处理效率而设计，建议在处理重要数据前先用测试文件验证功能。

