import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Download, AlertCircle, CheckCircle, Clock, Filter } from 'lucide-react';
import * as XLSX from 'xlsx';

const DataExporter = ({ data, visibleColumns, displayData, fileName, filters = [] }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('idle'); // idle, processing, success, error

  // 应用筛选条件的函数
  const applyFilters = (row) => {
    if (filters.length === 0) return true;

    return filters.every(filter => {
      const cellValue = String(row[filter.column] || '');
      
      switch (filter.type) {
        case 'not_empty':
          return cellValue.trim() !== '';
        case 'empty':
          return cellValue.trim() === '';
        case 'contains':
          return cellValue.toLowerCase().includes(filter.value.toLowerCase());
        case 'not_contains':
          return !cellValue.toLowerCase().includes(filter.value.toLowerCase());
        case 'equals':
          return cellValue.toLowerCase() === filter.value.toLowerCase();
        case 'not_equals':
          return cellValue.toLowerCase() !== filter.value.toLowerCase();
        case 'regex':
          try {
            const regex = new RegExp(filter.value, 'i');
            return regex.test(cellValue);
          } catch (e) {
            return false;
          }
        default:
          return true;
      }
    });
  };

  // 分批处理数据的函数
  const processDataInBatches = async (data, batchSize = 1000) => {
    const totalRows = data.length;
    const batches = Math.ceil(totalRows / batchSize);
    const processedData = [];

    for (let i = 0; i < batches; i++) {
      const start = i * batchSize;
      const end = Math.min(start + batchSize, totalRows);
      const batch = data.slice(start, end);

      // 处理当前批次
      const processedBatch = batch.map(row => {
        const exportRow = {};
        visibleColumns.forEach(col => {
          exportRow[col] = row[col];
        });
        return exportRow;
      });

      processedData.push(...processedBatch);

      // 更新进度
      const progress = Math.round(((i + 1) / batches) * 100);
      setExportProgress(progress);

      // 让出控制权，避免阻塞UI
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    return processedData;
  };

  // 导出全部数据的函数（应用筛选条件）
  const exportAllData = async () => {
    if (!data || data.length === 0) return;

    setIsExporting(true);
    setExportStatus('processing');
    setExportProgress(0);

    try {
      // 如果有筛选条件，先应用筛选
      let dataToExport = data;
      if (filters.length > 0) {
        dataToExport = data.filter(row => applyFilters(row));
      }

      // 分批处理数据
      const exportData = await processDataInBatches(dataToExport);

      // 创建工作簿
      setExportProgress(90);
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "全部数据");

      // 下载文件 - 添加压缩选项
      setExportProgress(100);
      const filterSuffix = filters.length > 0 ? '_已筛选' : '';
      const exportFileName = fileName ? 
        `${fileName.replace(/\.[^/.]+$/, "")}_全部数据${filterSuffix}_${new Date().toLocaleDateString()}.xlsx` :
        `全部数据${filterSuffix}_${new Date().toLocaleDateString()}.xlsx`;
      
      // 添加压缩选项以减小文件大小
      XLSX.writeFile(wb, exportFileName, { 
        compression: true,
        bookType: 'xlsx'
      });

      setExportStatus('success');
      
      // 3秒后重置状态
      setTimeout(() => {
        setExportStatus('idle');
        setExportProgress(0);
      }, 3000);

    } catch (error) {
      console.error('导出失败:', error);
      setExportStatus('error');
      
      // 5秒后重置状态
      setTimeout(() => {
        setExportStatus('idle');
        setExportProgress(0);
      }, 5000);
    } finally {
      setIsExporting(false);
    }
  };

  // 导出当前显示数据的函数
  const exportDisplayData = () => {
    if (!displayData || displayData.length === 0) return;

    try {
      // 准备导出数据，只包含可见列
      const exportData = displayData.map(row => {
        const exportRow = {};
        visibleColumns.forEach(col => {
          exportRow[col] = row[col];
        });
        return exportRow;
      });

      // 创建工作簿
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "当前显示数据");

      // 下载文件 - 添加压缩选项
      const exportFileName = fileName ? 
        `${fileName.replace(/\.[^/.]+$/, "")}_当前显示_${new Date().toLocaleDateString()}.xlsx` :
        `当前显示数据_${new Date().toLocaleDateString()}.xlsx`;
      
      // 添加压缩选项以减小文件大小
      XLSX.writeFile(wb, exportFileName, { 
        compression: true,
        bookType: 'xlsx'
      });

    } catch (error) {
      console.error('导出失败:', error);
    }
  };

  const getStatusIcon = () => {
    switch (exportStatus) {
      case 'processing':
        return <Clock className="h-4 w-4 text-blue-600" />;
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-600" />;
      default:
        return <Download className="h-4 w-4" />;
    }
  };

  const getStatusMessage = () => {
    switch (exportStatus) {
      case 'processing':
        return '正在处理数据，请稍候...';
      case 'success':
        return '导出成功！文件已下载到您的设备。';
      case 'error':
        return '导出失败，请重试。';
      default:
        return '';
    }
  };

  // 计算筛选后的数据量
  const filteredDataCount = filters.length > 0 
    ? data.filter(row => applyFilters(row)).length 
    : data.length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          数据导出
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 数据统计 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <Badge variant="secondary" className="mb-1">总数据量</Badge>
            <p className="text-lg font-semibold">{data?.length || 0}</p>
            <p className="text-sm text-gray-600">行</p>
          </div>
          <div className="text-center">
            <Badge variant="secondary" className="mb-1">当前显示</Badge>
            <p className="text-lg font-semibold">{displayData?.length || 0}</p>
            <p className="text-sm text-gray-600">行</p>
          </div>
          <div className="text-center">
            <Badge variant="secondary" className="mb-1">可见列数</Badge>
            <p className="text-lg font-semibold">{visibleColumns?.length || 0}</p>
            <p className="text-sm text-gray-600">列</p>
          </div>
          <div className="text-center">
            <Badge variant="secondary" className="mb-1">数据大小</Badge>
            <p className="text-lg font-semibold">
              {data?.length > 5000 ? '大' : data?.length > 1000 ? '中' : '小'}
            </p>
            <p className="text-sm text-gray-600">规模</p>
          </div>
        </div>

        {/* 筛选状态提示 */}
        {filters.length > 0 && (
          <Alert className="border-blue-200 bg-blue-50">
            <Filter className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800">
              当前已应用 {filters.length} 个筛选条件，"导出全部数据"将导出筛选后的 {filteredDataCount} 行数据
            </AlertDescription>
          </Alert>
        )}

        {/* 导出选项 */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* 导出当前显示数据 */}
            <Button
              variant="outline"
              onClick={exportDisplayData}
              disabled={!displayData || displayData.length === 0 || isExporting}
              className="flex items-center gap-2 flex-1"
            >
              <Download className="h-4 w-4" />
              导出当前显示数据 ({displayData?.length || 0} 行)
            </Button>

            {/* 导出全部数据 */}
            <Button
              onClick={exportAllData}
              disabled={!data || data.length === 0 || isExporting}
              className="flex items-center gap-2 flex-1"
            >
              {getStatusIcon()}
              {isExporting ? '正在导出...' : 
                filters.length > 0 
                  ? `导出筛选后数据 (${filteredDataCount} 行)` 
                  : `导出全部数据 (${data?.length || 0} 行)`
              }
            </Button>
          </div>

          {/* 大数据量提示 */}
          {data && data.length > 5000 && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                检测到大量数据（{data.length} 行）。为避免浏览器卡死，全部数据导出将采用分批处理方式，
                可能需要几秒钟时间。建议优先使用"导出当前显示数据"功能。
              </AlertDescription>
            </Alert>
          )}

          {/* 导出进度 */}
          {isExporting && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">导出进度</span>
                <span className="text-sm font-medium">{exportProgress}%</span>
              </div>
              <Progress value={exportProgress} className="w-full" />
            </div>
          )}

          {/* 状态消息 */}
          {exportStatus !== 'idle' && (
            <Alert variant={exportStatus === 'error' ? 'destructive' : 'default'}>
              {getStatusIcon()}
              <AlertDescription>
                {getStatusMessage()}
              </AlertDescription>
            </Alert>
          )}
        </div>

        {/* 使用说明 */}
        <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg space-y-1">
          <p><strong>导出说明：</strong></p>
          <p>• <strong>当前显示数据</strong>：导出当前筛选和范围设置下的数据，速度快，适合预览结果</p>
          <p>• <strong>导出全部数据</strong>：{filters.length > 0 ? '导出应用筛选条件后的完整数据集' : '导出完整的数据集，包含所有行'}，大数据量时会分批处理避免卡死</p>
          <p>• 导出文件仅包含当前可见的列，隐藏的列不会被导出</p>
          <p>• 大数据量（超过5000行）导出时请耐心等待，系统会显示进度条</p>
          {filters.length > 0 && (
            <p className="text-blue-600 font-medium">• 当前有筛选条件时，"导出全部数据"将只导出符合筛选条件的数据</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default DataExporter;
