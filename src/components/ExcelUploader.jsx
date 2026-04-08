import { FileSpreadsheet, Upload, AlertCircle } from 'lucide-react';
import React, { useCallback, useState } from 'react';
import { AlertDescription, Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { open } from '@tauri-apps/plugin-dialog';
import { invoke } from '@tauri-apps/api/core';

const ExcelUploader = ({ onFileUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');

  const processFile = useCallback(async (filePath) => {
    if (!filePath) return;

    const validExtensions = ['.xlsx', '.xls', '.csv'];
    const fileName = filePath.split(/[/\\]/).pop().toLowerCase();
    const isValidType = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValidType) {
      setError('请上传有效的 Excel 文件 (.xlsx, .xls 或 .csv)');
      return;
    }

    setIsLoading(true);
    setError('');
    setProgress(5);
    setProgressMessage('正在读取文件...');

    try {
      setProgress(30);
      setProgressMessage('正在解析数据...');

      const meta = await invoke('load_excel_file', { path: filePath });

      setProgress(80);
      setProgressMessage('数据处理完成...');

      setProgress(100);
      setProgressMessage('解析完成！');
      setIsLoading(false);
      onFileUpload(meta, meta.file_name);
    } catch (err) {
      console.error('文件处理错误:', err);
      setIsLoading(false);
      setError('文件解析失败: ' + err);
    }
  }, [onFileUpload]);

  const handleDrop = useCallback(async (e) => {
    e.preventDefault();
    setIsDragging(false);
    // 拖拽模式下使用文件选择对话框
    try {
      const filePath = await open({
        multiple: false,
        filters: [{
          name: 'Excel Files',
          extensions: ['xlsx', 'xls', 'csv']
        }]
      });
      if (filePath) processFile(filePath);
    } catch (err) {
      console.error('打开文件对话框失败:', err);
    }
  }, [processFile]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleSelectFile = useCallback(async () => {
    try {
      const filePath = await open({
        multiple: false,
        filters: [{
          name: 'Excel Files',
          extensions: ['xlsx', 'xls', 'csv']
        }]
      });
      if (filePath) processFile(filePath);
    } catch (err) {
      console.error('打开文件对话框失败:', err);
      setError('无法选择文件');
    }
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
                onClick={handleSelectFile}
                className="flex items-center gap-2 bg-gray-900 hover:bg-gray-800 text-white"
              >
                <Upload className="h-4 w-4" />
                选择文件
              </Button>
              <p className="text-sm text-gray-500">
                支持 .xlsx, .xls 和 .csv 格式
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
    </div>
  );
};

export default ExcelUploader;
