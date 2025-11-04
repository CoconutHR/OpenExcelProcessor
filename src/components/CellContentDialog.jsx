import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Copy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CellContentDialog = ({ isOpen, onClose, cellData }) => {
  const { content, rowIndex, columnName, position } = cellData || {};

  const copyToClipboard = () => {
    if (content) {
      navigator.clipboard.writeText(String(content));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span>单元格内容详情</span>
              {position && (
                <Badge variant="outline">
                  第 {position.row} 行，第 {position.col} 列
                </Badge>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-6 w-6 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* 位置信息 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-600">行号</label>
              <div className="p-2 bg-gray-50 rounded text-sm">
                第 {rowIndex + 1} 行
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-600">列名</label>
              <div className="p-2 bg-gray-50 rounded text-sm">
                {columnName}
              </div>
            </div>
          </div>

          {/* 内容显示 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-600">内容</label>
              <Button
                variant="outline"
                size="sm"
                onClick={copyToClipboard}
                className="flex items-center gap-1"
              >
                <Copy className="h-3 w-3" />
                复制
              </Button>
            </div>
            <ScrollArea className="h-64 w-full border rounded-lg">
              <div className="p-4">
                {content !== null && content !== undefined && content !== '' ? (
                  <div className="whitespace-pre-wrap break-words text-sm">
                    {String(content)}
                  </div>
                ) : (
                  <div className="text-gray-400 italic text-sm">
                    此单元格为空
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>

          {/* 内容统计 */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-lg font-semibold">
                {content ? String(content).length : 0}
              </div>
              <div className="text-xs text-gray-500">字符数</div>
            </div>
            <div>
              <div className="text-lg font-semibold">
                {content ? String(content).split('\n').length : 0}
              </div>
              <div className="text-xs text-gray-500">行数</div>
            </div>
            <div>
              <div className="text-lg font-semibold">
                {content ? String(content).split(' ').filter(word => word.length > 0).length : 0}
              </div>
              <div className="text-xs text-gray-500">单词数</div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CellContentDialog;
