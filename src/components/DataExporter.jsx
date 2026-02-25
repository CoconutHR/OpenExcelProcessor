import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Download, AlertCircle, CheckCircle, Clock, Filter, FolderOpen, Info } from 'lucide-react';
import * as XLSX from 'xlsx';

const DataExporter = ({ data, visibleColumns, displayData, fileName, filters = [] }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('idle'); // idle, processing, success, error
  const [showBrowserTipDialog, setShowBrowserTipDialog] = useState(false);

  // 检测浏览器是否支持 File System Access API
  const supportsFileSystemAccess = 'showSaveFilePicker' in window;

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

  // 使用 File System Access API 保存文件
  const saveFileWithPicker = async (workbook, suggestedFileName) => {
    try {
      // 创建文件选择器选项
      const options = {
        suggestedName: suggestedFileName,
        types: [
          {
            description: 'Excel 文件',
            accept: {
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
            }
          }
        ]
      };

      // 显示保存文件对话框
      const fileHandle = await window.showSaveFilePicker(options);
      
      // 创建可写流
      const writable = await fileHandle.createWritable();
      
      // 将 workbook 转换为 ArrayBuffer
      const arrayBuffer = XLSX.write(workbook, { 
        bookType: 'xlsx', 
        type: 'array',
        compression: true 
      });
      
      // 写入文件
      await writable.write(arrayBuffer);
      await writable.close();
      
      return true;
    } catch (error) {
      // 用户取消保存或其他错误
      if (error.name === 'AbortError') {
        console.log('用户取消了保存操作');
        return false;
      }
      throw error;
    }
  };

  // 传统方式保存文件（直接下载到默认文件夹）
  const saveFileTraditional = (workbook, fileName) => {
    XLSX.writeFile(workbook, fileName, { 
      compression: true,
      bookType: 'xlsx'
    });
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

      // 准备文件名
      setExportProgress(95);
      const filterSuffix = filters.length > 0 ? '_已筛选' : '';
      const exportFileName = fileName ? 
        `${fileName.replace(/\.[^/.]+$/, "")}_全部数据${filterSuffix}_${new Date().toLocaleDateString()}.xlsx` :
        `全部数据${filterSuffix}_${new Date().toLocaleDateString()}.xlsx`;
      
      // 尝试使用 File System Access API
      let saveSuccess = false;
      if (supportsFileSystemAccess) {
        saveSuccess = await saveFileWithPicker(wb, exportFileName);
      }
      
      // 如果不支持或用户取消，使用传统方式
      if (!saveSuccess && !supportsFileSystemAccess) {
        saveFileTraditional(wb, exportFileName);
        saveSuccess = true;
      }

      setExportProgress(100);
      
      if (saveSuccess) {
        setExportStatus('success');
        
        // 3秒后重置状态
        setTimeout(() => {
          setExportStatus('idle');
          setExportProgress(0);
        }, 3000);
      } else {
        // 用户取消了保存
        setExportStatus('idle');
        setExportProgress(0);
      }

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

      // 准备文件名
      const exportFileName = fileName ? 
        `${fileName.replace(/\.[^/.]+$/, "")}_当前显示_${new Date().toLocaleDateString()}.xlsx` :
        `当前显示数据_${new Date().toLocaleDateString()}.xlsx`;
      
      // 当前显示数据量较小，直接使用传统方式下载
      saveFileTraditional(wb, exportFileName);

    } catch (error) {
      console.error('导出失败:', error);
    }
  };

  // 显示浏览器配置提示对话框
  const handleShowBrowserTip = () => {
    setShowBrowserTipDialog(true);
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
        return '导出成功！文件已保存到您选择的位置。';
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
    <>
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

          {/* 保存路径功能说明 */}
          <Alert className="border-green-200 bg-green-50">
            <FolderOpen className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800 flex items-start justify-between">
              <div className="flex-1">
                {supportsFileSystemAccess ? (
                  <div>
                    <strong>✓ 您的浏览器支持选择保存路径</strong>
                    <p className="text-sm mt-1">
                      点击"导出全部数据"时，系统会弹出文件保存对话框，您可以选择保存位置和文件名。
                    </p>
                  </div>
                ) : (
                  <div>
                    <strong>注意：您的浏览器不支持选择保存路径功能</strong>
                    <p className="text-sm mt-1">
                      文件将保存到浏览器默认下载文件夹。建议使用 Chrome 或 Edge 浏览器以获得完整功能。
                    </p>
                  </div>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleShowBrowserTip}
                className="ml-2 flex-shrink-0"
              >
                <Info className="h-4 w-4" />
              </Button>
            </AlertDescription>
          </Alert>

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
            <p>• <strong>导出全部数据</strong>：{supportsFileSystemAccess ? '点击后可选择保存位置，' : '保存到默认下载文件夹，'}{filters.length > 0 ? '导出应用筛选条件后的完整数据集' : '导出完整的数据集，包含所有行'}，大数据量时会分批处理避免卡死</p>
            <p>• 导出文件仅包含当前可见的列，隐藏的列不会被导出</p>
            <p>• 大数据量（超过5000行）导出时请耐心等待，系统会显示进度条</p>
            {filters.length > 0 && (
              <p className="text-blue-600 font-medium">• 当前有筛选条件时，"导出全部数据"将只导出符合筛选条件的数据</p>
            )}
            {supportsFileSystemAccess && (
              <p className="text-green-600 font-medium">• 您的浏览器支持选择保存路径功能，导出时可自由选择保存位置</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 浏览器配置提示对话框 */}
      <Dialog open={showBrowserTipDialog} onOpenChange={setShowBrowserTipDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Info className="h-5 w-5" />
              关于文件保存路径选择
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Alert className={supportsFileSystemAccess ? "border-green-200 bg-green-50" : "border-yellow-200 bg-yellow-50"}>
              <AlertDescription className={supportsFileSystemAccess ? "text-green-800" : "text-yellow-800"}>
                {supportsFileSystemAccess ? (
                  <div className="space-y-2">
                    <p className="font-medium">✓ 您的浏览器支持选择保存路径功能</p>
                    <p className="text-sm">
                      当您点击"导出全部数据"时，系统会自动弹出文件保存对话框，您可以：
                    </p>
                    <ul className="text-sm list-disc list-inside space-y-1 ml-2">
                      <li>选择保存文件的位置（桌面、文档等任意文件夹）</li>
                      <li>修改文件名</li>
                      <li>选择是否覆盖已存在的同名文件</li>
                    </ul>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="font-medium">您的浏览器暂不支持选择保存路径功能</p>
                    <p className="text-sm">
                      文件将自动保存到浏览器的默认下载文件夹。您可以：
                    </p>
                  </div>
                )}
              </AlertDescription>
            </Alert>

            {!supportsFileSystemAccess && (
              <div className="space-y-3">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">推荐解决方案：</h4>
                  <div className="space-y-2 text-sm text-gray-700">
                    <p><strong>方案1：使用支持的浏览器</strong></p>
                    <ul className="list-disc list-inside ml-2 space-y-1">
                      <li>Google Chrome 86 或更高版本</li>
                      <li>Microsoft Edge 86 或更高版本</li>
                    </ul>
                    
                    <p className="mt-3"><strong>方案2：配置浏览器"下载前询问保存位置"</strong></p>
                    <p className="text-gray-600">在浏览器设置中启用此选项后，每次下载文件都会弹出保存对话框。</p>
                    
                    <div className="mt-2 space-y-2">
                      <div>
                        <p className="font-medium">Chrome/Edge 设置方法：</p>
                        <ol className="list-decimal list-inside ml-2 space-y-1 text-gray-600">
                          <li>打开浏览器设置（地址栏输入 chrome://settings/）</li>
                          <li>搜索"下载"</li>
                          <li>开启"下载前询问每个文件的保存位置"选项</li>
                        </ol>
                      </div>
                      
                      <div>
                        <p className="font-medium">Firefox 设置方法：</p>
                        <ol className="list-decimal list-inside ml-2 space-y-1 text-gray-600">
                          <li>打开浏览器设置（地址栏输入 about:preferences）</li>
                          <li>在"常规"标签页找到"下载"部分</li>
                          <li>选择"总是询问您要将文件保存到何处"</li>
                        </ol>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="p-4 bg-blue-50 rounded-lg">
              <h4 className="font-medium text-blue-900 mb-2">当前导出行为：</h4>
              <div className="space-y-1 text-sm text-blue-800">
                <p>• <strong>导出当前显示数据</strong>：直接保存到默认下载文件夹（数据量小，速度快）</p>
                <p>• <strong>导出全部数据</strong>：{supportsFileSystemAccess ? '弹出保存对话框，可选择保存位置' : '保存到默认下载文件夹'}（数据量大，可能需要处理时间）</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowBrowserTipDialog(false)}>
              我知道了
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DataExporter;
