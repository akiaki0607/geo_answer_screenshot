-- 创建数据库
CREATE DATABASE IF NOT EXISTS geo_screenshots
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

-- 使用数据库
USE geo_screenshots;

-- 创建截图记录表
CREATE TABLE IF NOT EXISTS screenshots (
  id INT AUTO_INCREMENT PRIMARY KEY COMMENT '主键ID',
  excel_id INT COMMENT 'Excel中的ID',
  customer_name VARCHAR(255) COMMENT '客户名称',
  ai_platform VARCHAR(100) COMMENT 'AI平台',
  question TEXT COMMENT '提问问题',
  dialogue_link VARCHAR(500) COMMENT '对话链接',
  local_path VARCHAR(500) COMMENT '本地截图路径',
  cos_url VARCHAR(500) COMMENT 'COS存储URL',
  status VARCHAR(50) DEFAULT 'pending' COMMENT '状态: pending/processing/success/failed',
  error_message TEXT COMMENT '错误信息',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_excel_id (excel_id),
  INDEX idx_status (status),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='截图记录表';
