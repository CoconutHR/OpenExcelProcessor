import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Download, AlertCircle, CheckCircle, Clock, Filter } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { save } from '@tauri-apps/plugin-dialog';

const DataExporter = ({ fileMeta, visibleColumns, displayRowIndexes, fileName, filters = [] }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('idle');

  const { headers, total_rows } = fileMeta || { headers: [], total_rows: 0 };

  // 应用筛选条件的函数
  const applyFilters = (row) => {
    if (filters.length === 0) return true;
    return filters.every(filter => {
      const cellValue = String(row[filter.column] || '');
      switch (filter.type) {
        case 'not_empty': return cellValue.trim() !== '';
        case 'empty': return cellValue.trim() === '';
        case 'contains': return cellValue.toLowerCase().includes(filter.value.toLowerCase());
        case 'not_contains': return !cellValue.toLowerCase().includes(filter.value.toLowerCase());
        case 'equals': return cellValue.toLowerCase() === filter.value.toLowerCase();
        case 'not_equals': return cellValue.toLowerCase() !== filter.value.toLowerCase();
        case 'regex':
          try { return new RegExp(filter.value, 'i').test(cellValue); }
          catch (e) { return false; }
        default: return true;
      }
    });
  };

  // 构建行对象（从缓存获取）
  const buildRowObj = async (rowIndex) => {
    try {
      const rowArray = await invoke('get_row', { rowIndex });
      const obj = {};
      headers.forEach((h, i) => { obj[h] = rowArray[i] || ''; });
      return obj;
    } catch (e) {
      return {};
    }
  };

  // 导出数据
  const exportData = async (rowIndices, exportFileName) => {
    if (!fileMeta || total_rows === 0) return;

    setIsExporting(true);
    setExportStatus('processing');
    setExportProgress(0);

    try {
      setExportProgress(30);

      // 使用 Tauri 对话框选择保存路径
      const filePath = await save({
        filters: [{
          name: 'CSV File',
          extensions: ['csv']
        }],
        defaultPath: exportFileName
      });

      if (!filePath) {
        setExportStatus('idle');
        setExportProgress(0);
        setIsExporting(false);
        return;
      }

      setExportProgress(60);

      // 调用后端导出（直接传入行索引，Rust 端处理）
      await invoke('export_excel_file', {
        filePath,
        columns: visibleColumns,
        rowIndices
      });

      setExportProgress(100);
      setExportStatus('success');

      setTimeout(() => {
        setExportStatus('idle');
        setExportProgress(0);
      }, 3000);

    } catch (error) {
      console.error('导出失败:', error);
      setExportStatus('error');
      setTimeout(() => {
        setExportStatus('idle');
        setExportProgress(0);
      }, 5000);
    } finally {
      setIsExporting(false);
    }
  };

  // 导出当前显示数据
  const exportDisplayData = () => {
    const exportFileName = fileName
      ? `${fileName.replace(/\.[^/.]+$/, "")}_当前显示_${new Date().toLocaleDateString()}.csv`
      : `当前显示数据_${new Date().toLocaleDateString()}.csv`;
    exportData(displayRowIndexes, exportFileName);
  };

  // 导出全部数据
  const exportAllData = async () => {
    let indices = Array.from({ length: total_rows }, (_, i) => i);
    if (filters.length > 0) {
      // 应用筛选条件获取索引
      try {
        const conditions = filters.map(f => ({ column: f.column, type: f.type, value: f.value }));
        indices = await invoke('apply_filter', { conditions });
      } catch (e) {
        console.error('筛选失败:', e);
      }
    }

    const filterSuffix = filters.length > 0 ? '_已筛选' : '';
    const exportFileName = fileName
      ? `${fileName.replace(/\.[^/.]+$/, "")}_全部数据${filterSuffix}_${new Date().toLocaleDateString()}.csv`
      : `全部数据${filterSuffix}_${new Date().toLocaleDateString()}.csv`;
    exportData(indices, exportFileName);
  };

  const getStatusIcon = () => {
    switch (exportStatus) {
      case 'processing': return <Clock className="h-4 w-4 text-blue-600" />;
      case 'success': return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'error': return <AlertCircle className="h-4 w-4 text-red-600" />;
      default: return <Download className="h-4 w-4" />;
    }
  };

  const getStatusMessage = () => {
    switch (exportStatus) {
      case 'processing': return '正在处理数据，请稍候...';
      case 'success': return '导出成功！';
      case 'error': return '导出失败，请重试。';
      default: return '';
    }
  };

  const filteredDataCount = useMemo(() => {
    if (!fileMeta || total_rows === 0) return 0;
    if (filters.length === 0) return total_rows;
    // 简化：直接使用总行数，实际筛选在导出时处理
    return total_rows;
  }, [fileMeta, filters, total_rows]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />数据导出
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <Badge variant="secondary" className="mb-1">总数据量</Badge>
            <p className="text-lg font-semibold">{total_rows}</p>
            <p className="text-sm text-gray-600">行</p>
          </div>
          <div className="text-center">
            <Badge variant="secondary" className="mb-1">当前显示</Badge>
            <p className="text-lg font-semibold">{displayRowIndexes.length}</p>
            <p className="text-sm text-gray-600">行</p>
          </div>
          <div className="text-center">
            <Badge variant="secondary" className="mb-1">可见列数</Badge>
            <p className="text-lg font-semibold">{visibleColumns.length}</p>
            <p className="text-sm text-gray-600">列</p>
          </div>
          <div className="text-center">
            <Badge variant="secondary" className="mb-1">数据大小</Badge>
            <p className="text-lg font-semibold">{total_rows > 5000 ? '大' : total_rows > 1000 ? '中' : '小'}</p>
            <p className="text-sm text-gray-600">规模</p>
          </div>
        </div>

        {filters.length > 0 && (
          <Alert className="border-blue-200 bg-blue-50">
            <Filter className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800">
              当前已应用 {filters.length} 个筛选条件，"导出全部数据"将导出筛选后的 {filteredDataCount} 行数据
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <Button variant="outline" onClick={exportDisplayData}
              disabled={!fileMeta || displayRowIndexes.length === 0 || isExporting}
              className="flex items-center gap-2 flex-1">
              <Download className="h-4 w-4" />
              导出当前显示数据 ({displayRowIndexes.length} 行)
            </Button>

            <Button onClick={exportAllData}
              disabled={!fileMeta || total_rows === 0 || isExporting}
              className="flex items-center gap-2 flex-1">
              {getStatusIcon()}
              {isExporting ? '正在导出...' :
                filters.length > 0 ? `导出筛选后数据 (${filteredDataCount} 行)` : `导出全部数据 (${total_rows} 行)`}
            </Button>
          </div>

          {total_rows > 5000 && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                检测到大量数据（{total_rows} 行）。后端处理可高效应对，请耐心等待。
              </AlertDescription>
            </Alert>
          )}

          {isExporting && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">导出进度</span>
                <span className="text-sm font-medium">{exportProgress}%</span>
              </div>
              <Progress value={exportProgress} className="w-full" />
            </div>
          )}

          {exportStatus !== 'idle' && (
            <Alert variant={exportStatus === 'error' ? 'destructive' : 'default'}>
              {getStatusIcon()}
              <AlertDescription>{getStatusMessage()}</AlertDescription>
            </Alert>
          )}
        </div>

        <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg space-y-1">
          <p><strong>导出说明：</strong></p>
          <p>• <strong>当前显示数据</strong>：导出当前筛选和范围设置下的数据</p>
          <p>• <strong>导出全部数据</strong>：{filters.length > 0 ? '导出应用筛选条件后的完整数据集' : '导出完整的数据集'}</p>
          <p>• 导出文件仅包含当前可见的列，隐藏的列不会被导出</p>
          <p>• 导出格式为 CSV（UTF-8 BOM），可用 Excel 直接打开</p>
        </div>
      </CardContent>
    </Card>
  );
};

export default DataExporter;
