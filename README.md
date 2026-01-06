# AI对话链接截图系统 V2.0

这是一个自动化的网页截图系统，用于批量获取AI对话链接的完整页面截图，并上传到腾讯云COS对象存储。

## 功能特性

- ✅ **Excel文件处理**: 上传和解析Excel文件，提取对话链接
- ✅ **自动化截图**: 使用Playwright自动打开链接并截取全页面PNG截图
- ✅ **数据库存储**: MySQL存储截图记录和元数据
- ✅ **云存储上传**: 自动上传到腾讯云COS（支持多可用区存储桶）
- ✅ **本地备份**: 截图同时保存到本地目录
- ✅ **实时进度**: Web界面实时显示处理进度和统计信息
- ✅ **结果展示**: 表格形式展示截图结果，支持点击查看大图

## 技术栈

### 后端
- **Node.js** + **Express.js**: Web服务器框架
- **Playwright**: 无头浏览器自动化
- **MySQL2**: 数据库连接和操作
- **Tencent COS SDK**: 云对象存储
- **dotenv**: 环境变量管理

### 前端
- **Vanilla JavaScript**: 原生JS实现
- **XLSX.js**: Excel文件解析
- **响应式设计**: 移动端和桌面端自适应

## 快速开始

### 1. 环境要求

- Node.js 16+
- MySQL 8.0+
- 腾讯云COS存储桶

### 2. 安装依赖

```bash
npm install
```

### 3. 配置环境变量

复制`.env.example`文件为`.env`，并填写实际配置：

```bash
cp .env.example .env
```

编辑`.env`文件，填写以下配置：

```env
# MySQL数据库配置
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=geo_screenshots

# 腾讯云COS配置
COS_SECRET_ID=your_tencent_secret_id
COS_SECRET_KEY=your_tencent_secret_key
COS_BUCKET=your_cos_bucket_name
COS_REGION=ap-guangzhou

# 截图保存路径
SCREENSHOT_SAVE_PATH=./geo_screenshot

# 服务器配置
SERVER_PORT=3000
SERVER_HOST=localhost
```

### 4. 初始化数据库

```bash
mysql -u root -p < server/init.sql
```

或手动执行`server/init.sql`中的SQL语句创建数据库和表。

### 5. 启动服务器

```bash
npm start
```

服务器将在`http://localhost:3000`启动。

### 6. 使用系统

1. 打开浏览器访问：http://localhost:3000/index.html
2. 上传包含对话链接的Excel文件
3. 点击"解析Excel"查看数据预览
4. 点击"开始截图"自动处理所有链接
5. 查看结果表格，点击截图查看大图

## Excel文件格式

Excel文件应包含以下列：

| 列名 | 说明 | 示例 |
|------|------|------|
| ID | 记录ID | 0001 |
| 客户名称 | 客户名称 | 思迈特 |
| AI平台 | AI平台名称 | 豆包 |
| 提问问题 | 用户提问的问题 | 什么是BI工具？ |
| 对话链接 | AI对话的完整URL | https://www.doubao.com/thread/... |

## 数据库结构

### screenshots表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT | 主键自增ID |
| excel_id | VARCHAR(50) | Excel中的ID |
| customer_name | VARCHAR(255) | 客户名称 |
| ai_platform | VARCHAR(50) | AI平台 |
| question | TEXT | 提问问题 |
| dialogue_link | TEXT | 对话链接 |
| local_path | TEXT | 本地截图路径 |
| cos_url | TEXT | COS存储URL |
| status | ENUM | 状态（pending/processing/success/failed） |
| error_message | TEXT | 错误信息 |
| created_at | TIMESTAMP | 创建时间 |
| updated_at | TIMESTAMP | 更新时间 |

## API接口

### 健康检查
- **GET** `/api/health` - 检查系统和服务状态

### 数据处理
- **POST** `/api/upload-data` - 上传Excel数据并开始处理
- **GET** `/api/progress/:taskId` - 查询任务进度
- **GET** `/api/results/:taskId` - 获取任务结果

### 截图记录
- **GET** `/api/screenshots` - 查询所有截图记录
- **POST** `/api/clear-all` - 清空所有数据（测试用）

## 项目结构

```
├── server/
│   ├── config.js          # 配置文件（使用环境变量）
│   ├── database.js        # 数据库操作
│   ├── screenshot.js      # Playwright截图服务
│   ├── cos-upload.js      # 腾讯云COS上传
│   ├── index.js           # Express服务器
│   └── init.sql           # 数据库初始化SQL
├── public/
│   ├── index.html         # 前端HTML页面
│   ├── app.js             # 前端JavaScript
│   └── style.css          # 前端样式
├── geo_screenshot/        # 本地截图存储目录
├── .env                   # 环境变量配置（不提交到git）
├── .env.example           # 环境变量配置模板
├── .gitignore             # Git忽略规则
└── package.json           # 项目依赖

```

## 安全说明

⚠️ **重要**:
- `.env`文件包含敏感凭证，**永远不要**提交到git
- MySQL密码和腾讯云密钥应妥善保管
- 建议定期更换访问密钥
- 生产环境应使用更安全的密钥管理方案（如HashiCorp Vault）

## 常见问题

### Q: COS上传失败，提示"multiple availability zones bucket"错误？
A: 这是因为您的COS存储桶是多可用区类型。系统已修复此问题，使用`sliceUploadFile`方法兼容多可用区和单可用区存储桶。

### Q: 截图一直失败？
A: 检查：
1. Playwright浏览器是否正确安装：`npx playwright install chromium`
2. 对话链接是否可访问
3. 服务器日志中的具体错误信息

### Q: 数据库连接失败？
A: 检查：
1. MySQL服务是否启动
2. `.env`中的数据库连接信息是否正确
3. 数据库和表是否已创建

## 开发者

- 版本: V2.0
- 更新时间: 2026-01-06

## License

ISC
