import COS from 'cos-nodejs-sdk-v5';
import fs from 'fs';
import path from 'path';
import config from './config.js';

// 初始化COS客户端
const cos = new COS({
  SecretId: config.cos.SecretId,
  SecretKey: config.cos.SecretKey
});

/**
 * 上传文件到COS
 * @param {string} localFilePath - 本地文件路径
 * @param {string} cosKey - COS中的Key（文件路径）
 * @returns {Promise<string>} 返回COS访问URL
 */
export async function uploadToCOS(localFilePath, cosKey) {
  return new Promise((resolve, reject) => {
    // 检查文件是否存在
    if (!fs.existsSync(localFilePath)) {
      return reject(new Error(`文件不存在: ${localFilePath}`));
    }

    console.log(`正在上传到COS: ${cosKey}`);

    // 对于多可用区存储桶，不能指定StorageClass为单可用区类型
    // 使用sliceUploadFile代替putObject以兼容多可用区和单可用区存储桶
    cos.sliceUploadFile({
      Bucket: config.cos.Bucket,
      Region: config.cos.Region,
      Key: cosKey,
      FilePath: localFilePath,
      onProgress: (progressData) => {
        const percent = Math.round(progressData.percent * 100);
        if (percent % 25 === 0 || percent === 100) {
          console.log(`  上传进度: ${percent}%`);
        }
      }
    }, (err, data) => {
      if (err) {
        console.error('COS上传失败:', err.message);
        return reject(err);
      }

      // 构建访问URL
      const url = `https://${config.cos.Bucket}.cos.${config.cos.Region}.myqcloud.com/${cosKey}`;
      console.log(`✓ COS上传成功: ${url}`);
      resolve(url);
    });
  });
}

/**
 * 批量上传文件到COS
 * @param {Array} files - 文件列表 [{localPath, cosKey}]
 * @returns {Promise<Array>} 返回URL列表
 */
export async function uploadMultipleToCOS(files) {
  const results = [];

  for (const file of files) {
    try {
      const url = await uploadToCOS(file.localPath, file.cosKey);
      results.push({
        success: true,
        localPath: file.localPath,
        cosKey: file.cosKey,
        url: url,
        error: null
      });
    } catch (error) {
      results.push({
        success: false,
        localPath: file.localPath,
        cosKey: file.cosKey,
        url: null,
        error: error.message
      });
    }
  }

  return results;
}

/**
 * 根据本地文件路径生成COS Key
 * @param {string} localFilePath - 本地文件路径
 * @returns {string} COS Key
 */
export function generateCOSKey(localFilePath) {
  const filename = path.basename(localFilePath);
  const timestamp = Date.now();
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  // 组织为: screenshots/YYYY/MM/DD/timestamp_filename.png
  return `screenshots/${year}/${month}/${day}/${timestamp}_${filename}`;
}

/**
 * 测试COS连接
 */
export async function testCOSConnection() {
  return new Promise((resolve, reject) => {
    cos.getBucket({
      Bucket: config.cos.Bucket,
      Region: config.cos.Region,
      Prefix: '',
      MaxKeys: 1
    }, (err, data) => {
      if (err) {
        console.error('✗ COS连接失败:', err.message);
        return reject(err);
      }

      console.log('✓ COS连接成功');
      resolve(true);
    });
  });
}

export default {
  uploadToCOS,
  uploadMultipleToCOS,
  generateCOSKey,
  testCOSConnection
};
