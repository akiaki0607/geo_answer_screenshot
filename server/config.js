import dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

export default {
  // MySQL配置
  mysql: {
    host: process.env.MYSQL_HOST || 'localhost',
    port: parseInt(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE || 'geo_screenshots',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  },

  // 腾讯云COS配置
  cos: {
    SecretId: process.env.COS_SECRET_ID,
    SecretKey: process.env.COS_SECRET_KEY,
    Bucket: process.env.COS_BUCKET,
    Region: process.env.COS_REGION || 'ap-guangzhou'
  },

  // 截图配置
  screenshot: {
    format: 'png',
    fullPage: true,
    quality: 100,
    savePath: process.env.SCREENSHOT_SAVE_PATH || './geo_screenshot',
    waitTime: 3000 // 页面加载等待时间（毫秒）
  },

  // 服务器配置
  server: {
    port: parseInt(process.env.SERVER_PORT) || 3000,
    host: process.env.SERVER_HOST || 'localhost'
  }
};
