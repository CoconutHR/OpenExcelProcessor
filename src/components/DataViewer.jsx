import RangeSelector from '@/components/RangeSelector';
import { CardContent, Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import ColumnBatchEditDialog from '@/components/ColumnBatchEditDialog';
import { CollapsibleContent, Collapsible, CollapsibleTrigger } from '@/components/ui/collapsible';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CellPreviewDialog from '@/components/CellPreviewDialog';
import DataFilter from '@/components/DataFilter';
import { Badge } from '@/components/ui/badge';
import { Eye, Filter, Settings2, Edit, Download } from 'lucide-react';
import DataExporter from '@/components/DataExporter';
import { Button } from '@/components/ui/button';

const ROW_HEIGHT = 40;
const VIRTUAL_OVERSCAN = 12;
const VIRTUAL_THRESHOLD = 200;
const COLUMN_BATCH_SIZE = 1500;

const yieldToMain = () => new Promise(resolve => setTimeout(resolve, 0));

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
  const [tableScrollTop, setTableScrollTop] = useState(0);

  const tableContainerRef = useRef(null);

  const allColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    const { startCol, endCol } = range;
    const allCols = data[0] ? Object.keys(data[0]).filter(key => key !== '__rowIndex') : [];
    return allCols.slice(startCol, endCol + 1);
  }, [data, range]);

  useEffect(() => {
    if (data && data.length > 0 && onRangeChange) {
      const totalColumns = Object.keys(data[0]).filter(key => key !== '__rowIndex').length;

      if (totalColumns > range.endCol + 1) {
        const newRange = {
          ...range,
          endCol: totalColumns - 1
        };
        onRangeChange(newRange);
      }
    }
  }, [data, range, onRangeChange]);

  useEffect(() => {
    if (allColumns.length > 0) {
      const initialVisibility = {};
      allColumns.forEach(col => {
        initialVisibility[col] = true;
      });
      setVisibleColumns(initialVisibility);
    }
  }, [allColumns]);

  useEffect(() => {
    if (selectedCell && data && data.length > 0) {
      const { rowIndex, columnName } = selectedCell;
      if (data[rowIndex] && data[rowIndex][columnName] !== undefined) {
        setSelectedCell(prev => ({
          ...prev,
          content: data[rowIndex][columnName],
          columnName,
          allColumns
        }));
      }
    }
  }, [data, selectedCell?.rowIndex, selectedCell?.columnName, allColumns]);

  const applyFilters = useCallback((row) => {
    if (filters.length === 0) return true;

    return filters.every(filter => {
      const cellValue = String(row?.[filter.column] || '');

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
  }, [filters]);

  const displayRowIndexes = useMemo(() => {
    if (!data || data.length === 0) return [];

    const start = Math.max(0, range.startRow);
    const end = Math.min(data.length - 1, range.endRow);
    if (end < start) return [];

    const result = [];
    for (let i = start; i <= end; i++) {
      if (applyFilters(data[i])) {
        result.push(i);
      }
    }

    return result;
  }, [data, range.startRow, range.endRow, applyFilters]);

  const visibleColumnsList = useMemo(() => {
    return allColumns.filter(col => visibleColumns[col]);
  }, [allColumns, visibleColumns]);

  const shouldVirtualize = displayRowIndexes.length > VIRTUAL_THRESHOLD;
  const viewportHeight = shouldVirtualize
    ? 560
    : Math.min(560, Math.max(240, displayRowIndexes.length * ROW_HEIGHT + 2));

  const virtualStartIndex = shouldVirtualize
    ? Math.max(0, Math.floor(tableScrollTop / ROW_HEIGHT) - VIRTUAL_OVERSCAN)
    : 0;

  const virtualVisibleCount = shouldVirtualize
    ? Math.ceil(viewportHeight / ROW_HEIGHT) + VIRTUAL_OVERSCAN * 2
    : displayRowIndexes.length;

  const virtualEndIndex = shouldVirtualize
    ? Math.min(displayRowIndexes.length, virtualStartIndex + virtualVisibleCount)
    : displayRowIndexes.length;

  const renderRowIndexes = shouldVirtualize
    ? displayRowIndexes.slice(virtualStartIndex, virtualEndIndex)
    : displayRowIndexes;

  const topSpacerHeight = shouldVirtualize ? virtualStartIndex * ROW_HEIGHT : 0;
  const bottomSpacerHeight = shouldVirtualize ? (displayRowIndexes.length - virtualEndIndex) * ROW_HEIGHT : 0;

  const handleTableScroll = useCallback((e) => {
    setTableScrollTop(e.currentTarget.scrollTop);
  }, []);

  useEffect(() => {
    setTableScrollTop(0);
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTop = 0;
    }
  }, [range.startRow, range.endRow, filters, visibleColumnsList.length]);

  const handleCellClick = (content, rowIndex, columnName) => {
    const cellData = {
      content,
      rowIndex,
      columnName,
      position: {
        row: rowIndex + 1,
        col: range.startCol + allColumns.indexOf(columnName) + 1
      },
      allColumns
    };
    setSelectedCell(cellData);
    setIsDialogOpen(true);
  };

  const handleColumnHeaderClick = (columnName) => {
    const sampleLimit = Math.min(data.length, 1000);
    const columnSampleData = [];
    for (let i = 0; i < sampleLimit; i++) {
      columnSampleData.push({
        rowIndex: i,
        content: data[i]?.[columnName]
      });
    }

    setSelectedColumnData({
      columnName,
      sampleData: columnSampleData,
      totalRows: data.length
    });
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
      if (updatedData[rowIndex]) {
        updatedData[rowIndex] = {
          ...updatedData[rowIndex],
          [columnName]: newValue
        };
      }
    } else if (type === 'column') {
      for (let i = 0; i < updatedData.length; i++) {
        const row = updatedData[i];
        if (row[columnName] !== undefined) {
          const originalKeys = Object.keys(row);
          const newRow = {};

          for (let j = 0; j < originalKeys.length; j++) {
            const key = originalKeys[j];
            if (key === columnName) {
              newRow[newValue] = row[key];
            } else {
              newRow[key] = row[key];
            }
          }

          updatedData[i] = newRow;
        }
      }
    }

    onDataChange(updatedData);
  };

  const handleColumnBatchEdit = useCallback(async (columnName, operationType, params) => {
    if (!onDataChange) return;

    const updatedData = [...data];

    if (operationType === 'prefix') {
      const { prefixText, suffixText } = params;
      if (!prefixText && !suffixText) return;

      for (let i = 0; i < updatedData.length; i += COLUMN_BATCH_SIZE) {
        const end = Math.min(i + COLUMN_BATCH_SIZE, updatedData.length);
        for (let j = i; j < end; j++) {
          const row = updatedData[j];
          if (row[columnName] !== undefined) {
            const originalContent = row[columnName] || '';
            row[columnName] = `${prefixText}${originalContent}${suffixText}`;
          }
        }

        if (end < updatedData.length) {
          await yieldToMain();
        }
      }
    } else if (operationType === 'replace') {
      const { findText, replaceText } = params;
      if (findText === '') return;

      for (let i = 0; i < updatedData.length; i += COLUMN_BATCH_SIZE) {
        const end = Math.min(i + COLUMN_BATCH_SIZE, updatedData.length);
        for (let j = i; j < end; j++) {
          const row = updatedData[j];
          if (row[columnName] !== undefined) {
            const originalContent = String(row[columnName] || '');
            row[columnName] = originalContent.split(findText).join(replaceText);
          }
        }

        if (end < updatedData.length) {
          await yieldToMain();
        }
      }
    }

    onDataChange(updatedData);
  }, [data, onDataChange]);

  const getButtonVariant = (isOpen) => {
    return isOpen ? 'default' : 'outline';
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
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div className="flex flex-wrap gap-3">
          <Badge variant="secondary" className="bg-gray-100 text-gray-700 border-gray-200">
            总行数: {data.length}
          </Badge>
          <Badge variant="secondary" className="bg-gray-100 text-gray-700 border-gray-200">
            显示行数: {displayRowIndexes.length}
          </Badge>
          <Badge variant="secondary" className="bg-gray-100 text-gray-700 border-gray-200">
            可见列数: {visibleColumnsList.length}/{allColumns.length}
          </Badge>
          {filters.length > 0 && (
            <Badge variant="outline" className="flex items-center gap-1 border-blue-300 text-blue-700 bg-blue-50">
              <Filter className="h-3 w-3" />
              已应用 {filters.length} 个筛选条件
            </Badge>
          )}
          <Badge variant="outline" className="flex items-center gap-1 border-gray-300 text-gray-600">
            <Eye className="h-3 w-3" />
            单击单元格查看详情，点击表头批量编辑列
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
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
                    variant={isFilterOpen ? 'secondary' : 'default'}
                    className={`ml-1 ${isFilterOpen ? 'bg-white text-gray-900' : 'bg-gray-100 text-gray-700'}`}
                  >
                    {filters.length}
                  </Badge>
                )}
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </div>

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

      <div className="space-y-3">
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

        <Collapsible open={isExportOpen} onOpenChange={setIsExportOpen}>
          <CollapsibleContent>
            <DataExporter
              data={data}
              visibleColumns={visibleColumnsList}
              displayRowIndexes={displayRowIndexes}
              fileName={fileName}
              filters={filters}
            />
          </CollapsibleContent>
        </Collapsible>
      </div>

      <Card className="border-gray-200">
        <CardContent className="p-0">
          <div
            ref={tableContainerRef}
            className="overflow-auto"
            onScroll={handleTableScroll}
            style={{ maxHeight: `${viewportHeight}px` }}
          >
            <div className="min-w-full">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 z-20">
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900 border-r border-gray-200 sticky left-0 bg-gray-50 z-30 min-w-[80px] h-12">
                      行号
                    </th>
                    {visibleColumnsList.map((column) => (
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
                  {topSpacerHeight > 0 && (
                    <tr style={{ height: `${topSpacerHeight}px` }}>
                      <td colSpan={visibleColumnsList.length + 1} className="p-0 border-0" />
                    </tr>
                  )}

                  {renderRowIndexes.map((actualRowIndex, idx) => {
                    const row = data[actualRowIndex] || {};
                    const visualIndex = shouldVirtualize ? virtualStartIndex + idx : idx;
                    const rowBgClass = visualIndex % 2 === 0 ? 'bg-white' : 'bg-gray-25';

                    return (
                      <tr
                        key={actualRowIndex}
                        className={`border-b border-gray-100 hover:bg-gray-50 h-10 ${rowBgClass}`}
                      >
                        <td className={`px-4 py-2 text-sm font-medium text-gray-600 border-r border-gray-200 sticky left-0 z-10 h-10 ${rowBgClass}`}>
                          {actualRowIndex + 1}
                        </td>
                        {visibleColumnsList.map((column, colIndex) => (
                          <td
                            key={`${actualRowIndex}-${column}`}
                            className="px-4 py-2 text-sm text-gray-900 border-r border-gray-200 min-w-[150px] max-w-[200px] cursor-pointer hover:bg-gray-50 transition-colors h-10"
                            onClick={() => handleCellClick(row[column], actualRowIndex, column, colIndex)}
                          >
                            <div className="truncate leading-6 h-6 overflow-hidden">
                              {row[column] !== null && row[column] !== undefined && row[column] !== ''
                                ? String(row[column])
                                : <span className="text-gray-400 italic">空</span>
                              }
                            </div>
                          </td>
                        ))}
                      </tr>
                    );
                  })}

                  {bottomSpacerHeight > 0 && (
                    <tr style={{ height: `${bottomSpacerHeight}px` }}>
                      <td colSpan={visibleColumnsList.length + 1} className="p-0 border-0" />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {displayRowIndexes.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <p>没有符合筛选条件的数据</p>
            </div>
          )}
        </CardContent>
      </Card>

      <CellPreviewDialog
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        cellData={selectedCell}
        onSave={handleSave}
      />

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
