import React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { RotateCcw, Eye } from 'lucide-react';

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

  const presetRanges = [
    {
      name: '前10行',
      range: { startRow: 0, endRow: Math.min(9, maxRows - 1), startCol: 0, endCol: maxCols - 1 }
    },
    {
      name: '前5列',
      range: { startRow: 0, endRow: maxRows - 1, startCol: 0, endCol: Math.min(4, maxCols - 1) }
    },
    {
      name: '全部数据',
      range: { startRow: 0, endRow: maxRows - 1, startCol: 0, endCol: maxCols - 1 }
    }
  ];

  const selectedRowCount = range.endRow - range.startRow + 1;
  const selectedColCount = range.endCol - range.startCol + 1;

  return (
    <div className="space-y-6">
      {/* 当前选择状态 */}
      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-900">
            <Eye className="h-5 w-5" />
            当前选择范围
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
                {selectedRowCount * selectedColCount}
              </p>
              <p className="text-sm text-gray-600">个单元格</p>
            </div>
            <div className="text-center">
              <Badge variant="secondary" className="mb-1">覆盖率</Badge>
              <p className="text-lg font-semibold">
                {Math.round((selectedRowCount * selectedColCount) / (maxRows * maxCols) * 100)}%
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
              onClick={resetRange}
              className="flex items-center gap-1"
            >
              <RotateCcw className="h-3 w-3" />
              重置
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 精确范围设置 */}
      <Card>
        <CardHeader>
          <CardTitle>精确范围设置</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* 行范围设置 */}
          <div>
            <Label className="text-base font-medium mb-3 block">行范围设置</Label>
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

          {/* 列范围设置 */}
          <div>
            <Label className="text-base font-medium mb-3 block">列范围设置</Label>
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
                <p className="text-xs text-gray-500 mt-1">
                  {columns[range.startCol] || '未知列'}
                </p>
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
                <p className="text-xs text-gray-500 mt-1">
                  {columns[range.endCol] || '未知列'}
                </p>
              </div>
            </div>
          </div>

          {/* 选中的列预览 */}
          <div>
            <Label className="text-base font-medium mb-3 block">选中的列</Label>
            <div className="flex flex-wrap gap-2">
              {columns.slice(range.startCol, range.endCol + 1).map((col, index) => (
                <Badge key={index} variant="outline">
                  {col}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default RangeSelector;
