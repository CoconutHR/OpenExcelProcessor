import * as XLSX from 'xlsx';
import { FileSpreadsheet, Upload, AlertCircle } from 'lucide-react';
import React, { useCallback, useState } from 'react';
import { AlertDescription, Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

const CHUNK_SIZE = 800;

const yieldToMain = () => new Promise(resolve => setTimeout(resolve, 0));

const normalizeCellValue = (cell) => {
  if (!cell) return '';
  if (cell.w !== undefined && cell.w !== null) return String(cell.w);
  if (cell.v === undefined || cell.v === null) return '';
  return String(cell.v);
};

const ExcelUploader = ({ onFileUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const processFile = useCallback(async (file) => {
    if (!file) return;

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
      setError('请上���有效的 Excel 文件 (.xlsx 或 .xls)');
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setError('文件大小不能超过 100MB');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const arrayBuffer = await file.arrayBuffer();
      await yieldToMain();

      const workbook = XLSX.read(arrayBuffer, {
        type: 'array',
        cellFormula: false,
        cellHTML: false,
        cellStyles: false,
        cellNF: false,
        sheetStubs: false,
        raw: false,
        WTF: false,
      });

      const firstSheetName = workbook.SheetNames?.[0];
      const worksheet = firstSheetName ? workbook.Sheets[firstSheetName] : null;

      if (!worksheet || !worksheet['!ref']) {
        setError('文件内容为空，请检查文件');
        return;
      }

      const range = XLSX.utils.decode_range(worksheet['!ref']);
      const colIndexes = [];
      const colLetters = [];

      for (let c = range.s.c; c <= range.e.c; c++) {
        colIndexes.push(c);
        colLetters.push(XLSX.utils.encode_col(c));
      }

      const isRowEmpty = (rowIndex) => {
        const rowNum = rowIndex + 1;
        for (let i = 0; i < colLetters.length; i++) {
          const cell = worksheet[`${colLetters[i]}${rowNum}`];
          if (normalizeCellValue(cell) !== '') return false;
        }
        return true;
      };

      let headerRowIndex = range.s.r;
      while (headerRowIndex <= range.e.r && isRowEmpty(headerRowIndex)) {
        headerRowIndex += 1;
      }

      if (headerRowIndex > range.e.r) {
        setError('文件内容为空，请检查文件');
        return;
      }

      const headerRowNumber = headerRowIndex + 1;
      const headers = colIndexes.map((c, idx) => {
        const cell = worksheet[`${colLetters[idx]}${headerRowNumber}`];
        const value = normalizeCellValue(cell).trim();
        return value || `列${c - range.s.c + 1}`;
      });

      const dataRows = [];

      for (let start = headerRowIndex + 1; start <= range.e.r; start += CHUNK_SIZE) {
        const end = Math.min(start + CHUNK_SIZE - 1, range.e.r);

        for (let r = start; r <= end; r++) {
          const rowNum = r + 1;
          let hasValue = false;
          const rowObj = {};

          for (let i = 0; i < headers.length; i++) {
            const cell = worksheet[`${colLetters[i]}${rowNum}`];
            const value = normalizeCellValue(cell);
            if (value !== '') hasValue = true;
            rowObj[headers[i] || `列${i + 1}`] = value;
          }

          if (hasValue) {
            rowObj.__rowIndex = dataRows.length;
            dataRows.push(rowObj);
          }
        }

        if (end < range.e.r) {
          await yieldToMain();
        }
      }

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
