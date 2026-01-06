// API基础URL
const API_BASE = 'http://localhost:3000/api';

// 全局变量
let excelData = [];
let currentTaskId = null;
let progressInterval = null;

// DOM元素
const fileInput = document.getElementById('file-input');
const uploadBox = document.querySelector('.upload-box');
const fileInfo = document.getElementById('file-info');
const parseBtn = document.getElementById('parse-btn');
const startBtn = document.getElementById('start-btn');
const clearBtn = document.getElementById('clear-btn');

const progressSection = document.getElementById('progress-section');
const progressText = document.getElementById('progress-text');
const progressPercent = document.getElementById('progress-percent');
const progressFill = document.getElementById('progress-fill');
const statTotal = document.getElementById('stat-total');
const statSuccess = document.getElementById('stat-success');
const statFailed = document.getElementById('stat-failed');

const previewSection = document.getElementById('preview-section');
const previewBody = document.getElementById('preview-body');
const resultSection = document.getElementById('result-section');
const resultBody = document.getElementById('result-body');

const modal = document.getElementById('image-modal');
const modalClose = document.querySelector('.modal-close');
const modalImage = document.getElementById('modal-image');
const modalTitle = document.getElementById('modal-title');
const modalDetails = document.getElementById('modal-details');

// 初始化
function init() {
    console.log('✓ 系统初始化开始...');
    console.log('✓ 检测到文件输入元素:', fileInput ? '是' : '否');
    console.log('✓ 检测到上传框元素:', uploadBox ? '是' : '否');
    bindEvents();
    console.log('✓ 事件绑定完成');
    console.log('✓ 系统已就绪，可以上传文件');
}

// 绑定事件
function bindEvents() {
    // 文件选择
    fileInput.addEventListener('change', handleFileSelect);

    // 备用按钮 - 直接触发文件输入点击
    const browseBtn = document.getElementById('browse-btn');
    if (browseBtn) {
        browseBtn.addEventListener('click', () => {
            console.log('✓ 备用按钮被点击');
            fileInput.click();
        });
    }

    // 为upload-box添加额外的点击事件（备用方案）
    uploadBox.addEventListener('click', (e) => {
        console.log('✓ 上传框被点击');
        // 如果点击的不是按钮，触发文件输入
        if (e.target.id !== 'browse-btn' && !e.target.closest('#browse-btn')) {
            fileInput.click();
        }
    });

    // 拖拽上传
    uploadBox.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadBox.classList.add('dragover');
        console.log('✓ 文件拖拽中...');
    });

    uploadBox.addEventListener('dragleave', () => {
        uploadBox.classList.remove('dragover');
    });

    uploadBox.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadBox.classList.remove('dragover');
        console.log('✓ 文件已放置');

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            fileInput.files = files;
            handleFileSelect();
        }
    });

    // 按钮事件
    parseBtn.addEventListener('click', parseExcel);
    startBtn.addEventListener('click', startScreenshot);
    clearBtn.addEventListener('click', clearAll);

    // 模态框
    modalClose.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
}

// 处理文件选择
function handleFileSelect() {
    const file = fileInput.files[0];

    console.log('✓ handleFileSelect 被调用');
    console.log('  - 文件对象:', file);

    if (!file) return;

    // 检查文件类型
    const validTypes = [
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];

    if (!validTypes.includes(file.type)) {
        console.error('✗ 文件类型无效:', file.type);
        alert('请选择有效的Excel文件（.xls或.xlsx）');
        return;
    }

    console.log('✓ 文件类型有效:', file.type);

    // 显示文件信息
    fileInfo.style.display = 'block';
    fileInfo.innerHTML = `
        <strong>已选择文件:</strong> ${file.name} (${(file.size / 1024).toFixed(2)} KB)
    `;

    console.log('✓ 文件信息已显示');

    // 启用解析按钮
    parseBtn.disabled = false;
    console.log('✓ 解析按钮已启用');
}

