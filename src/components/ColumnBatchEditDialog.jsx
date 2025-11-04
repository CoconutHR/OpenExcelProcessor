import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Minus, Eye, Check } from 'lucide-react';

const ColumnBatchEditDialog = ({ isOpen, onClose, columnData, onApply }) => {
  const { columnName, sampleData, totalRows } = columnData || {};
  const [prefixText, setPrefixText] = useState('');
  const [suffixText, setSuffixText] = useState('');
  const [previewData, setPreviewData] = useState([]);

  // 当对话框打开时，生成预览数据
  useEffect(() => {
    if (isOpen && sampleData && sampleData.length > 0) {
      // 取前5行作为预览
      const preview = sampleData.slice(0, 5).map((item, index) => ({
        rowIndex: item.rowIndex,
        originalContent: item.content,
        newContent: `${prefixText}${item.content || ''}${suffixText}`
      }));
      setPreviewData(preview);
    }
  }, [isOpen, sampleData, prefixText, suffixText]);

  // 重置状态
  const handleClose = () => {
    setPrefixText('');
    setSuffixText('');
    setPreviewData([]);
    onClose();
  };

  // 应用批量编辑
  const handleApply = () => {
    if (onApply) {
      onApply(columnName, prefixText, suffixText);
    }
    handleClose();
  };

  // 实时更新预览
  const handlePrefixChange = (e) => {
    setPrefixText(e.target.value);
  };

  const handleSuffixChange = (e) => {
    setSuffixText(e.target.value);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            列批量编辑 - {columnName}
            <Badge variant="outline">
              共 {totalRows} 行
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* 编辑设置区域 */}
          <Card>
            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="prefix-input" className="text-sm font-medium">
                    起始前缀字符串
                  </Label>
                  <Input
                    id="prefix-input"
                    value={prefixText}
                    onChange={handlePrefixChange}
                    placeholder="在每个单元格内容前添加的文字"
                    className="mt-1"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    将在每个单元格内容的开头添加此文字
                  </p>
                </div>

                <div>
                  <Label htmlFor="suffix-input" className="text-sm font-medium">
                    结束后缀字符串
                  </Label>
                  <Input
                    id="suffix-input"
                    value={suffixText}
                    onChange={handleSuffixChange}
                    placeholder="在每个单元格内容后添加的文字"
                    className="mt-1"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    将在每个单元格内容的结尾添加此文字
                  </p>
                </div>
              </div>

              {/* 格式预览说明 */}
              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Eye className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-900">格式预览</span>
                </div>
                <div className="text-sm text-blue-800">
                  <span className="font-mono bg-white px-2 py-1 rounded border">
                    "{prefixText || '[前缀]'}" + 原内容 + "{suffixText || '[后缀]'}"
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 预览区域 */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-medium">预览效果（前5行）</h3>
              <Badge variant="secondary">
                {previewData.length} / {totalRows} 行预览
              </Badge>
            </div>

            <ScrollArea className="h-64 border rounded-lg">
              <div className="p-4">
                {previewData.length > 0 ? (
                  <div className="space-y-3">
                    {previewData.map((item, index) => (
                      <div key={index} className="border rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className="text-xs">
                            第 {item.rowIndex + 1} 行
                          </Badge>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <div className="text-xs font-medium text-gray-500 mb-1">原始内容:</div>
                            <div className="text-sm bg-gray-50 p-2 rounded min-h-[2rem] flex items-center">
                              <span className="break-words">
                                {item.originalContent !== null && 
                                 item.originalContent !== undefined && 
                                 item.originalContent !== '' ? 
                                  String(item.originalContent) : 
                                  <span className="text-gray-400 italic">空</span>
                                }
                              </span>
                            </div>
                          </div>
                          
                          <div>
                            <div className="text-xs font-medium text-gray-500 mb-1">编辑后:</div>
                            <div className="text-sm bg-green-50 p-2 rounded min-h-[2rem] flex items-center border border-green-200">
                              <span className="break-words">
                                {item.newContent}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <p>暂无预览数据</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>

          {/* 操作按钮 */}
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={handleClose}>
              取消
            </Button>
            <Button 
              onClick={handleApply}
              disabled={!prefixText && !suffixText}
              className="flex items-center gap-2"
            >
              <Check className="h-4 w-4" />
              应用到整列 ({totalRows} 行)
            </Button>
          </div>

          {/* 提示信息 */}
          <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg">
            <p>• 此操作将修改该列的所有 {totalRows} 行数据</p>
            <p>• 如果前缀和后缀都为空，则不会进行任何修改</p>
            <p>• 修改后可以通过单元格编辑功能进行进一步调整</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ColumnBatchEditDialog;
