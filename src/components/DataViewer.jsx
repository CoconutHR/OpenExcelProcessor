
import { ScrollArea } from '@/components/ui/scroll-area';
import RangeSelector from '@/components/RangeSelector';
import { CardContent, Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import ColumnBatchEditDialog from '@/components/ColumnBatchEditDialog';
import { CollapsibleContent, Collapsible, CollapsibleTrigger } from '@/components/ui/collapsible';
import React, { useEffect, useMemo, useState } from 'react';
import CellPreviewDialog from '@/components/CellPreviewDialog';
import DataFilter from '@/components/DataFilter';
import { Badge } from '@/components/ui/badge';
import { Eye, Filter, Settings2, Edit, Download } from 'lucide-react';
import DataExporter from '@/components/DataExporter';
import { Button } from '@/components/ui/button';
const DataViewer = ({ data, range, onDataChange, onRangeChange, fileName }) => {
  const [selectedCell, setSelectedCell] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isColumnEditOpen, setIsColumnEditOpen] = useState(false);
  const [selectedColumnData, setSelectedColumnData] = useState(null);
  const [visibleColumns, setVisibleColumns] = useState({});
  const [isColumnSettingsOpen, setIsColumnSettingsOpen] = useState(false);
  const [isRangeSettingsOpen, setIsRangeSettingsOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [filters, setFilters] = useState([]);

  // 获取所有可用的列
  const allColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    const { startCol, endCol } = range;
    const allCols = data[0] ? Object.keys(data[0]).filter(key => key !== '__rowIndex') : [];
    return allCols.slice(startCol, endCol + 1);
  }, [data, range]);

  // 当数据变化时，自动更新列范围以包含所有新列
  useEffect(() => {
    if (data && data.length > 0 && onRangeChange) {
      const totalColumns = Object.keys(data[0]).filter(key => key !== '__rowIndex').length;
      
      // 如果新的列数超过了当前的结束列，自动扩展范围
      if (totalColumns > range.endCol + 1) {
        const newRange = {
          ...range,
          endCol: totalColumns - 1
        };
        onRangeChange(newRange);
      }
    }
  }, [data, range, onRangeChange]);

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

  // 当数据变化时，更新选中的单元格数据
  useEffect(() => {
    if (selectedCell && data && data.length > 0) {
      const { rowIndex, columnName } = selectedCell;
      if (data[rowIndex] && data[rowIndex][columnName] !== undefined) {
        setSelectedCell(prev => ({
          ...prev,
          content: data[rowIndex][columnName],
          columnName: columnName,
          allColumns: allColumns
        }));
      }
    }
  }, [data, selectedCell?.rowIndex, selectedCell?.columnName, allColumns]);

  // 应用筛选条件
  const applyFilters = (rowData) => {
    if (filters.length === 0) return true;

    return filters.every(filter => {
      const cellValue = String(rowData[filter.column] || '');
      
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

  // 获取显示的数据
  const displayData = useMemo(() => {
    if (!data || data.length === 0) return [];

    const { startRow, endRow } = range;
    
    // 根据范围选择行并提取对应列的数据
    const rangeData = data.slice(startRow, endRow + 1).map((row, index) => {
      const filteredRow = { __rowIndex: startRow + index };
      allColumns.forEach(col => {
        filteredRow[col] = row[col];
      });
      return filteredRow;
    });

    // 应用筛选条件
    return rangeData.filter(applyFilters);
  }, [data, range, allColumns, filters]);

  // 获取可见的列
  const visibleColumnsList = useMemo(() => {
    return allColumns.filter(col => visibleColumns[col]);
  }, [allColumns, visibleColumns]);

  const handleCellClick = (content, rowIndex, columnName, colIndex) => {
    const cellData = {
      content,
      rowIndex,
      columnName,
      position: {
        row: rowIndex + 1,
        col: range.startCol + allColumns.indexOf(columnName) + 1
      },
      allColumns: allColumns
    };
    setSelectedCell(cellData);
    setIsDialogOpen(true);
  };

  // 处理表头点击 - 列批量编辑
  const handleColumnHeaderClick = (columnName) => {
    // 获取该列的所有数据作为样本
    const columnSampleData = data.map((row, index) => ({
      rowIndex: index,
      content: row[columnName]
    }));

    const columnData = {
      columnName,
      sampleData: columnSampleData,
      totalRows: data.length
    };

    setSelectedColumnData(columnData);
    setIsColumnEditOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedCell(null);
  };

  const handleCloseColumnEdit = () => {
    setIsColumnEditOpen(false);
    setSelectedColumnData(null);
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

  const handleSave = (type, rowIndex, columnName, newValue) => {
    if (!onDataChange) return;

    const updatedData = [...data];
    
    if (type === 'content') {
      // 编辑单元格内容
      const actualRowIndex = displayData.find(row => row.__rowIndex === rowIndex)?.__rowIndex ?? rowIndex;
      if (updatedData[actualRowIndex]) {
        updatedData[actualRowIndex] = {
          ...updatedData[actualRowIndex],
          [columnName]: newValue
        };
      }
    } else if (type === 'column') {
      // 编辑列名 - 保持列的原始位置
      updatedData.forEach(row => {
        if (row[columnName] !== undefined) {
          // 获取原始行的所有键，保持顺序
          const originalKeys = Object.keys(row);
          const newRow = {};
          
          // 按原始顺序重建对象，只替换列名
          originalKeys.forEach(key => {
            if (key === columnName) {
              newRow[newValue] = row[key];
            } else {
              newRow[key] = row[key];
            }
          });
          
          // 替换整个行对象
          Object.keys(row).forEach(key => delete row[key]);
          Object.assign(row, newRow);
        }
      });
    }
    
    onDataChange(updatedData);
  };

  // 处理列批量编辑应用 - 支持前后缀和批量替换，包括 \n 转换
  const handleColumnBatchEdit = (columnName, operationType, params) => {
    if (!onDataChange) return;

    const updatedData = [...data];
    
    if (operationType === 'prefix') {
      // 前后缀功能
      const { prefixText, suffixText } = params;
      if (!prefixText && !suffixText) return;
      
      updatedData.forEach(row => {
        if (row[columnName] !== undefined) {
          const originalContent = row[columnName] || '';
          row[columnName] = `${prefixText}${originalContent}${suffixText}`;
        }
      });
    } else if (operationType === 'replace') {
      // 批量替换功能，支持 \n 转换为真正的换行符
      const { findText, replaceText } = params;
      if (findText === '') return;
      
      updatedData.forEach(row => {
        if (row[columnName] !== undefined) {
          const originalContent = String(row[columnName] || '');
          // 使用 split 和 join 进行精确替换，支持空格等特殊字符
          // replaceText 已经在 ColumnBatchEditDialog 中处理过 \n 转换
          row[columnName] = originalContent.split(findText).join(replaceText);
        }
      });
    }
    
    onDataChange(updatedData);
  };

  // 获取按钮的样式类名，根据开启状态变化颜色
  const getButtonVariant = (isOpen) => {
    return isOpen ? "default" : "outline";
  };

  const getButtonClassName = (isOpen) => {
    return `w-full flex items-center justify-center gap-2 transition-all duration-200 ${
      isOpen 
        ? 'bg-gray-900 text-white hover:bg-gray-800 border-gray-900' 
        : 'hover:bg-gray-50 hover:border-gray-400 border-gray-300 text-gray-700'
    }`;
  };

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>暂无数据</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 p-6">
      {/* 数据统计信息 */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div className="flex flex-wrap gap-3">
          <Badge variant="secondary" className="bg-gray-100 text-gray-700 border-gray-200">
            总行数: {data.length}
          </Badge>
          <Badge variant="secondary" className="bg-gray-100 text-gray-700 border-gray-200">
            显示行数: {displayData.length}
          </Badge>
          <Badge variant="secondary" className="bg-gray-100 text-gray-700 border-gray-200">
            可见列数: {visibleColumnsList.length}/{allColumns.length}
          </Badge>
          <Badge variant="outline" className="flex items-center gap-1 border-gray-300 text-gray-600">
            <Eye className="h-3 w-3" />
            单击单元格查看详情，点击表头批量编辑列
          </Badge>
        </div>
      </div>

      {/* 控制按钮区域 - 使用固定宽度确保位置稳定 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {/* 行显示设置按钮 */}
        <div className="w-full">
          <Collapsible open={isRangeSettingsOpen} onOpenChange={setIsRangeSettingsOpen}>
            <CollapsibleTrigger asChild>
              <Button 
                variant={getButtonVariant(isRangeSettingsOpen)} 
                className={getButtonClassName(isRangeSettingsOpen)}
              >
                <Settings2 className="h-4 w-4" />
                行显示设置
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </div>

        {/* 列显示设置按钮 */}
        <div className="w-full">
          <Collapsible open={isColumnSettingsOpen} onOpenChange={setIsColumnSettingsOpen}>
            <CollapsibleTrigger asChild>
              <Button 
                variant={getButtonVariant(isColumnSettingsOpen)} 
                className={getButtonClassName(isColumnSettingsOpen)}
              >
                <Eye className="h-4 w-4" />
                列显示设置
                <span className="text-xs opacity-80">
                  ({visibleColumnsList.length}/{allColumns.length})
                </span>
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </div>

        {/* 数据筛选按钮 */}
        <div className="w-full">
          <Collapsible open={isFilterOpen} onOpenChange={setIsFilterOpen}>
            <CollapsibleTrigger asChild>
              <Button 
                variant={getButtonVariant(isFilterOpen)} 
                className={getButtonClassName(isFilterOpen)}
              >
                <Filter className="h-4 w-4" />
                数据筛选
                {filters.length > 0 && (
                  <Badge 
                    variant={isFilterOpen ? "secondary" : "default"} 
                    className={`ml-1 ${isFilterOpen ? 'bg-white text-gray-900' : 'bg-gray-100 text-gray-700'}`}
                  >
                    {filters.length}
                  </Badge>
                )}
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </div>

        {/* 数据导出按钮 */}
        <div className="w-full">
          <Collapsible open={isExportOpen} onOpenChange={setIsExportOpen}>
            <CollapsibleTrigger asChild>
              <Button 
                variant={getButtonVariant(isExportOpen)} 
                className={getButtonClassName(isExportOpen)}
              >
                <Download className="h-4 w-4" />
                数据导出
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </div>
      </div>

      {/* 折叠内容区域 */}
      <div className="space-y-3">
        {/* 行显示设置内容 */}
        <Collapsible open={isRangeSettingsOpen} onOpenChange={setIsRangeSettingsOpen}>
          <CollapsibleContent>
            <Card className="border-gray-200">
              <CardContent className="p-4">
                <RangeSelector
                  data={data}
                  range={range}
                  onRangeChange={onRangeChange}
                />
              </CardContent>
            </Card>
          </CollapsibleContent>
        </Collapsible>

        {/* 列显示设置内容 */}
        <Collapsible open={isColumnSettingsOpen} onOpenChange={setIsColumnSettingsOpen}>
          <CollapsibleContent>
            <Card className="border-gray-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-medium text-gray-900">选择要显示的列</h4>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={handleSelectAll} className="border-gray-300 text-gray-700">
                      全选
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleDeselectAll} className="border-gray-300 text-gray-700">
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
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer text-gray-700"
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

        {/* 数据筛选内容 */}
        <Collapsible open={isFilterOpen} onOpenChange={setIsFilterOpen}>
          <CollapsibleContent>
            <Card className="border-gray-200">
              <CardContent className="p-4">
                <DataFilter
                  columns={allColumns}
                  filters={filters}
                  onFiltersChange={setFilters}
                  isEmbedded={true}
                />
              </CardContent>
            </Card>
          </CollapsibleContent>
        </Collapsible>

        {/* 数据导出内容 */}
        <Collapsible open={isExportOpen} onOpenChange={setIsExportOpen}>
          <CollapsibleContent>
            <DataExporter
              data={data}
              visibleColumns={visibleColumnsList}
              displayData={displayData}
              fileName={fileName}
            />
          </CollapsibleContent>
        </Collapsible>
      </div>

      {/* 数据表格 - 支持水平滚动，固定行高 */}
      <Card className="border-gray-200">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <div className="min-w-full">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900 border-r border-gray-200 sticky left-0 bg-gray-50 z-10 min-w-[80px] h-12">
                      行号
                    </th>
                    {visibleColumnsList.map((column, index) => (
                      <th
                        key={column}
                        className="px-4 py-3 text-left text-sm font-semibold text-gray-900 border-r border-gray-200 min-w-[150px] max-w-[200px] cursor-pointer hover:bg-gray-100 transition-colors group h-12"
                        onClick={() => handleColumnHeaderClick(column)}
                        title="点击进行列批量编辑"
                      >
                        <div className="flex flex-col h-full justify-center">
                          <div className="flex items-center justify-between">
                            <span className="truncate">{column}</span>
                            <Edit className="h-3 w-3 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                          <span className="text-xs text-gray-500 font-normal">
                            列 {range.startCol + allColumns.indexOf(column) + 1} - 点击批量编辑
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
                      className={`border-b border-gray-100 hover:bg-gray-50 h-10 ${
                        rowIndex % 2 === 0 ? 'bg-white' : 'bg-gray-25'
                      }`}
                    >
                      <td className="px-4 py-2 text-sm font-medium text-gray-600 border-r border-gray-200 sticky left-0 bg-inherit z-10 h-10">
                        {row.__rowIndex + 1}
                      </td>
                      {visibleColumnsList.map((column, colIndex) => (
                        <td
                          key={`${row.__rowIndex}-${column}`}
                          className="px-4 py-2 text-sm text-gray-900 border-r border-gray-200 min-w-[150px] max-w-[200px] cursor-pointer hover:bg-gray-50 transition-colors h-10"
                          onClick={() => handleCellClick(row[column], row.__rowIndex, column, colIndex)}
                        >
                          <div className="truncate leading-6 h-6 overflow-hidden">
                            {row[column] !== null && row[column] !== undefined && row[column] !== '' ? 
                              String(row[column]) : 
                              <span className="text-gray-400 italic">空</span>
                            }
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
              <p>没有符合筛选条件的数据</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 单元格预览与编辑对话框 */}
      <CellPreviewDialog
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        cellData={selectedCell}
        onSave={handleSave}
      />

      {/* 列批量编辑对话框 */}
      <ColumnBatchEditDialog
        isOpen={isColumnEditOpen}
        onClose={handleCloseColumnEdit}
        columnData={selectedColumnData}
        onApply={handleColumnBatchEdit}
      />
    </div>
  );
};

export default DataViewer;
