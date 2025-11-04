import React, { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Eye, Download, Settings2 } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import CellContentDialog from '@/components/CellContentDialog';
import * as XLSX from 'xlsx';

const DataViewer = ({ data, range }) => {
  const [selectedCell, setSelectedCell] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({});
  const [isColumnSettingsOpen, setIsColumnSettingsOpen] = useState(false);

  // 获取所有可用的列
  const allColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    const { startCol, endCol } = range;
    const allCols = data[0] ? Object.keys(data[0]).filter(key => key !== '__rowIndex') : [];
    return allCols.slice(startCol, endCol + 1);
  }, [data, range]);

  // 初始化列显示状态（默认全部显示）
  React.useEffect(() => {
    if (allColumns.length > 0) {
      const initialVisibility = {};
      allColumns.forEach(col => {
        initialVisibility[col] = true;
      });
      setVisibleColumns(initialVisibility);
    }
  }, [allColumns]);

  // 获取显示的数据
  const displayData = useMemo(() => {
    if (!data || data.length === 0) return [];

    const { startRow, endRow } = range;
    
    // 根据范围选择行并提取对应列的数据
    return data.slice(startRow, endRow + 1).map((row, index) => {
      const filteredRow = { __rowIndex: startRow + index };
      allColumns.forEach(col => {
        filteredRow[col] = row[col];
      });
      return filteredRow;
    });
  }, [data, range, allColumns]);

  // 获取可见的列
  const visibleColumnsList = useMemo(() => {
    return allColumns.filter(col => visibleColumns[col]);
  }, [allColumns, visibleColumns]);

  const handleCellClick = (content, rowIndex, columnName, colIndex) => {
    setSelectedCell({
      content,
      rowIndex,
      columnName,
      position: {
        row: rowIndex + 1,
        col: range.startCol + allColumns.indexOf(columnName) + 1
      }
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedCell(null);
  };

  const handleColumnToggle = (columnName, checked) => {
    setVisibleColumns(prev => ({
      ...prev,
      [columnName]: checked
    }));
  };

  const handleSelectAll = () => {
    const newVisibility = {};
    allColumns.forEach(col => {
      newVisibility[col] = true;
    });
    setVisibleColumns(newVisibility);
  };

  const handleDeselectAll = () => {
    const newVisibility = {};
    allColumns.forEach(col => {
      newVisibility[col] = false;
    });
    setVisibleColumns(newVisibility);
  };

  const exportToExcel = () => {
    if (!displayData || displayData.length === 0) return;

    // 准备导出数据，只包含可见列
    const exportData = displayData.map(row => {
      const exportRow = {};
      visibleColumnsList.forEach(col => {
        exportRow[col] = row[col];
      });
      return exportRow;
    });

    // 创建工作簿
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "数据");

    // 下载文件
    XLSX.writeFile(wb, `导出数据_${new Date().toLocaleDateString()}.xlsx`);
  };

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>暂无数据</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      {/* 数据统计信息和操作按钮 */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">
            总行数: {data.length}
          </Badge>
          <Badge variant="secondary">
            显示行数: {displayData.length}
          </Badge>
          <Badge variant="secondary">
            可见列数: {visibleColumnsList.length}/{allColumns.length}
          </Badge>
          <Badge variant="outline" className="flex items-center gap-1">
            <Eye className="h-3 w-3" />
            点击单元格查看详情
          </Badge>
        </div>
        
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={exportToExcel}
            disabled={visibleColumnsList.length === 0}
            className="flex items-center gap-1"
          >
            <Download className="h-4 w-4" />
            导出Excel
          </Button>
        </div>
      </div>

      {/* 列显示控制 */}
      <Collapsible open={isColumnSettingsOpen} onOpenChange={setIsColumnSettingsOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="outline" className="flex items-center gap-2">
            <Settings2 className="h-4 w-4" />
            列显示设置
            <span className="text-xs text-gray-500">
              ({visibleColumnsList.length}/{allColumns.length})
            </span>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <Card className="mt-2">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-medium">选择要显示的列</h4>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleSelectAll}>
                    全选
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleDeselectAll}>
                    全不选
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {allColumns.map((column, index) => (
                  <div key={column} className="flex items-center space-x-2">
                    <Checkbox
                      id={`column-${index}`}
                      checked={visibleColumns[column] || false}
                      onCheckedChange={(checked) => handleColumnToggle(column, checked)}
                    />
                    <label
                      htmlFor={`column-${index}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {column}
                    </label>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </CollapsibleContent>
      </Collapsible>

      {/* 数据表格 - 支持水平滚动 */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <div className="min-w-full">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-900 border-r sticky left-0 bg-gray-50 z-10 min-w-[80px]">
                      行号
                    </th>
                    {visibleColumnsList.map((column, index) => (
                      <th
                        key={column}
                        className="px-4 py-3 text-left text-sm font-medium text-gray-900 border-r min-w-[150px] max-w-[200px]"
                      >
                        <div className="flex flex-col">
                          <span className="truncate">{column}</span>
                          <span className="text-xs text-gray-500 font-normal">
                            列 {range.startCol + allColumns.indexOf(column) + 1}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayData.map((row, rowIndex) => (
                    <tr
                      key={row.__rowIndex}
                      className={`border-b hover:bg-gray-50 ${
                        rowIndex % 2 === 0 ? 'bg-white' : 'bg-gray-25'
                      }`}
                    >
                      <td className="px-4 py-3 text-sm font-medium text-gray-600 border-r sticky left-0 bg-inherit z-10">
                        {row.__rowIndex + 1}
                      </td>
                      {visibleColumnsList.map((column, colIndex) => (
                        <td
                          key={`${row.__rowIndex}-${column}`}
                          className="px-4 py-3 text-sm text-gray-900 border-r cursor-pointer hover:bg-blue-50 transition-colors min-w-[150px] max-w-[200px]"
                          onClick={() => handleCellClick(row[column], row.__rowIndex, column, colIndex)}
                          title="点击查看完整内容"
                        >
                          <div className="h-6 overflow-hidden">
                            {row[column] !== null && row[column] !== undefined && row[column] !== '' ? (
                              <span className="truncate block leading-6">
                                {String(row[column])}
                              </span>
                            ) : (
                              <span className="text-gray-400 italic leading-6">空</span>
                            )}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          {displayData.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <p>没有可显示的数据</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 单元格内容查看对话框 */}
      <CellContentDialog
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        cellData={selectedCell}
      />
    </div>
  );
};

export default DataViewer;
