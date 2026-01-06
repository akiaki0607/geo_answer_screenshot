import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import config from './config.js';

let browser = null;
let context = null;
let page = null;

/**
 * 初始化浏览器
 */
export async function initBrowser() {
  if (browser) {
    console.log('浏览器已启动');
    return;
  }

  try {
    console.log('正在启动浏览器...');
    browser = await chromium.launch({
      headless: true
    });

    context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
    });

    page = await context.newPage();
    console.log('✓ 浏览器启动成功');
  } catch (error) {
    console.error('浏览器启动失败:', error.message);
    throw error;
  }
}

/**
 * 关闭浏览器
 */
export async function closeBrowser() {
  try {
    if (page) await page.close();
    if (context) await context.close();
    if (browser) await browser.close();

    browser = null;
    context = null;
    page = null;

    console.log('✓ 浏览器已关闭');
  } catch (error) {
    console.error('关闭浏览器失败:', error.message);
  }
}

/**
 * 生成截图文件名
 * @param {number} excelId - Excel中的ID
 * @returns {string} 文件名
 */
function generateScreenshotFilename(excelId) {
  const timestamp = Date.now();
  return `screenshot_${excelId}_${timestamp}.png`;
}

/**
 * 捕获页面截图
 * @param {Object} record - 记录对象
 * @returns {Promise<Object>} 截图结果
 */
export async function captureScreenshot(record) {
  const startTime = Date.now();

  try {
    // 确保浏览器已启动
    if (!page) {
      await initBrowser();
    }

    console.log(`[${record.excel_id}] 正在访问: ${record.dialogue_link}`);

    // 导航到URL
    await page.goto(record.dialogue_link, {
      waitUntil: 'networkidle',
      timeout: 30000
    });

    // 等待页面加载
    console.log(`[${record.excel_id}] 等待页面加载...`);
    await page.waitForTimeout(config.screenshot.waitTime);

    // 生成文件名和路径
    const filename = generateScreenshotFilename(record.excel_id);
    const filepath = path.join(config.screenshot.savePath, filename);

    // 确保保存目录存在
    if (!fs.existsSync(config.screenshot.savePath)) {
      fs.mkdirSync(config.screenshot.savePath, { recursive: true });
    }

    // 截图
    console.log(`[${record.excel_id}] 正在截图...`);
    await page.screenshot({
      path: filepath,
      fullPage: config.screenshot.fullPage,
      type: config.screenshot.format
    });

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`[${record.excel_id}] ✓ 截图成功 (${duration}秒)`);

    return {
      success: true,
      filepath: filepath,
      filename: filename,
      duration: duration,
      error: null
    };

  } catch (error) {
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.error(`[${record.excel_id}] ✗ 截图失败 (${duration}秒):`, error.message);

    return {
      success: false,
      filepath: null,
      filename: null,
      duration: duration,
      error: error.message
    };
  }
}

/**
 * 批量捕获截图
 * @param {Array} records - 记录列表
 * @param {Function} progressCallback - 进度回调函数
 * @returns {Promise<Array>} 截图结果列表
 */
export async function captureMultipleScreenshots(records, progressCallback) {
  const results = [];

  // 启动浏览器
  await initBrowser();

  console.log(`\n开始批量截图，共 ${records.length} 个链接\n`);

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    console.log(`\n进度: [${i + 1}/${records.length}]`);

    const result = await captureScreenshot(record);
    results.push({
      ...record,
      screenshotResult: result
    });

    // 调用进度回调
    if (progressCallback) {
      progressCallback({
        current: i + 1,
        total: records.length,
        record: record,
        result: result
      });
    }

    // 添加短暂延迟，避免请求过快
    if (i < records.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  // 关闭浏览器
  await closeBrowser();

  // 统计结果
  const successCount = results.filter(r => r.screenshotResult.success).length;
  const failCount = results.filter(r => !r.screenshotResult.success).length;

  console.log('\n=== 截图任务完成 ===');
  console.log(`总数: ${results.length}`);
  console.log(`成功: ${successCount}`);
  console.log(`失败: ${failCount}`);
  console.log('====================\n');

  return results;
}

export default {
  initBrowser,
  closeBrowser,
  captureScreenshot,
  captureMultipleScreenshots
};
