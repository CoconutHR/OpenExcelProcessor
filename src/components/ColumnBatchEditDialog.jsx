import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Minus, Eye, Check, Replace, ArrowRight } from 'lucide-react';

const ColumnBatchEditDialog = ({ isOpen, onClose, columnData, onApply }) => {
  const { columnName, sampleData, totalRows } = columnData || {};
  const [activeTab, setActiveTab] = useState('prefix');
  
  // 前后缀功能状态
  const [prefixText, setPrefixText] = useState('');
  const [suffixText, setSuffixText] = useState('');
  
  // 批量替换功能状态
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [enableTextualNewlineConversion, setEnableTextualNewlineConversion] = useState(false);
  
  const [previewData, setPreviewData] = useState([]);

  // 处理查找文本，支持两种模式：
  // 1. 普通模式：\n 转换为真正的换行符
  // 2. 文本模式：保持 \n 为纯文本字符串
  const processFindText = (text) => {
    if (enableTextualNewlineConversion) {
      // 文本模式：不转换 \n，保持为纯文本
      return text;
    } else {
      // 普通模式：\n 转换为真正的换行符
      return text.replace(/\\n/g, '\n');
    }
  };

  // 处理替换文本，支持 \n 转换为真正的换行符
  const processReplaceText = (text) => {
    return text.replace(/\\n/g, '\n');
  };

  // 处理查找文本输入
  const handleFindTextChange = (value) => {
    setFindText(value);
  };

  // 当对话框打开时，生成预览数据
  useEffect(() => {
    if (isOpen && sampleData && sampleData.length > 0) {
      // 取前5行作为预览
      const preview = sampleData.slice(0, 5).map((item, index) => {
        const originalContent = item.content || '';
        let newContent = '';
        
        if (activeTab === 'prefix') {
          // 前后缀模式
          newContent = `${prefixText}${originalContent}${suffixText}`;
        } else {
          // 批量替换模式
          if (findText) {
            // 处理查找和替换文本
            const processedFindText = processFindText(findText);
            const processedReplaceText = processReplaceText(replaceText);
            newContent = String(originalContent).split(processedFindText).join(processedReplaceText);
          } else {
            newContent = originalContent;
          }
        }
        
        return {
          rowIndex: item.rowIndex,
          originalContent: originalContent,
          newContent: newContent
        };
      });
      setPreviewData(preview);
    }
  }, [isOpen, sampleData, prefixText, suffixText, findText, replaceText, activeTab, enableTextualNewlineConversion]);

  // 重置状态
  const handleClose = () => {
    setPrefixText('');
    setSuffixText('');
    setFindText('');
    setReplaceText('');
    setEnableTextualNewlineConversion(false);
    setPreviewData([]);
    setActiveTab('prefix');
    onClose();
  };

  // 应用批量编辑
  const handleApply = () => {
    if (onApply) {
      if (activeTab === 'prefix') {
        onApply(columnName, 'prefix', { prefixText, suffixText });
      } else {
        // 处理查找和替换文本
        const processedFindText = processFindText(findText);
        const processedReplaceText = processReplaceText(replaceText);
        onApply(columnName, 'replace', { 
          findText: processedFindText, 
          replaceText: processedReplaceText,
          enableTextualNewlineConversion 
        });
      }
    }
    handleClose();
  };

  // 检查是否可以应用
  const canApply = () => {
    if (activeTab === 'prefix') {
      return prefixText || suffixText;
    } else {
      return findText !== '';
    }
  };

  // 获取操作描述
  const getOperationDescription = () => {
    if (activeTab === 'prefix') {
      return `添加前缀"${prefixText}"和后缀"${suffixText}"`;
    } else {
      const processedFindText = processFindText(findText);
      const processedReplaceText = processReplaceText(replaceText);
      return `将"${processedFindText}"替换为"${processedReplaceText}"`;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            列批量编辑 - {columnName}
            <Badge variant="outline">
              共 {totalRows} 行
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col space-y-6">
          {/* 功能选择标签页 */}
          <div className="flex-shrink-0">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="prefix" className="flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  添加前后缀
                </TabsTrigger>
                <TabsTrigger value="replace" className="flex items-center gap-2">
                  <Replace className="h-4 w-4" />
                  批量替换
                </TabsTrigger>
              </TabsList>

              {/* 添加前后缀功能 */}
              <TabsContent value="prefix" className="space-y-4 mt-4">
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
                          onChange={(e) => setPrefixText(e.target.value)}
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
                          onChange={(e) => setSuffixText(e.target.value)}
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
              </TabsContent>

              {/* 批量替换功能 */}
              <TabsContent value="replace" className="space-y-4 mt-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="find-input" className="text-sm font-medium">
                          查找内容
                        </Label>
                        <Input
                          id="find-input"
                          value={findText}
                          onChange={(e) => handleFindTextChange(e.target.value)}
                          placeholder="输入要查找的字符串"
                          className="mt-1"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          要被替换的字符串，支持精确匹配包括空格
                        </p>
                      </div>

                      <div>
                        <Label htmlFor="replace-input" className="text-sm font-medium">
                          替换为
                        </Label>
                        <Input
                          id="replace-input"
                          value={replaceText}
                          onChange={(e) => setReplaceText(e.target.value)}
                          placeholder="替换后的内容（留空表示删除，支持\n表示换行）"
                          className="mt-1"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          新的字符串内容，留空表示删除查找到的内容，支持 \n 表示换行符
                        </p>
                      </div>
                    </div>

                    {/* 换行符处理选项 */}
                    <div className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                      <div className="flex items-center space-x-2 mb-2">
                        <Checkbox
                          id="textual-newline"
                          checked={enableTextualNewlineConversion}
                          onCheckedChange={setEnableTextualNewlineConversion}
                        />
                        <Label htmlFor="textual-newline" className="text-sm font-medium cursor-pointer">
                          文本模式：查找纯文本 "\n" 字符串（而非换行符）
                        </Label>
                      </div>
                      <div className="text-xs text-gray-600 space-y-1">
                        <p>• <strong>未勾选（默认）</strong>：查找框中的 \n 会被转换为真正的换行符进行匹配</p>
                        <p>• <strong>已勾选（文本模式）</strong>：查找框中的 \n 保持为纯文本字符串进行匹配</p>
                        <p>• <strong>替换框</strong>：无论哪种模式，\n 都会转换为真正的换行符</p>
                      </div>
                    </div>

                    {/* 替换预览说明 */}
                    <div className="mt-4 p-3 bg-green-50 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Replace className="h-4 w-4 text-green-600" />
                        <span className="text-sm font-medium text-green-900">替换规则</span>
                      </div>
                      <div className="text-sm text-green-800 flex items-center gap-2">
                        <span className="font-mono bg-white px-2 py-1 rounded border">
                          "{processFindText(findText) || '[查找内容]'}"
                        </span>
                        <ArrowRight className="h-3 w-3" />
                        <span className="font-mono bg-white px-2 py-1 rounded border">
                          "{processReplaceText(replaceText) || '[空]'}"
                        </span>
                      </div>
                      <p className="text-xs mt-2">
                        {enableTextualNewlineConversion 
                          ? '文本模式：查找纯文本 "\\n" 字符串，替换为真正的换行符或其他内容'
                          : '普通模式：支持将空格、换行符等特殊字符进行精确替换'
                        }
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* 预览区域 - 修复滚动问题 */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between mb-3 flex-shrink-0">
              <h3 className="text-lg font-medium">预览效果（前5行）</h3>
              <Badge variant="secondary">
                {previewData.length} / {totalRows} 行预览
              </Badge>
            </div>

            <div className="flex-1 border rounded-lg overflow-hidden">
              <ScrollArea className="h-full">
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
                                <span className="break-words whitespace-pre-wrap">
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
                                <span className="break-words whitespace-pre-wrap">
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
          </div>

          {/* 操作按钮和提示信息 - 固定在底部 */}
          <div className="flex-shrink-0 space-y-4">
            {/* 操作按钮 */}
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={handleClose}>
                取消
              </Button>
              <Button 
                onClick={handleApply}
                disabled={!canApply()}
                className="flex items-center gap-2"
              >
                <Check className="h-4 w-4" />
                应用到整列 ({totalRows} 行) - {getOperationDescription()}
              </Button>
            </div>

            {/* 提示信息 */}
            <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg">
              <p>• 此操作将修改该列的所有 {totalRows} 行数据</p>
              <p>• 前后缀功能：如果前缀和后缀都为空，则不会进行任何修改</p>
              <p>• 批量替换功能：查找和替换都支持将空格替换为空字符串，或任意字符串的精确替换</p>
              <p>• 换行符支持：替换文本中输入 \n 将自动转换为真正的换行符</p>
              <p>• 文本模式：勾选后可以查找纯文本 "\n" 字符串（如Excel中的文本内容），将其替换为真正的换行符</p>
              <p>• 修改后可以通过单元格编辑功能进行进一步调整</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ColumnBatchEditDialog;
