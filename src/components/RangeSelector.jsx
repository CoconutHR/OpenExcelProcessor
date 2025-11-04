import React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RotateCcw, Eye, RefreshCw } from 'lucide-react';

const RangeSelector = ({ data, range, onRangeChange }) => {
  if (!data || data.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>请先上传数据文件</p>
      </div>
    );
  }

  const maxRows = data.length;
  const maxCols = data[0] ? Object.keys(data[0]).filter(key => key !== '__rowIndex').length : 0;
  const columns = data[0] ? Object.keys(data[0]).filter(key => key !== '__rowIndex') : [];

  const handleRangeChange = (field, value) => {
    const numValue = parseInt(value) || 0;
    let newRange = { ...range };

    switch (field) {
      case 'startRow':
        newRange.startRow = Math.max(0, Math.min(numValue - 1, maxRows - 1));
        if (newRange.startRow > newRange.endRow) {
          newRange.endRow = newRange.startRow;
        }
        break;
      case 'endRow':
        newRange.endRow = Math.max(0, Math.min(numValue - 1, maxRows - 1));
        if (newRange.endRow < newRange.startRow) {
          newRange.startRow = newRange.endRow;
        }
        break;
      case 'startCol':
        newRange.startCol = Math.max(0, Math.min(numValue - 1, maxCols - 1));
        if (newRange.startCol > newRange.endCol) {
          newRange.endCol = newRange.startCol;
        }
        break;
      case 'endCol':
        newRange.endCol = Math.max(0, Math.min(numValue - 1, maxCols - 1));
        if (newRange.endCol < newRange.startCol) {
          newRange.startCol = newRange.endCol;
        }
        break;
    }

    onRangeChange(newRange);
  };

  const resetRange = () => {
    onRangeChange({
      startRow: 0,
      endRow: Math.min(maxRows - 1, 9),
      startCol: 0,
      endCol: maxCols - 1
    });
  };

  // 自动扩展到所有列
  const expandToAllColumns = () => {
    onRangeChange({
      ...range,
      startCol: 0,
      endCol: maxCols - 1
    });
  };

  const presetRanges = [
    {
      name: '前10行',
      range: { startRow: 0, endRow: Math.min(9, maxRows - 1), startCol: 0, endCol: maxCols - 1 }
    },
    {
      name: '前50行',
      range: { startRow: 0, endRow: Math.min(49, maxRows - 1), startCol: 0, endCol: maxCols - 1 }
    },
    {
      name: '全部数据',
      range: { startRow: 0, endRow: maxRows - 1, startCol: 0, endCol: maxCols - 1 }
    }
  ];

  const selectedRowCount = range.endRow - range.startRow + 1;
  const selectedColCount = range.endCol - range.startCol + 1;
  
  // 修复覆盖率计算 - 确保不会超过100%
  const totalCells = maxRows * maxCols;
  const selectedCells = selectedRowCount * selectedColCount;
  const coveragePercentage = totalCells > 0 ? Math.min(100, Math.round((selectedCells / totalCells) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* 当前选择状态 */}
      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-900">
            <Eye className="h-5 w-5" />
            当前显示范围
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <Badge variant="secondary" className="mb-1">行范围</Badge>
              <p className="text-lg font-semibold">
                {range.startRow + 1} - {range.endRow + 1}
              </p>
              <p className="text-sm text-gray-600">共 {selectedRowCount} 行</p>
            </div>
            <div className="text-center">
              <Badge variant="secondary" className="mb-1">列范围</Badge>
              <p className="text-lg font-semibold">
                {range.startCol + 1} - {range.endCol + 1}
              </p>
              <p className="text-sm text-gray-600">共 {selectedColCount} 列</p>
            </div>
            <div className="text-center">
              <Badge variant="secondary" className="mb-1">数据总量</Badge>
              <p className="text-lg font-semibold">
                {selectedCells}
              </p>
              <p className="text-sm text-gray-600">个单元格</p>
            </div>
            <div className="text-center">
              <Badge variant="secondary" className="mb-1">覆盖率</Badge>
              <p className="text-lg font-semibold">
                {coveragePercentage}%
              </p>
              <p className="text-sm text-gray-600">数据覆盖</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 快速预设 */}
      <Card>
        <CardHeader>
          <CardTitle>快速预设</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {presetRanges.map((preset, index) => (
              <Button
                key={index}
                variant="outline"
                size="sm"
                onClick={() => onRangeChange(preset.range)}
                className="flex-shrink-0"
              >
                {preset.name}
              </Button>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={expandToAllColumns}
              className="flex items-center gap-1"
            >
              <RefreshCw className="h-3 w-3" />
              显示所有列
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={resetRange}
              className="flex items-center gap-1"
            >
              <RotateCcw className="h-3 w-3" />
              重置
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 行显示设置 */}
      <Card>
        <CardHeader>
          <CardTitle>行显示设置</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <Label className="text-base font-medium mb-3 block">选择显示的行范围</Label>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startRow" className="text-sm">起始行</Label>
                <Input
                  id="startRow"
                  type="number"
                  min="1"
                  max={maxRows}
                  value={range.startRow + 1}
                  onChange={(e) => handleRangeChange('startRow', e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">范围: 1 - {maxRows}</p>
              </div>
              <div>
                <Label htmlFor="endRow" className="text-sm">结束行</Label>
                <Input
                  id="endRow"
                  type="number"
                  min="1"
                  max={maxRows}
                  value={range.endRow + 1}
                  onChange={(e) => handleRangeChange('endRow', e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">范围: 1 - {maxRows}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 列显示设置 */}
      <Card>
        <CardHeader>
          <CardTitle>列显示设置</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <Label className="text-base font-medium mb-3 block">选择显示的列范围</Label>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startCol" className="text-sm">起始列</Label>
                <Input
                  id="startCol"
                  type="number"
                  min="1"
                  max={maxCols}
                  value={range.startCol + 1}
                  onChange={(e) => handleRangeChange('startCol', e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">范围: 1 - {maxCols}</p>
              </div>
              <div>
                <Label htmlFor="endCol" className="text-sm">结束列</Label>
                <Input
                  id="endCol"
                  type="number"
                  min="1"
                  max={maxCols}
                  value={range.endCol + 1}
                  onChange={(e) => handleRangeChange('endCol', e.target.value)}
                  className="mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">范围: 1 - {maxCols}</p>
              </div>
            </div>
          </div>

          {/* 列信息提示 */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <RefreshCw className="h-4 w-4 text-yellow-600" />
              <span className="text-sm font-medium text-yellow-900">列范围提示</span>
            </div>
            <p className="text-sm text-yellow-800">
              当您添加新列后，系统会自动扩展列范围以包含所有新列。如果新列没有显示，请点击"显示所有列"按钮。
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default RangeSelector;