// 解析Excel
async function parseExcel() {
    const file = fileInput.files[0];
    if (!file) return;

    parseBtn.disabled = true;
    parseBtn.textContent = '解析中...';

    try {
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer);

        // 获取第一个工作表
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        // 转换为JSON
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        if (jsonData.length === 0) {
            throw new Error('Excel文件为空');
        }

        // 处理数据
        excelData = jsonData.map((row, index) => ({
            excel_id: row['ID'] || row['id'] || index + 1,
            customer_name: row['客户名称'] || row['客户'] || '',
            ai_platform: row['AI平台'] || row['平台'] || '',
            question: row['提问问题'] || row['问题'] || '',
            dialogue_link: row['对话链接'] || row['链接'] || ''
        })).filter(record => record.dialogue_link); // 过滤无链接记录

        console.log('解析成功:', excelData);

        // 显示数据预览
        renderPreview();

        // 启用开始按钮
        startBtn.disabled = false;

        alert(`成功解析 ${excelData.length} 条数据记录`);

    } catch (error) {
        console.error('解析失败:', error);
        alert('Excel解析失败: ' + error.message);
    } finally {
        parseBtn.disabled = false;
        parseBtn.textContent = '解析Excel';
    }
}

// 渲染数据预览
function renderPreview() {
    previewBody.innerHTML = '';

    excelData.forEach(record => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${record.excel_id}</td>
            <td>${record.customer_name}</td>
            <td>${record.ai_platform}</td>
            <td>${record.question}</td>
            <td><a href="${record.dialogue_link}" target="_blank" class="link-button">查看链接</a></td>
        `;
        previewBody.appendChild(tr);
    });

    previewSection.style.display = 'block';
}

// 开始截图
async function startScreenshot() {
    if (excelData.length === 0) {
        alert('请先解析Excel文件');
        return;
    }

    if (!confirm(`确定要开始处理 ${excelData.length} 条记录吗？`)) {
        return;
    }

    startBtn.disabled = true;
    startBtn.textContent = '处理中...';

    try {
        // 上传数据
        const response = await fetch(`${API_BASE}/upload-data`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                records: excelData
            })
        });

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.message);
        }

        currentTaskId = data.taskId;

        // 显示进度
        progressSection.style.display = 'block';
        statTotal.textContent = data.total;
        progressText.textContent = '正在处理...';

        // 开始轮询进度
        startProgressPolling();

    } catch (error) {
        console.error('开始截图失败:', error);
        alert('开始截图失败: ' + error.message);
        startBtn.disabled = false;
        startBtn.textContent = '开始截图';
    }
}

// 开始轮询进度
function startProgressPolling() {
    if (progressInterval) {
        clearInterval(progressInterval);
    }

    progressInterval = setInterval(async () => {
        try {
            const response = await fetch(`${API_BASE}/progress/${currentTaskId}`);
            const data = await response.json();

            if (!data.success) {
                throw new Error(data.message);
            }

            // 更新进度
            updateProgress(data);

            // 如果完成，停止轮询并获取结果
            if (data.status === 'completed' || data.status === 'error') {
                clearInterval(progressInterval);
                await loadResults();
                startBtn.disabled = false;
                startBtn.textContent = '开始截图';
            }
        } catch (error) {
            console.error('获取进度失败:', error);
        }
    }, 2000); // 每2秒查询一次
}

// 更新进度
function updateProgress(data) {
    progressPercent.textContent = `${data.progress}%`;
    progressFill.style.width = `${data.progress}%`;
    statSuccess.textContent = data.success;
    statFailed.textContent = data.failed;

    if (data.status === 'completed') {
        progressText.textContent = '处理完成！';
    } else if (data.status === 'error') {
        progressText.textContent = '处理出错！';
    } else {
        progressText.textContent = `正在处理... (${data.completed}/${data.total})`;
    }
}

// 加载结果
async function loadResults() {
    try {
        const response = await fetch(`${API_BASE}/results/${currentTaskId}`);
        const data = await response.json();

        if (!data.success) {
            throw new Error(data.message);
        }

        renderResults(data.results);

    } catch (error) {
        console.error('加载结果失败:', error);
        alert('加载结果失败: ' + error.message);
    }
}

// 渲染结果
function renderResults(results) {
    resultBody.innerHTML = '';

    results.forEach(record => {
        const tr = document.createElement('tr');

        // 截图列 - 优先显示COS URL，其次本地路径
        let screenshotHtml = '';
        let imageUrl = null;

        if (record.status === 'success') {
            if (record.cos_url) {
                // 优先使用COS URL
                imageUrl = record.cos_url;
            } else if (record.local_path) {
                // 使用本地路径（通过/screenshots静态路由）
                const filename = record.local_path.split('/').pop();
                imageUrl = `/screenshots/${filename}`;
            }

            if (imageUrl) {
                screenshotHtml = `
                    <img src="${imageUrl}"
                         alt="截图"
                         class="screenshot-thumbnail"
                         onclick="openModal(${JSON.stringify(record).replace(/"/g, '&quot;')})">
                `;
            } else {
                screenshotHtml = '<div class="no-screenshot">无截图</div>';
            }
        } else {
            screenshotHtml = '<div class="no-screenshot">截图失败</div>';
        }

        // 状态列
        const statusClass = record.status === 'success' ? 'success' : 'failed';
        const statusText = record.status === 'success' ? '成功' : '失败';

        tr.innerHTML = `
            <td>${record.excel_id}</td>
            <td>${record.customer_name}</td>
            <td>${record.ai_platform}</td>
            <td>${record.question}</td>
            <td><a href="${record.dialogue_link}" target="_blank" class="link-button">查看链接</a></td>
            <td>${screenshotHtml}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
        `;

        resultBody.appendChild(tr);
    });

    resultSection.style.display = 'block';

    // 滚动到结果区域
    resultSection.scrollIntoView({ behavior: 'smooth' });
}

// 打开模态框
window.openModal = function(record) {
    let imageUrl = null;

    // 优先使用COS URL，否则使用本地路径
    if (record.cos_url) {
        imageUrl = record.cos_url;
    } else if (record.local_path) {
        const filename = record.local_path.split('/').pop();
        imageUrl = `/screenshots/${filename}`;
    }

    if (!imageUrl) return;

    modalImage.src = imageUrl;
    modalTitle.textContent = `${record.customer_name} - ${record.ai_platform}`;

    const cosUrlDisplay = record.cos_url || '未上传到COS';
    const localPathDisplay = record.local_path || '无本地文件';

    modalDetails.innerHTML = `
        <div><strong>ID:</strong> ${record.excel_id}</div>
        <div><strong>客户:</strong> ${record.customer_name}</div>
        <div><strong>平台:</strong> ${record.ai_platform}</div>
        <div><strong>状态:</strong> ${record.status}</div>
        <div style="grid-column: 1 / -1;"><strong>问题:</strong> ${record.question}</div>
        <div style="grid-column: 1 / -1;"><strong>链接:</strong> <a href="${record.dialogue_link}" target="_blank">${record.dialogue_link}</a></div>
        <div style="grid-column: 1 / -1;"><strong>本地路径:</strong> ${localPathDisplay}</div>
        <div style="grid-column: 1 / -1;"><strong>COS URL:</strong> ${cosUrlDisplay === '未上传到COS' ? cosUrlDisplay : `<a href="${cosUrlDisplay}" target="_blank">${cosUrlDisplay}</a>`}</div>
    `;

    modal.style.display = 'block';
};

// 关闭模态框
function closeModal() {
    modal.style.display = 'none';
}

// 清空所有数据
async function clearAll() {
    if (!confirm('确定要清空所有数据吗？此操作不可恢复！')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/clear-all`, {
            method: 'POST'
        });

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.message);
        }

        // 重置页面
        excelData = [];
        currentTaskId = null;
        fileInput.value = '';
        fileInfo.style.display = 'none';
        previewSection.style.display = 'none';
        resultSection.style.display = 'none';
        progressSection.style.display = 'none';
        parseBtn.disabled = true;
        startBtn.disabled = true;

        alert('所有数据已清空');

    } catch (error) {
        console.error('清空数据失败:', error);
        alert('清空数据失败: ' + error.message);
    }
}

// 页面加载完成
document.addEventListener('DOMContentLoaded', init);
