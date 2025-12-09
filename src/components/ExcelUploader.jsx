import * as XLSX from 'xlsx';
import { FileSpreadsheet, Upload, AlertCircle } from 'lucide-react';
import React, { useCallback, useState } from 'react';
import { AlertDescription, Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
const ExcelUploader = ({ onFileUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const processFile = useCallback(async (file) => {
    if (!file) return;

    // 验证文件类型
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      '.xlsx',
      '.xls'
    ];
    
    const isValidType = validTypes.some(type => 
      file.type === type || file.name.toLowerCase().endsWith(type)
    );

    if (!isValidType) {
      setError('请上传有效的 Excel 文件 (.xlsx 或 .xls)');
      return;
    }

    // 验证文件大小 (100MB)
    if (file.size > 100 * 1024 * 1024) {
      setError('文件大小不能超过 100MB');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      
      // 获取第一个工作表
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      // 转换为 JSON 格式
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
        header: 1,
        defval: '',
        raw: false
      });

      // 过滤空行
      const filteredData = jsonData.filter(row => 
        row.some(cell => cell !== null && cell !== undefined && cell !== '')
      );

      // 转换为对象数组格式，便于处理
      const headers = filteredData[0] || [];
      const dataRows = filteredData.slice(1).map((row, index) => {
        const rowObj = { __rowIndex: index };
        headers.forEach((header, colIndex) => {
          rowObj[header || `列${colIndex + 1}`] = row[colIndex] || '';
        });
        return rowObj;
      });

      onFileUpload(dataRows, file.name);
    } catch (err) {
      console.error('文件解析错误:', err);
      setError('文件解析失败，请确保文件格式正确');
    } finally {
      setIsLoading(false);
    }
  }, [onFileUpload]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      processFile(files[0]);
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

  const handleFileSelect = useCallback((e) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  }, [processFile]);

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className={`
          border border-dashed rounded-lg p-8 text-center transition-all duration-200
          ${isDragging 
            ? 'border-gray-300 bg-gray-50' 
            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
          }
          ${isLoading ? 'opacity-50 pointer-events-none' : ''}
        `}
        style={{
          borderWidth: '1px',
          borderStyle: 'dashed'
        }}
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
              拖拽文件到此处，或点击选择文件
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="default"
              disabled={isLoading}
              onClick={() => document.getElementById('file-input')?.click()}
              className="flex items-center gap-2 bg-gray-900 hover:bg-gray-800 text-white"
            >
              <Upload className="h-4 w-4" />
              选择文件
            </Button>
          </div>

          <p className="text-sm text-gray-500">
            支持 .xlsx 和 .xls 格式，最大 100MB
          </p>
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
