import React, { useState, useRef, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Copy, Edit, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const CellPreviewDialog = ({ isOpen, onClose, cellData, onSave }) => {
  const { content, rowIndex, columnName, position, allColumns } = cellData || {};
  const [isEditingContent, setIsEditingContent] = useState(false);
  const [isEditingColumn, setIsEditingColumn] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [editColumnName, setEditColumnName] = useState('');
  const [currentContent, setCurrentContent] = useState('');
  const [currentColumnName, setCurrentColumnName] = useState('');
  const contentInputRef = useRef(null);
  const columnInputRef = useRef(null);

  // 监听 cellData 变化，实时更新显示内容
  useEffect(() => {
    if (cellData) {
      const newContent = content || '';
      const newColumnName = columnName || '';
      
      setEditContent(newContent);
      setEditColumnName(newColumnName);
      setCurrentContent(newContent);
      setCurrentColumnName(newColumnName);
    }
  }, [cellData, content, columnName]);

  useEffect(() => {
    if (isEditingContent && contentInputRef.current) {
      contentInputRef.current.focus();
      contentInputRef.current.select();
    }
  }, [isEditingContent]);

  useEffect(() => {
    if (isEditingColumn && columnInputRef.current) {
      columnInputRef.current.focus();
      columnInputRef.current.select();
    }
  }, [isEditingColumn]);

  const copyToClipboard = () => {
    if (currentContent) {
      navigator.clipboard.writeText(String(currentContent));
    }
  };

  // 自动保存内容 - 当输入框失去焦点或按回车时
  const handleAutoSaveContent = () => {
    if (onSave && editContent !== currentContent) {
      onSave('content', rowIndex, currentColumnName, editContent);
      setCurrentContent(editContent);
    }
    setIsEditingContent(false);
  };

  // 自动保存列名 - 当输入框失去焦点或按回车时
  const handleAutoSaveColumnName = () => {
    if (onSave && editColumnName.trim() && editColumnName !== currentColumnName) {
      // 检查新列名是否已存在
      if (allColumns && allColumns.includes(editColumnName.trim())) {
        alert('列名已存在，请使用其他名称');
        setEditColumnName(currentColumnName);
        setIsEditingColumn(false);
        return;
      }
      onSave('column', rowIndex, currentColumnName, editColumnName.trim());
      setCurrentColumnName(editColumnName.trim());
    }
    setIsEditingColumn(false);
  };

  const handleCancelContentEdit = () => {
    setEditContent(currentContent);
    setIsEditingContent(false);
  };

  const handleCancelColumnEdit = () => {
    setEditColumnName(currentColumnName);
    setIsEditingColumn(false);
  };

  const handleKeyDown = (e, type) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (type === 'content') {
        handleAutoSaveContent();
      } else if (type === 'column') {
        handleAutoSaveColumnName();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (type === 'content') {
        handleCancelContentEdit();
      } else if (type === 'column') {
        handleCancelColumnEdit();
      }
    }
  };

  // 实时保存内容变化
  const handleContentChange = (e) => {
    setEditContent(e.target.value);
  };

  const handleColumnNameChange = (e) => {
    setEditColumnName(e.target.value);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>单元格预览与编辑</span>
            {position && (
              <Badge variant="outline">
                第 {position.row} 行，第 {position.col} 列
              </Badge>
            )}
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
              <Label className="text-sm font-medium text-gray-600">列名</Label>
              <div className="flex items-center gap-2">
                {isEditingColumn ? (
                  <div className="flex items-center gap-1 flex-1">
                    <Input
                      ref={columnInputRef}
                      value={editColumnName}
                      onChange={handleColumnNameChange}
                      onKeyDown={(e) => handleKeyDown(e, 'column')}
                      onBlur={handleAutoSaveColumnName}
                      className="text-sm"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleAutoSaveColumnName}
                      className="h-8 w-8 p-0"
                    >
                      <Check className="h-3 w-3 text-green-600" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleCancelColumnEdit}
                      className="h-8 w-8 p-0"
                    >
                      <X className="h-3 w-3 text-red-600" />
                    </Button>
                  </div>
                ) : (
                  <div 
                    className="p-2 bg-gray-50 rounded text-sm flex items-center justify-between cursor-pointer hover:bg-gray-100 flex-1"
                    onDoubleClick={() => setIsEditingColumn(true)}
                  >
                    <span>{currentColumnName}</span>
                    <Edit className="h-3 w-3 text-gray-400" />
                  </div>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">双击编辑列名，输入完成后自动保存</p>
            </div>
          </div>

          {/* 内容显示与编辑 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-sm font-medium text-gray-600">内容</Label>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyToClipboard}
                  className="flex items-center gap-1"
                >
                  <Copy className="h-3 w-3" />
                  复制
                </Button>
                {!isEditingContent && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingContent(true)}
                    className="flex items-center gap-1"
                  >
                    <Edit className="h-3 w-3" />
                    编辑
                  </Button>
                )}
              </div>
            </div>
            
            {isEditingContent ? (
              <div className="space-y-2">
                <div className="border rounded-lg">
                  <textarea
                    ref={contentInputRef}
                    value={editContent}
                    onChange={handleContentChange}
                    onBlur={handleAutoSaveContent}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && e.ctrlKey) {
                        e.preventDefault();
                        handleAutoSaveContent();
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        handleCancelContentEdit();
                      }
                    }}
                    className="w-full h-64 p-4 text-sm resize-none border-none outline-none rounded-lg"
                    placeholder="输入单元格内容..."
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCancelContentEdit}
                  >
                    取消
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleAutoSaveContent}
                  >
                    保存
                  </Button>
                </div>
                <p className="text-xs text-gray-500">
                  提示：输入完成后点击其他区域自动保存，或按 Ctrl+Enter 保存，按 Esc 取消
                </p>
              </div>
            ) : (
              <ScrollArea className="h-64 w-full border rounded-lg">
                <div 
                  className="p-4 cursor-pointer hover:bg-gray-50"
                  onDoubleClick={() => setIsEditingContent(true)}
                >
                  {currentContent !== null && currentContent !== undefined && currentContent !== '' ? (
                    <div className="whitespace-pre-wrap break-words break-all text-sm leading-relaxed">
                      {String(currentContent)}
                    </div>
                  ) : (
                    <div className="text-gray-400 italic text-sm">
                      此单元格为空，双击编辑
                    </div>
                  )}
                </div>
              </ScrollArea>
            )}
            {!isEditingContent && (
              <p className="text-xs text-gray-500 mt-1">双击内容区域编辑，输入完成后自动保存</p>
            )}
          </div>

          {/* 内容统计 */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-lg font-semibold">
                {currentContent ? String(currentContent).length : 0}
              </div>
              <div className="text-xs text-gray-500">字符数</div>
            </div>
            <div>
              <div className="text-lg font-semibold">
                {currentContent ? String(currentContent).split('\n').length : 0}
              </div>
              <div className="text-xs text-gray-500">行数</div>
            </div>
            <div>
              <div className="text-lg font-semibold">
                {currentContent ? String(currentContent).split(' ').filter(word => word.length > 0).length : 0}
              </div>
              <div className="text-xs text-gray-500">单词数</div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CellPreviewDialog;
