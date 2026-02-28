// Excel 解析 Web Worker
// 在独立线程中运行，避免阻塞主线程导致崩溃

importScripts('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');

const CHUNK_SIZE = 2000;

function normalizeCellValue(cell) {
  if (!cell) return '';
  if (cell.v === undefined || cell.v === null) return '';
  // 直接使用原始值，避免格式化字符串消耗额外内存
  const v = cell.v;
  if (typeof v === 'number') {
    // 检查是否是日期序列号
    if (cell.t === 'd') {
      try {
        const date = new Date(Math.round((v - 25569) * 86400 * 1000));
        return date.toLocaleDateString('zh-CN');
      } catch(e) {
        return String(v);
      }
    }
    // 普通数字：避免科学计数法
    if (Math.abs(v) >= 1e15 || (v !== 0 && Math.abs(v) < 1e-6)) {
      return String(v);
    }
    return String(v);
  }
  return String(v);
}

self.onmessage = async function(e) {
  const { arrayBuffer } = e.data;
  
  try {
    self.postMessage({ type: 'progress', progress: 5, message: '开始解析文件...' });
    
    // 使用最节省内存的选项
    const workbook = XLSX.read(new Uint8Array(arrayBuffer), {
      type: 'array',
      cellFormula: false,
      cellHTML: false,
      cellStyles: false,
      cellNF: false,
      sheetStubs: false,
      raw: true,        // 使用原始值，不生成格式化字符串，节省大量内存
      dense: true,      // 使用密集模式（数组而非对象），内存效率更高
    });
    
    self.postMessage({ type: 'progress', progress: 30, message: '文件读取完成，解析工作表...' });
    
    const firstSheetName = workbook.SheetNames?.[0];
    const worksheet = firstSheetName ? workbook.Sheets[firstSheetName] : null;
    
    if (!worksheet) {
      self.postMessage({ type: 'error', message: '文件内容为空，请检查文件' });
      return;
    }
    
    // dense 模式下，worksheet 是二维数组
    const sheetData = worksheet; // dense模式：数组的数组
    
    if (!Array.isArray(sheetData) || sheetData.length === 0) {
      self.postMessage({ type: 'error', message: '文件内容为空，请检查文件' });
      return;
    }
    
    self.postMessage({ type: 'progress', progress: 40, message: '查找有效数据范围...' });
    
    // 找到第一个非空行作为表头
    let headerRowIndex = 0;
    while (headerRowIndex < sheetData.length) {
      const row = sheetData[headerRowIndex];
      if (row && row.some(cell => cell && normalizeCellValue(cell) !== '')) {
        break;
      }
      headerRowIndex++;
    }
    
    if (headerRowIndex >= sheetData.length) {
      self.postMessage({ type: 'error', message: '文件内容为空，请检查文件' });
      return;
    }
    
    // 获取表头行
    const headerRow = sheetData[headerRowIndex] || [];
    const colCount = headerRow.length;
    
    // 确定实际列数（找到最大非空列）
    let maxCol = 0;
    for (let r = headerRowIndex; r < Math.min(headerRowIndex + 10, sheetData.length); r++) {
      const row = sheetData[r];
      if (row) maxCol = Math.max(maxCol, row.length);
    }
    
    // 生成表头
    const headers = [];
    for (let c = 0; c < maxCol; c++) {
      const cell = headerRow[c];
      const value = cell ? normalizeCellValue(cell).trim() : '';
      headers.push(value || `列${c + 1}`);
    }
    
    self.postMessage({ type: 'progress', progress: 50, message: `找到 ${headers.length} 列，开始处理数据行...` });
    
    // 分批处理数据行
    const totalDataRows = sheetData.length - headerRowIndex - 1;
    const dataRows = [];
    let processedCount = 0;
    
    for (let start = headerRowIndex + 1; start < sheetData.length; start += CHUNK_SIZE) {
      const end = Math.min(start + CHUNK_SIZE, sheetData.length);
      
      for (let r = start; r < end; r++) {
        const row = sheetData[r];
        if (!row) continue;
        
        let hasValue = false;
        const rowObj = {};
        
        for (let c = 0; c < headers.length; c++) {
          const cell = row[c];
          const value = cell ? normalizeCellValue(cell) : '';
          if (value !== '') hasValue = true;
          rowObj[headers[c]] = value;
        }
        
        if (hasValue) {
          rowObj.__rowIndex = dataRows.length;
          dataRows.push(rowObj);
          processedCount++;
        }
      }
      
      // 报告进度
      const progress = 50 + Math.round((processedCount / Math.max(totalDataRows, 1)) * 45);
      self.postMessage({ 
        type: 'progress', 
        progress: Math.min(progress, 95),
        message: `已处理 ${processedCount.toLocaleString()} 行...`
      });
      
      // 主动让出执行权（即使在 Worker 中也有助于避免内存峰值）
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    
    self.postMessage({ type: 'progress', progress: 98, message: '数据处理完成，正在传输...' });
    
    // 发送结果
    self.postMessage({ 
      type: 'complete', 
      data: dataRows,
      headers: headers,
      rowCount: dataRows.length
    });
    
  } catch (err) {
    self.postMessage({ type: 'error', message: '文件解析失败：' + (err.message || '未知错误') });
  }
};
