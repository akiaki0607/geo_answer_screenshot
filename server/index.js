import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import config from './config.js';
import * as db from './database.js';
import * as screenshot from './screenshot.js';
import * as cosUpload from './cos-upload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// 中间件
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 静态文件服务
app.use(express.static(path.join(__dirname, '../public')));

// 提供本地截图文件访问
app.use('/screenshots', express.static(config.screenshot.savePath));

// 任务状态存储（内存中）
const tasks = new Map();

/**
 * 健康检查
 */
app.get('/api/health', async (req, res) => {
  try {
    await db.testConnection();
    await cosUpload.testCOSConnection();

    res.json({
      success: true,
      message: '系统运行正常',
      services: {
        database: 'ok',
        cos: 'ok'
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: '系统异常',
      error: error.message
    });
  }
});

/**
 * 上传数据并开始处理
 * POST /api/upload-data
 * Body: { records: [{excel_id, customer_name, ai_platform, question, dialogue_link}] }
 */
app.post('/api/upload-data', async (req, res) => {
  try {
    const { records } = req.body;

    if (!records || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message: '无效的数据格式'
      });
    }

    // 生成任务ID
    const taskId = `task_${Date.now()}`;

    // 创建任务
    const task = {
      taskId,
      total: records.length,
      completed: 0,
      success: 0,
      failed: 0,
      status: 'pending',
      records: records,
      results: [],
      startTime: new Date(),
      endTime: null
    };

    tasks.set(taskId, task);

    // 异步处理任务
    processTask(taskId).catch(error => {
      console.error('任务处理失败:', error);
      task.status = 'error';
      task.error = error.message;
    });

    res.json({
      success: true,
      taskId,
      total: records.length,
      message: '任务已创建，开始处理'
    });

  } catch (error) {
    console.error('上传数据失败:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * 处理任务
 */
async function processTask(taskId) {
  const task = tasks.get(taskId);
  if (!task) {
    throw new Error('任务不存在');
  }

  task.status = 'processing';

  try {
    // 启动浏览器
    await screenshot.initBrowser();

    // 逐个处理记录
    for (let i = 0; i < task.records.length; i++) {
      const record = task.records[i];

      try {
        console.log(`\n处理记录 [${i + 1}/${task.total}]: ID=${record.excel_id}`);

        // 1. 插入数据库（状态为processing）
        const dbId = await db.insertScreenshot({
          excel_id: record.excel_id,
          customer_name: record.customer_name,
          ai_platform: record.ai_platform,
          question: record.question,
          dialogue_link: record.dialogue_link,
          status: 'processing'
        });

        // 2. 截图
        const screenshotResult = await screenshot.captureScreenshot(record);

        if (!screenshotResult.success) {
          // 截图失败
          await db.updateScreenshot(dbId, {
            status: 'failed',
            error_message: screenshotResult.error
          });

          task.failed++;
          task.results.push({
            ...record,
            dbId,
            status: 'failed',
            error: screenshotResult.error
          });

          continue;
        }

        // 3. 上传到COS
        const cosKey = cosUpload.generateCOSKey(screenshotResult.filepath);
        let cosUrl = null;

        try {
          cosUrl = await cosUpload.uploadToCOS(screenshotResult.filepath, cosKey);
        } catch (cosError) {
          console.error('COS上传失败:', cosError.message);
        }

        // 4. 更新数据库
        await db.updateScreenshot(dbId, {
          local_path: screenshotResult.filepath,
          cos_url: cosUrl,
          status: 'success'
        });

        task.success++;
        task.results.push({
          ...record,
          dbId,
          status: 'success',
          local_path: screenshotResult.filepath,
          cos_url: cosUrl
        });

      } catch (error) {
        console.error(`处理记录失败 (ID=${record.excel_id}):`, error.message);
        task.failed++;
        task.results.push({
          ...record,
          status: 'failed',
          error: error.message
        });
      }

      task.completed++;
    }

    // 关闭浏览器
    await screenshot.closeBrowser();

    task.status = 'completed';
    task.endTime = new Date();

    console.log('\n=== 任务完成 ===');
    console.log(`任务ID: ${taskId}`);
    console.log(`总数: ${task.total}`);
    console.log(`成功: ${task.success}`);
    console.log(`失败: ${task.failed}`);
    console.log('================\n');

  } catch (error) {
    task.status = 'error';
    task.error = error.message;
    throw error;
  }
}

/**
 * 查询任务进度
 * GET /api/progress/:taskId
 */
app.get('/api/progress/:taskId', (req, res) => {
  const { taskId } = req.params;
  const task = tasks.get(taskId);

  if (!task) {
    return res.status(404).json({
      success: false,
      message: '任务不存在'
    });
  }

  res.json({
    success: true,
    taskId: task.taskId,
    status: task.status,
    total: task.total,
    completed: task.completed,
    success: task.success,
    failed: task.failed,
    progress: task.total > 0 ? Math.round((task.completed / task.total) * 100) : 0,
    startTime: task.startTime,
    endTime: task.endTime
  });
});

/**
 * 查询任务结果
 * GET /api/results/:taskId
 */
app.get('/api/results/:taskId', (req, res) => {
  const { taskId } = req.params;
  const task = tasks.get(taskId);

  if (!task) {
    return res.status(404).json({
      success: false,
      message: '任务不存在'
    });
  }

  res.json({
    success: true,
    taskId: task.taskId,
    status: task.status,
    results: task.results
  });
});

/**
 * 查询所有截图记录
 * GET /api/screenshots
 */
app.get('/api/screenshots', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 1000;
    const offset = parseInt(req.query.offset) || 0;

    const screenshots = await db.getAllScreenshots(limit, offset);
    const stats = await db.getStatistics();

    res.json({
      success: true,
      data: screenshots,
      stats: stats,
      pagination: {
        limit,
        offset,
        total: stats.total
      }
    });
  } catch (error) {
    console.error('查询截图记录失败:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * 清空所有数据（用于测试）
 * POST /api/clear-all
 */
app.post('/api/clear-all', async (req, res) => {
  try {
    await db.clearAllScreenshots();
    tasks.clear();

    res.json({
      success: true,
      message: '所有数据已清空'
    });
  } catch (error) {
    console.error('清空数据失败:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// 启动服务器
async function startServer() {
  try {
    // 测试数据库连接
    await db.testConnection();

    // 测试COS连接（可选）
    try {
      await cosUpload.testCOSConnection();
    } catch (cosError) {
      console.warn('⚠️  COS连接失败（将继续运行但COS上传功能不可用）:', cosError.message);
      console.warn('提示: 请检查COS配置中的Bucket名称和Region是否正确');
    }

    // 启动服务器
    app.listen(config.server.port, () => {
      console.log('\n' + '='.repeat(60));
      console.log('  AI对话链接截图系统 V2.0');
      console.log('='.repeat(60));
      console.log(`\n✓ 服务器已启动: http://${config.server.host}:${config.server.port}`);
      console.log(`✓ 前端页面: http://${config.server.host}:${config.server.port}/index.html`);
      console.log(`✓ 数据库: ${config.mysql.database}@${config.mysql.host}`);
      console.log(`  COS存储桶: ${config.cos.Bucket}`);
      console.log('\n按 Ctrl+C 停止服务器\n');
    });
  } catch (error) {
    console.error('\n服务器启动失败:', error.message);
    process.exit(1);
  }
}

// 优雅退出
process.on('SIGINT', async () => {
  console.log('\n正在关闭服务器...');
  await screenshot.closeBrowser();
  await db.closePool();
  process.exit(0);
});

// 启动服务器
startServer();
