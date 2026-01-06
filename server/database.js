import mysql from 'mysql2/promise';
import config from './config.js';

// 创建连接池
const pool = mysql.createPool(config.mysql);

/**
 * 测试数据库连接
 */
export async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✓ MySQL数据库连接成功');
    connection.release();
    return true;
  } catch (error) {
    console.error('✗ MySQL数据库连接失败:', error.message);
    throw error;
  }
}

/**
 * 插入截图记录
 */
export async function insertScreenshot(data) {
  const {
    excel_id,
    customer_name,
    ai_platform,
    question,
    dialogue_link,
    local_path,
    cos_url,
    status,
    error_message
  } = data;

  const sql = `
    INSERT INTO screenshots
    (excel_id, customer_name, ai_platform, question, dialogue_link, local_path, cos_url, status, error_message)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  // 将undefined转换为null
  const values = [
    excel_id ?? null,
    customer_name ?? null,
    ai_platform ?? null,
    question ?? null,
    dialogue_link ?? null,
    local_path ?? null,
    cos_url ?? null,
    status ?? 'pending',
    error_message ?? null
  ];

  try {
    const [result] = await pool.execute(sql, values);
    return result.insertId;
  } catch (error) {
    console.error('插入数据库失败:', error.message);
    throw error;
  }
}

/**
 * 更新截图记录
 */
export async function updateScreenshot(id, data) {
  const fields = [];
  const values = [];

  // 动态构建更新字段，将undefined转换为null
  if (data.local_path !== undefined) {
    fields.push('local_path = ?');
    values.push(data.local_path ?? null);
  }
  if (data.cos_url !== undefined) {
    fields.push('cos_url = ?');
    values.push(data.cos_url ?? null);
  }
  if (data.status !== undefined) {
    fields.push('status = ?');
    values.push(data.status ?? 'pending');
  }
  if (data.error_message !== undefined) {
    fields.push('error_message = ?');
    values.push(data.error_message ?? null);
  }

  if (fields.length === 0) {
    return;
  }

  values.push(id);
  const sql = `UPDATE screenshots SET ${fields.join(', ')} WHERE id = ?`;

  try {
    await pool.execute(sql, values);
  } catch (error) {
    console.error('更新数据库失败:', error.message);
    throw error;
  }
}

/**
 * 查询所有截图记录
 */
export async function getAllScreenshots(limit = 1000, offset = 0) {
  // 使用query代替execute，因为LIMIT/OFFSET可能在某些MySQL版本中有兼容性问题
  const sql = `
    SELECT * FROM screenshots
    ORDER BY created_at DESC
    LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}
  `;

  try {
    const [rows] = await pool.query(sql);
    return rows;
  } catch (error) {
    console.error('查询数据库失败:', error.message);
    throw error;
  }
}

/**
 * 根据ID查询截图记录
 */
export async function getScreenshotById(id) {
  const sql = 'SELECT * FROM screenshots WHERE id = ?';

  try {
    const [rows] = await pool.execute(sql, [id]);
    return rows[0] || null;
  } catch (error) {
    console.error('查询数据库失败:', error.message);
    throw error;
  }
}

/**
 * 根据Excel ID查询截图记录
 */
export async function getScreenshotByExcelId(excelId) {
  const sql = 'SELECT * FROM screenshots WHERE excel_id = ?';

  try {
    const [rows] = await pool.execute(sql, [excelId]);
    return rows[0] || null;
  } catch (error) {
    console.error('查询数据库失败:', error.message);
    throw error;
  }
}

/**
 * 统计信息
 */
export async function getStatistics() {
  const sql = `
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as success,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
      SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) as processing,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
    FROM screenshots
  `;

  try {
    const [rows] = await pool.execute(sql);
    return rows[0];
  } catch (error) {
    console.error('查询统计信息失败:', error.message);
    throw error;
  }
}

/**
 * 清空表数据（用于测试）
 */
export async function clearAllScreenshots() {
  const sql = 'TRUNCATE TABLE screenshots';

  try {
    await pool.execute(sql);
    console.log('✓ 表数据已清空');
  } catch (error) {
    console.error('清空表数据失败:', error.message);
    throw error;
  }
}

/**
 * 关闭连接池
 */
export async function closePool() {
  await pool.end();
  console.log('✓ 数据库连接池已关闭');
}

export default {
  testConnection,
  insertScreenshot,
  updateScreenshot,
  getAllScreenshots,
  getScreenshotById,
  getScreenshotByExcelId,
  getStatistics,
  clearAllScreenshots,
  closePool
};
