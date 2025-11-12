import React, { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, Download, Eye, Settings, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ExcelUploader from '@/components/ExcelUploader';
import DataViewer from '@/components/DataViewer';
import DataExtractor from '@/components/DataExtractor';
import RangeSelector from '@/components/RangeSelector';

const Index = () => {
  const [excelData, setExcelData] = useState(null);
  const [selectedRange, setSelectedRange] = useState({ startRow: 0, endRow: 0, startCol: 0, endCol: 0 });
  const [fileName, setFileName] = useState('');

  const handleFileUpload = useCallback((data, name) => {
    setExcelData(data);
    setFileName(name);
    if (data && data.length > 0) {
      // 计算实际的列数（排除 __rowIndex）
      const actualColumns = Object.keys(data[0]).filter(key => key !== '__rowIndex').length;
      setSelectedRange({
        startRow: 0,
        endRow: Math.min(data.length - 1, 9),
        startCol: 0,
        endCol: Math.max(0, actualColumns - 1) // 确保结束列不会小于0，且不超过实际列数
      });
    }
  }, []);

  const handleRangeChange = useCallback((range) => {
    setSelectedRange(range);
  }, []);

  const handleDataChange = useCallback((newData) => {
    setExcelData(newData);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <div className="container mx-auto px-4 py-8">
        {/* 头部标题 */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <FileSpreadsheet className="h-12 w-12 text-blue-600 mr-3" />
            <h1 className="text-4xl font-bold text-gray-900">Excel数据解析处理</h1>
          </div>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            上传您的 Excel 文件，智能解析表格数据，支持在线编辑、筛选、范围选择和数据提取
          </p>
        </div>

        {/* 功能特性卡片 */}
        {!excelData && (
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <Card className="text-center hover:shadow-lg transition-shadow">
              <CardHeader>
                <Upload className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <CardTitle className="text-lg">快速上传</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">支持 .xlsx、.xls 格式文件，拖拽或点击上传</p>
              </CardContent>
            </Card>

            <Card className="text-center hover:shadow-lg transition-shadow">
              <CardHeader>
                <Eye className="h-8 w-8 text-green-600 mx-auto mb-2" />
                <CardTitle className="text-lg">预览编辑</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">单击查看详情，在预览窗口双击编辑内容和列名</p>
              </CardContent>
            </Card>

            <Card className="text-center hover:shadow-lg transition-shadow">
              <CardHeader>
                <Settings className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                <CardTitle className="text-lg">智能提取</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">键值对解析和关键字提取，智能分析数据内容</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 主要内容区域 */}
        <div className="max-w-6xl mx-auto">
          {!excelData ? (
            <Card className="border-2 border-dashed border-blue-200 bg-blue-50/50">
              <CardContent className="p-8">
                <ExcelUploader onFileUpload={handleFileUpload} />
              </CardContent>
            </Card>
          ) : (
            <div className="w-full space-y-6">
              {/* 数据预览区域 */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileSpreadsheet className="h-5 w-5" />
                      {fileName}
                    </CardTitle>
                    <p className="text-sm text-gray-600 mt-1">
                      显示范围: 第 {selectedRange.startRow + 1}-{selectedRange.endRow + 1} 行，
                      第 {selectedRange.startCol + 1}-{selectedRange.endCol + 1} 列
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setExcelData(null);
                      setFileName('');
                    }}
                  >
                    重新上传
                  </Button>
                </CardHeader>
                <CardContent>
                  <DataViewer 
                    data={excelData} 
                    range={selectedRange} 
                    onDataChange={handleDataChange}
                    onRangeChange={handleRangeChange}
                    fileName={fileName}
                  />
                </CardContent>
              </Card>

              {/* 数据提取区域 */}
              <DataExtractor 
                data={excelData}
                onDataChange={handleDataChange}
                selectedRange={selectedRange}
              />
            </div>
          )}
        </div>

        {/* 底部信息 */}
        <div className="text-center mt-12 text-gray-500">
          <p>支持的文件格式: .xlsx, .xls | 最大文件大小: 10MB | 单击单元格查看详情，在预览窗口双击编辑</p>
        </div>
      </div>
    </div>
  );
};

export default Index;
