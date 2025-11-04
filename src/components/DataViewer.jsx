import React, { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Eye } from 'lucide-react';
import CellContentDialog from '@/components/CellContentDialog';

const DataViewer = ({ data, range }) => {
  const [selectedCell, setSelectedCell] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const displayData = useMemo(() => {
    if (!data || data.length === 0) return [];

    const { startRow, endRow, startCol, endCol } = range;
    
    // 获取所有列名
    const allColumns = data[0] ? Object.keys(data[0]).filter(key => key !== '__rowIndex') : [];
    
    // 根据范围选择列
    const selectedColumns = allColumns.slice(startCol, endCol + 1);
    
    // 根据范围选择行并提取对应列的数据
    return data.slice(startRow, endRow + 1).map((row, index) => {
      const filteredRow = { __rowIndex: startRow + index };
      selectedColumns.forEach(col => {
        filteredRow[col] = row[col];
      });
      return filteredRow;
    });
  }, [data, range]);

  const columns = useMemo(() => {
    if (!displayData || displayData.length === 0) return [];
    return Object.keys(displayData[0]).filter(key => key !== '__rowIndex');
  }, [displayData]);

  const handleCellClick = (content, rowIndex, columnName, colIndex) => {
    setSelectedCell({
      content,
      rowIndex,
      columnName,
      position: {
        row: rowIndex + 1,
        col: range.startCol + colIndex + 1
      }
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedCell(null);
  };

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>暂无数据</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* 数据统计信息 */}
      <div className="flex flex-wrap gap-2 mb-4">
        <Badge variant="secondary">
          总行数: {data.length}
        </Badge>
        <Badge variant="secondary">
          显示行数: {displayData.length}
        </Badge>
        <Badge variant="secondary">
          显示列数: {columns.length}
        </Badge>
        <Badge variant="outline" className="flex items-center gap-1">
          <Eye className="h-3 w-3" />
          点击单元格查看详情
        </Badge>
      </div>

      {/* 数据表格 */}
      <ScrollArea className="w-full border rounded-lg">
        <div className="min-w-full">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b">
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-900 border-r sticky left-0 bg-gray-50 z-10">
                  行号
                </th>
                {columns.map((column, index) => (
                  <th
                    key={column}
                    className="px-4 py-3 text-left text-sm font-medium text-gray-900 border-r min-w-[120px]"
                  >
                    <div className="flex flex-col">
                      <span className="truncate">{column}</span>
                      <span className="text-xs text-gray-500 font-normal">
                        列 {range.startCol + index + 1}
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
                  {columns.map((column, colIndex) => (
                    <td
                      key={`${row.__rowIndex}-${column}`}
                      className="px-4 py-3 text-sm text-gray-900 border-r cursor-pointer hover:bg-blue-50 transition-colors"
                      onClick={() => handleCellClick(row[column], row.__rowIndex, column, colIndex)}
                      title="点击查看完整内容"
                    >
                      <div className="max-w-[200px] h-6 overflow-hidden">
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
      </ScrollArea>

      {/* 行详情卡片视图 */}
      <div className="mt-6">
        <h3 className="text-lg font-semibold mb-4">行详情视图</h3>
        <div className="grid gap-4">
          {displayData.slice(0, 5).map((row) => (
            <Card key={row.__rowIndex} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <Badge variant="outline">第 {row.__rowIndex + 1} 行</Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {columns.map((column, colIndex) => (
                    <div key={column} className="space-y-1">
                      <label className="text-sm font-medium text-gray-600">
                        {column}
                      </label>
                      <div 
                        className="p-2 bg-gray-50 rounded text-sm cursor-pointer hover:bg-blue-50 transition-colors h-10 overflow-hidden"
                        onClick={() => handleCellClick(row[column], row.__rowIndex, column, colIndex)}
                        title="点击查看完整内容"
                      >
                        {row[column] !== null && row[column] !== undefined && row[column] !== '' ? (
                          <span className="truncate block leading-6">
                            {String(row[column])}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic leading-6">空</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
          {displayData.length > 5 && (
            <p className="text-center text-gray-500 text-sm">
              显示前 5 行详情，共 {displayData.length} 行数据
            </p>
          )}
        </div>
      </div>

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
