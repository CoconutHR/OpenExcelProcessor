import React, { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, Download, Eye, Settings, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ExcelUploader from '@/components/ExcelUploader';
import DataViewer from '@/components/DataViewer';
import DataExtractor from '@/components/DataExtractor';
import SmartProcessor from '@/components/SmartProcessor';
import RangeSelector from '@/components/RangeSelector';

const Index = () => {
  const [excelData, setExcelData] = useState(null);
  const [selectedRange, setSelectedRange] = useState({ startRow: 0, endRow: 0, startCol: 0, endCol: 0 });
  const [fileName, setFileName] = useState('');

  const handleFileUpload = useCallback((data, name) => {
    setExcelData(data);
    setFileName(name);
    if (data && data.length > 0) {
      const actualColumns = Object.keys(data[0]).filter(key => key !== '__rowIndex').length;
      setSelectedRange({
        startRow: 0,
        endRow: Math.min(data.length - 1, 9),
        startCol: 0,
        endCol: Math.max(0, actualColumns - 1)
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
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* 头部标题 */}
        <div className="mb-8 card-solid-bg rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-gray-900 rounded-lg flex items-center justify-center mr-4">
              <FileSpreadsheet className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-semibold text-gray-900">Excel数据解析处理器</h1>
              <p className="text-gray-600 mt-1">
                高效的数据处理工具，支持在线编辑、筛选、范围选择和智能数据提取
              </p>
            </div>
          </div>
        </div>

        {/* 功能特性卡片 */}
        {!excelData && (
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <Card className="border-gray-200 hover:border-gray-300 transition-colors card-solid-bg">
              <CardHeader className="pb-3">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mb-3">
                  <Upload className="h-5 w-5 text-gray-700" />
                </div>
                <CardTitle className="text-lg text-gray-900">快速上传</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 text-sm">支持 .xlsx、.xls 格式文件，拖拽或点击上传</p>
              </CardContent>
            </Card>

            <Card className="border-gray-200 hover:border-gray-300 transition-colors card-solid-bg">
              <CardHeader className="pb-3">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mb-3">
                  <Eye className="h-5 w-5 text-gray-700" />
                </div>
                <CardTitle className="text-lg text-gray-900">预览编辑</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 text-sm">单击查看详情，在预览窗口双击编辑内容和列名</p>
              </CardContent>
            </Card>

            <Card className="border-gray-200 hover:border-gray-300 transition-colors card-solid-bg">
              <CardHeader className="pb-3">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mb-3">
                  <Settings className="h-5 w-5 text-gray-700" />
                </div>
                <CardTitle className="text-lg text-gray-900">智能提取</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 text-sm">智能识别 JSON/JSONL 格式，自动解析键值对</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* 主要内容区域 */}
        <div className="w-full">
          {!excelData ? (
            <Card 
              className="card-solid-bg"
              style={{
                border: '1px dashed rgb(229, 231, 235)',
                borderRadius: '0.5rem'
              }}
            >
              <CardContent className="p-8">
                <ExcelUploader onFileUpload={handleFileUpload} />
              </CardContent>
            </Card>
          ) : (
            <div className="w-full space-y-6">
              {/* 数据预览区域 */}
              <Card className="border-gray-200 card-solid-bg">
                <CardHeader className="flex flex-row items-center justify-between border-b border-gray-100 bg-gray-50">
                  <div>
                    <CardTitle className="flex items-center gap-3 text-gray-900">
                      <div className="w-8 h-8 bg-gray-900 rounded-md flex items-center justify-center">
                        <FileSpreadsheet className="h-4 w-4 text-white" />
                      </div>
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
                    className="border-gray-300 text-gray-700 hover:bg-gray-50"
                  >
                    重新上传
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  <DataViewer 
                    data={excelData} 
                    range={selectedRange} 
                    onDataChange={handleDataChange}
                    onRangeChange={handleRangeChange}
                    fileName={fileName}
                  />
                </CardContent>
              </Card>

              {/* 数据处理工具区域 */}
              <div className="card-solid-bg rounded-lg">
                <Tabs defaultValue="smart" className="w-full">
                  <div className="border-b border-gray-200 px-6 pt-6">
                    <TabsList className="grid w-full grid-cols-2 bg-gray-100">
                      <TabsTrigger value="smart" className="data-[state=active]:bg-white">
                        智能处理
                      </TabsTrigger>
                      <TabsTrigger value="extract" className="data-[state=active]:bg-white">
                        数据提取
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  
                  <TabsContent value="smart" className="p-6">
                    <SmartProcessor 
                      data={excelData}
                      onDataChange={handleDataChange}
                      selectedRange={selectedRange}
                    />
                  </TabsContent>
                  
                  <TabsContent value="extract" className="p-6">
                    <DataExtractor 
                      data={excelData}
                      onDataChange={handleDataChange}
                      selectedRange={selectedRange}
                    />
                  </TabsContent>
                </Tabs>
              </div>
            </div>
          )}
        </div>

        {/* 底部信息 */}
        <div className="text-center mt-12 text-gray-500 text-sm card-solid-bg rounded-lg p-4 border border-gray-200">
          <p>支持的文件格式: .xlsx, .xls | 最大文件大小: 100MB | 单击单元格查看详情，在预览窗口双击编辑</p>
        </div>
      </div>
    </div>
  );
};

export default Index;
