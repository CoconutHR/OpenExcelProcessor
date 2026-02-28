import { FileSpreadsheet, Upload, AlertCircle } from 'lucide-react';
import React, { useCallback, useState, useRef, useEffect } from 'react';
import { AlertDescription, Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

const MAX_FILE_SIZE = 200 * 1024 * 1024; // 200MB 上限

const ExcelUploader = ({ onFileUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const workerRef = useRef(null);

  // 组件卸载时终止 Worker
  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  const processFile = useCallback(async (file) => {
    if (!file) return;

    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ];
    const isValidType = validTypes.some(type => file.type === type) ||
      file.name.toLowerCase().endsWith('.xlsx') ||
      file.name.toLowerCase().endsWith('.xls');

    if (!isValidType) {
      setError('请上传有效的 Excel 文件 (.xlsx 或 .xls)');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError(`文件大小不能超过 ${MAX_FILE_SIZE / 1024 / 1024}MB`);
      return;
    }

    setIsLoading(true);
    setError('');
    setProgress(0);
    setProgressMessage('正在读取文件...');

    try {
      // 终止之前可能存在的 Worker
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }

      // 读取文件为 ArrayBuffer
      const arrayBuffer = await file.arrayBuffer();
      setProgress(5);
      setProgressMessage('文件读取完成，启动解析...');

      // 创建 Web Worker
      const worker = new Worker('/excel-worker.js');
      workerRef.current = worker;

      worker.onmessage = (e) => {
        const { type, progress: p, message, data, error: errMsg } = e.data;

        if (type === 'progress') {
          setProgress(p);
          setProgressMessage(message);
        } else if (type === 'complete') {
          setProgress(100);
          setProgressMessage('解析完成！');
          worker.terminate();
          workerRef.current = null;
          setIsLoading(false);
          onFileUpload(data, file.name);
        } else if (type === 'error') {
          worker.terminate();
          workerRef.current = null;
          setIsLoading(false);
          setError(errMsg || '文件解析失败，请确保文件格式正确');
        }
      };

      worker.onerror = (err) => {
        console.error('Worker 错误:', err);
        worker.terminate();
        workerRef.current = null;
        setIsLoading(false);
        // Worker 加载失败时回退到主线程解析
        setProgressMessage('正在使用备用方案解析...');
        fallbackParse(arrayBuffer, file.name);
      };

      // 将 ArrayBuffer 发送给 Worker（转移所有权，避免内存拷贝）
      worker.postMessage({ arrayBuffer }, [arrayBuffer]);

    } catch (err) {
      console.error('文件处理错误:', err);
      setIsLoading(false);
      setError('文件读取失败，请重试');
    }
  }, [onFileUpload]);

  // 回退方案：主线程解析（适用于Worker加载失败的情况）
  const fallbackParse = useCallback(async (arrayBuffer, fileName) => {
    try {
      const { read, utils } = await import('xlsx');
      setProgress(20);
      setProgressMessage('正在解析...');

      const workbook = read(new Uint8Array(arrayBuffer), {
        type: 'array',
        cellFormula: false,
        cellHTML: false,
        cellStyles: false,
        cellNF: false,
        sheetStubs: false,
        raw: true,
        dense: true,
      });

      const firstSheetName = workbook.SheetNames?.[0];
      const sheetData = firstSheetName ? workbook.Sheets[firstSheetName] : null;

      if (!Array.isArray(sheetData) || sheetData.length === 0) {
        setError('文件内容为空，请检查文件');
        setIsLoading(false);
        return;
      }

      setProgress(50);

      // 找表头
      let headerRowIndex = 0;
      while (headerRowIndex < sheetData.length) {
        const row = sheetData[headerRowIndex];
        if (row && row.some(cell => cell && cell.v !== undefined && cell.v !== null && String(cell.v).trim() !== '')) break;
        headerRowIndex++;
      }

      const headerRow = sheetData[headerRowIndex] || [];
      let maxCol = 0;
      for (let r = headerRowIndex; r < Math.min(headerRowIndex + 10, sheetData.length); r++) {
        const row = sheetData[r];
        if (row) maxCol = Math.max(maxCol, row.length);
      }

      const headers = Array.from({ length: maxCol }, (_, c) => {
        const cell = headerRow[c];
        const value = cell && cell.v !== undefined ? String(cell.v).trim() : '';
        return value || `列${c + 1}`;
      });

      const dataRows = [];
      const CHUNK = 2000;
      for (let start = headerRowIndex + 1; start < sheetData.length; start += CHUNK) {
        const end = Math.min(start + CHUNK, sheetData.length);
        for (let r = start; r < end; r++) {
          const row = sheetData[r];
          if (!row) continue;
          let hasValue = false;
          const rowObj = {};
          for (let c = 0; c < headers.length; c++) {
            const cell = row[c];
            const value = cell && cell.v !== undefined ? String(cell.v) : '';
            if (value !== '') hasValue = true;
            rowObj[headers[c]] = value;
          }
          if (hasValue) {
            rowObj.__rowIndex = dataRows.length;
            dataRows.push(rowObj);
          }
        }
        setProgress(50 + Math.round(((start - headerRowIndex) / sheetData.length) * 45));
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      setProgress(100);
      setIsLoading(false);
      onFileUpload(dataRows, fileName);
    } catch (err) {
      console.error('回退解析失败:', err);
      setError('文件解析失败，请确保文件格式正确');
      setIsLoading(false);
    }
  }, [onFileUpload]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) processFile(files[0]);
  }, [processFile]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileSelect = useCallback((e) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    // 重置 input，允许重复选择同一文件
    e.target.value = '';
  }, [processFile]);

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className={`
          border border-dashed rounded-lg p-8 text-center transition-all duration-200
          ${isDragging ? 'border-gray-300 bg-gray-50' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'}
          ${isLoading ? 'opacity-70 pointer-events-none' : ''}
        `}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <div className="flex flex-col items-center space-y-4">
          <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center">
            {isLoading ? (
              <div className="animate-spin h-8 w-8 border-2 border-gray-600 border-t-transparent rounded-full" />
            ) : (
              <FileSpreadsheet className="h-8 w-8 text-gray-600" />
            )}
          </div>

          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {isLoading ? '正在解析文件...' : '上传 Excel 文件'}
            </h3>
            <p className="text-gray-600 mb-4">
              {isLoading ? progressMessage : '拖拽文件到此处，或点击选择文件'}
            </p>
          </div>

          {isLoading && (
            <div className="w-full max-w-xs space-y-1">
              <div className="flex justify-between text-xs text-gray-500">
                <span>{progressMessage}</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}

          {!isLoading && (
            <>
              <Button
                variant="default"
                disabled={isLoading}
                onClick={() => document.getElementById('file-input')?.click()}
                className="flex items-center gap-2 bg-gray-900 hover:bg-gray-800 text-white"
              >
                <Upload className="h-4 w-4" />
                选择文件
              </Button>
              <p className="text-sm text-gray-500">
                支持 .xlsx 和 .xls 格式，最大 200MB
              </p>
            </>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mt-4 border-red-200 bg-red-50">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-red-800">{error}</AlertDescription>
        </Alert>
      )}

      <input
        id="file-input"
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileSelect}
        className="hidden"
      />
    </div>
  );
};

export default ExcelUploader;
