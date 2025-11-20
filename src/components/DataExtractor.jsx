import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { CardContent, CardHeader, Card, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import React, { useMemo, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { SelectItem, Select, SelectContent, SelectValue, SelectTrigger } from '@/components/ui/select';
import { Copy, Search, X, Check, Columns, FileText, Plus, Download, ArrowRight, Key, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';

const DataExtractor = ({ data, onDataChange, selectedRange }) => {
  const [extractionType, setExtractionType] = useState('keyvalue');
  const [selectedCell, setSelectedCell] = useState(null);
  const [selectedColumn, setSelectedColumn] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [extractedKeyValues, setExtractedKeyValues] = useState([]);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [newColumnName, setNewColumnName] = useState('');
  
  // 新增状态：保留花括号选项和自定义分隔符
  const [keepBraces, setKeepBraces] = useState(false);
  const [customSeparator, setCustomSeparator] = useState(';');
  
  // 新增状态：分列提取模式
  const [enableSeparateColumns, setEnableSeparateColumns] = useState(false);
  const [columnPrefix, setColumnPrefix] = useState('');
  
  // 新增状态：单元格中不写入键
  const [excludeKeys, setExcludeKeys] = useState(false);

  // 获取可用的列
  const availableColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    return Object.keys(data[0]).filter(key => key !== '__rowIndex');
  }, [data]);

  // 获取显示的数据（根据选中范围）
  const displayData = useMemo(() => {
    if (!data || !selectedRange) return [];
    const { startRow, endRow } = selectedRange;
    return data.slice(startRow, endRow + 1);
  }, [data, selectedRange]);

  // 修复的键值对解析函数 - 正确处理嵌套花括号
  const parseKeyValuePairs = (content) => {
    if (!content) return [];
    
    const text = String(content);
    const keyValuePairs = [];
    
    // 改进的正则表达式，使用非贪婪匹配和更精确的模式
    // 匹配 {key:value} 格式，其中 value 可能包含嵌套的花括号
    let startIndex = 0;
    
    while (startIndex < text.length) {
      // 查找下一个开始的花括号
      const openBraceIndex = text.indexOf('{', startIndex);
      if (openBraceIndex === -1) break;
      
      // 查找冒号位置
      const colonIndex = text.indexOf(':', openBraceIndex + 1);
      if (colonIndex === -1) {
        startIndex = openBraceIndex + 1;
        continue;
      }
      
      // 提取键名
      const key = text.substring(openBraceIndex + 1, colonIndex).trim();
      if (!key) {
        startIndex = openBraceIndex + 1;
        continue;
      }
      
      // 从冒号后开始查找匹配的闭合花括号
      let braceCount = 1;
      let valueStartIndex = colonIndex + 1;
      let currentIndex = valueStartIndex;
      let closeBraceIndex = -1;
      
      // 逐字符扫描，正确计算花括号嵌套层级
      while (currentIndex < text.length && braceCount > 0) {
        const char = text[currentIndex];
        if (char === '{') {
          braceCount++;
        } else if (char === '}') {
          braceCount--;
          if (braceCount === 0) {
            closeBraceIndex = currentIndex;
            break;
          }
        }
        currentIndex++;
      }
      
      if (closeBraceIndex !== -1) {
        // 提取值（保留内部的花括号）
        const value = text.substring(valueStartIndex, closeBraceIndex).trim();
        const original = text.substring(openBraceIndex, closeBraceIndex + 1);
        
        keyValuePairs.push({ key, value, original });
        startIndex = closeBraceIndex + 1;
      } else {
        // 没有找到匹配的闭合花括号，跳过这个开始花括号
        startIndex = openBraceIndex + 1;
      }
    }
    
    return keyValuePairs;
  };

  // 按行关键字解析 - 修复空格匹配问题
  const parseByLineKeywords = (content, keywords) => {
    if (!content || !keywords) return '';
    
    const text = String(content);
    const lines = text.split('\n');
    // 保持关键词的原始格式，包括空格，不进行 trim 处理
    const keywordList = keywords.split(',').map(k => k).filter(k => k !== '');
    
    const matchedLines = lines.filter(line => {
      return keywordList.some(keyword => {
        // 直接进行字符串匹配，保持精确匹配包括空格
        return line.includes(keyword);
      });
    });
    
    return matchedLines.join('\n');
  };

  // 处理单元格选择（键值对模式）
  const handleCellSelect = (rowIndex, columnName) => {
    const cellContent = data[rowIndex][columnName];
    const keyValues = parseKeyValuePairs(cellContent);
    
    setSelectedCell({ rowIndex, columnName, content: cellContent });
    setExtractedKeyValues(keyValues);
    setSelectedKeys([]);
    setNewColumnName('');
    setColumnPrefix('');
  };

  // 处理键选择
  const handleKeySelection = (key, checked) => {
    if (checked) {
      setSelectedKeys(prev => [...prev, key]);
    } else {
      setSelectedKeys(prev => prev.filter(k => k !== key));
    }
  };

  // 全选键值对
  const handleSelectAllKeys = () => {
    const allKeys = extractedKeyValues.map(kv => kv.key);
    setSelectedKeys(allKeys);
  };

  // 全不选键值对
  const handleDeselectAllKeys = () => {
    setSelectedKeys([]);
  };

  // 处理分隔符输入，支持换行符
  const handleSeparatorChange = (value) => {
    // 将 \n 转换为实际的换行符
    const processedValue = value.replace(/\\n/g, '\n');
    setCustomSeparator(processedValue);
  };

  // 应用键值对提取到整列 - 支持分列模式和不写入键功能
  const applyKeyValueExtraction = () => {
    if (!selectedCell || selectedKeys.length === 0) {
      alert('请选择要提取的键');
      return;
    }

    // 验证列名输入
    if (enableSeparateColumns) {
      // 分列模式允许前缀为空
    } else {
      if (!newColumnName.trim()) {
        alert('请输入新列名');
        return;
      }
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];
    
    if (enableSeparateColumns) {
      // 分列模式：为每个键创建单独的列
      selectedKeys.forEach(selectedKey => {
        // 如果前缀为空，直接使用键名作为列名，否则添加前缀
        const newColName = columnPrefix.trim() ? `${columnPrefix.trim()}${selectedKey}` : selectedKey;
        
        updatedData.forEach(row => {
          const cellContent = row[columnName];
          const keyValues = parseKeyValuePairs(cellContent);
          const found = keyValues.find(kv => kv.key === selectedKey);
          
          if (found) {
            // 根据用户选择决定写入的内容格式
            if (excludeKeys) {
              // 只写入值
              row[newColName] = found.value;
            } else if (keepBraces) {
              // 保留花括号格式
              row[newColName] = `{${found.key}:${found.value}}`;
            } else {
              // 键:值格式
              row[newColName] = `${found.key}:${found.value}`;
            }
          } else {
            row[newColName] = '';
          }
        });
      });
    } else {
      // 合并模式：所有键值对合并到一个列
      updatedData.forEach(row => {
        const cellContent = row[columnName];
        const keyValues = parseKeyValuePairs(cellContent);
        
        // 提取选中的键值对
        const extractedValues = selectedKeys.map(selectedKey => {
          const found = keyValues.find(kv => kv.key === selectedKey);
          if (!found) return '';
          
          // 根据用户选择决定写入的内容格式
          if (excludeKeys) {
            // 只写入值
            return found.value;
          } else if (keepBraces) {
            // 保留花括号格式
            return `{${found.key}:${found.value}}`;
          } else {
            // 键:值格式
            return `${found.key}:${found.value}`;
          }
        }).filter(v => v).join(customSeparator);
        
        row[newColumnName.trim()] = extractedValues;
      });
    }

    onDataChange(updatedData);
    
    // 重置状态
    setSelectedCell(null);
    setExtractedKeyValues([]);
    setSelectedKeys([]);
    setNewColumnName('');
    setColumnPrefix('');
  };

  // 应用关键字提取到整列
  const applyKeywordExtraction = () => {
    if (!selectedColumn || !keywordInput.trim() || !newColumnName.trim()) {
      alert('请选择列、输入关键词并设置新列名');
      return;
    }

    const updatedData = [...data];
    
    // 为每一行添加新列
    updatedData.forEach(row => {
      const cellContent = row[selectedColumn];
      const extractedContent = parseByLineKeywords(cellContent, keywordInput);
      row[newColumnName.trim()] = extractedContent;
    });

    onDataChange(updatedData);
    
    // 重置状态
    setSelectedColumn('');
    setKeywordInput('');
    setNewColumnName('');
  };

  // 预览关键字提取结果
  const previewKeywordExtraction = () => {
    if (!selectedColumn || !keywordInput.trim()) return [];
    
    return displayData.slice(0, 3).map(row => {
      const cellContent = row[selectedColumn];
      const extractedContent = parseByLineKeywords(cellContent, keywordInput);
      return {
        original: cellContent,
        extracted: extractedContent,
        rowIndex: row.__rowIndex || 0
      };
    });
  };

  // 预览键值对提取结果 - 支持分列模式和不写入键功能
  const previewKeyValueExtraction = () => {
    if (!selectedCell || selectedKeys.length === 0) return '';
    
    const { columnName } = selectedCell;
    const sampleRow = data[selectedCell.rowIndex];
    const cellContent = sampleRow[columnName];
    const keyValues = parseKeyValuePairs(cellContent);
    
    if (enableSeparateColumns) {
      // 分列模式预览
      const previewColumns = selectedKeys.map(selectedKey => {
        const found = keyValues.find(kv => kv.key === selectedKey);
        const colName = columnPrefix.trim() ? `${columnPrefix.trim()}${selectedKey}` : selectedKey;
        if (!found) return `${colName}: [空]`;
        
        let value;
        if (excludeKeys) {
          // 只写入值
          value = found.value;
        } else if (keepBraces) {
          // 保留花括号格式
          value = `{${found.key}:${found.value}}`;
        } else {
          // 键:值格式
          value = `${found.key}:${found.value}`;
        }
        return `${colName}: ${value}`;
      });
      return previewColumns.join('\n');
    } else {
      // 合并模式预览
      const extractedValues = selectedKeys.map(selectedKey => {
        const found = keyValues.find(kv => kv.key === selectedKey);
        if (!found) return '';
        
        if (excludeKeys) {
          // 只写入值
          return found.value;
        } else if (keepBraces) {
          // 保留花括号格式
          return `{${found.key}:${found.value}}`;
        } else {
          // 键:值格式
          return `${found.key}:${found.value}`;
        }
      }).filter(v => v).join(customSeparator);
      
      return extractedValues;
    }
  };

  return (
    <Card className="w-full border-gray-200">
      <CardHeader className="border-b border-gray-100 bg-gray-50">
        <CardTitle className="flex items-center gap-3 text-gray-900">
          <div className="w-8 h-8 bg-gray-900 rounded-md flex items-center justify-center">
            <Search className="h-4 w-4 text-white" />
          </div>
          数据提取工具
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <Tabs value={extractionType} onValueChange={setExtractionType}>
          <TabsList className="grid w-full grid-cols-2 bg-gray-100">
            <TabsTrigger value="keyvalue" className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <Key className="h-4 w-4" />
              键值对解析
            </TabsTrigger>
            <TabsTrigger value="keyword" className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <FileText className="h-4 w-4" />
              行关键字解析
            </TabsTrigger>
          </TabsList>

          {/* 键值对解析 */}
          <TabsContent value="keyvalue" className="space-y-6 mt-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-3">键值对解析</h3>
              <p className="text-sm text-gray-600 mb-4">
                选择包含 {'{键:值}'} 格式数据的单元格，系统将自动解析并让您选择要提取的键值对。支持嵌套花括号的正确解析。
              </p>

              {/* 数据表格 - 用于选择单元格，优化横向滚动 */}
              <div className="border border-gray-200 rounded-lg mb-4">
                <div className="p-4 bg-gray-50 border-b border-gray-200">
                  <h4 className="font-medium text-gray-900">点击单元格进行键值对解析</h4>
                  <p className="text-sm text-gray-500 mt-1">表格支持左右滑动查看所有列，可以拖动横向滚动条</p>
                </div>
                
                {/* 优化的滚动容器 */}
                <div className="relative">
                  {/* 外层容器 - 控制高度和显示滚动条 */}
                  <div className="overflow-auto max-h-64" style={{ scrollbarWidth: 'thin' }}>
                    {/* 内层容器 - 确保最小宽度 */}
                    <div className="min-w-max">
                      <table className="w-full border-collapse">
                        <thead className="sticky top-0 z-10">
                          <tr className="border-b border-gray-200 bg-gray-50">
                            <th className="px-3 py-2 text-left text-sm font-semibold sticky left-0 bg-gray-50 z-20 border-r border-gray-200 min-w-[80px] shadow-sm text-gray-900">
                              行号
                            </th>
                            {availableColumns.map(col => (
                              <th key={col} className="px-3 py-2 text-left text-sm font-semibold min-w-[150px] max-w-[200px] border-r border-gray-200 bg-gray-50 text-gray-900">
                                <div className="flex flex-col">
                                  <span className="truncate font-semibold">{col}</span>
                                  <span className="text-xs text-gray-500 font-normal">
                                    列 {availableColumns.indexOf(col) + 1}
                                  </span>
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {displayData.map((row, index) => (
                            <tr key={row.__rowIndex || index} className="border-b border-gray-100 hover:bg-gray-50">
                              <td className="px-3 py-2 text-sm font-medium sticky left-0 bg-white z-10 border-r border-gray-200 shadow-sm text-gray-600">
                                {(row.__rowIndex || 0) + 1}
                              </td>
                              {availableColumns.map(col => (
                                <td
                                  key={col}
                                  className={`px-3 py-2 text-sm cursor-pointer hover:bg-gray-50 transition-colors border-r border-gray-200 min-w-[150px] max-w-[200px] ${
                                    selectedCell?.rowIndex === (row.__rowIndex || index) && 
                                    selectedCell?.columnName === col ? 'bg-gray-100' : ''
                                  }`}
                                  onClick={() => handleCellSelect(row.__rowIndex || index, col)}
                                >
                                  <div className="truncate text-gray-900">
                                    {row[col] ? String(row[col]).substring(0, 50) + (String(row[col]).length > 50 ? '...' : '') : ''}
                                  </div>
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  
                  {/* 滚动提示 */}
                  {availableColumns.length > 3 && (
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded pointer-events-none">
                      ← → 滚动查看更多列
                    </div>
                  )}
                </div>
              </div>

              {/* 解析结果 */}
              {selectedCell && (
                <div className="space-y-4">
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <h4 className="font-medium mb-2 text-gray-900">
                      已选择: 第 {selectedCell.rowIndex + 1} 行，{selectedCell.columnName} 列
                    </h4>
                    <p className="text-sm text-gray-600">
                      解析到 {extractedKeyValues.length} 个键值对
                    </p>
                  </div>

                  {extractedKeyValues.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium text-gray-900">选择要提取的键值对:</h4>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={handleSelectAllKeys} className="border-gray-300 text-gray-700">
                            全选
                          </Button>
                          <Button variant="outline" size="sm" onClick={handleDeselectAllKeys} className="border-gray-300 text-gray-700">
                            全不选
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                        {extractedKeyValues.map((kv, index) => (
                          <div key={index} className="flex items-start space-x-2 p-3 border border-gray-200 rounded-lg">
                            <Checkbox
                              id={`key-${index}`}
                              checked={selectedKeys.includes(kv.key)}
                              onCheckedChange={(checked) => handleKeySelection(kv.key, checked)}
                            />
                            <div className="flex-1 min-w-0">
                              <label htmlFor={`key-${index}`} className="cursor-pointer">
                                <div className="font-medium text-sm text-gray-900">{kv.key}</div>
                                <div className="text-xs text-gray-600 break-words">{kv.value}</div>
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>

                      {selectedKeys.length > 0 && (
                        <div className="space-y-4">
                          {/* 提取模式选择 */}
                          <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-4">
                            <div className="flex items-center justify-between">
                              <h5 className="font-medium text-sm text-gray-900">提取模式设置</h5>
                              <div className="flex items-center space-x-2">
                                <Columns className="h-4 w-4 text-gray-600" />
                                <Label htmlFor="separate-columns" className="text-sm cursor-pointer text-gray-700">
                                  分列提取模式
                                </Label>
                                <Switch
                                  id="separate-columns"
                                  checked={enableSeparateColumns}
                                  onCheckedChange={setEnableSeparateColumns}
                                />
                              </div>
                            </div>
                            
                            <div className="p-3 bg-white border border-gray-200 rounded-lg">
                              <div className="text-sm text-gray-700 space-y-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">
                                    {enableSeparateColumns ? '分列模式' : '合并模式'}
                                  </span>
                                </div>
                                <p className="text-xs">
                                  {enableSeparateColumns 
                                    ? '为每个选中的键创建单独的列，便于后续数据分析和筛选'
                                    : '将所有选中的键值对合并到一个列中，使用自定义分隔符分隔'
                                  }
                                </p>
                              </div>
                            </div>

                            {/* 列名设置 */}
                            {enableSeparateColumns ? (
                              <div className="space-y-2">
                                <Label htmlFor="column-prefix" className="text-sm text-gray-700">
                                  列名前缀（可选）
                                </Label>
                                <Input
                                  id="column-prefix"
                                  value={columnPrefix}
                                  onChange={(e) => setColumnPrefix(e.target.value)}
                                  placeholder="输入列名前缀，留空则直接使用键名"
                                  className="flex-1 border-gray-300"
                                />
                                <p className="text-xs text-gray-500">
                                  {columnPrefix.trim() 
                                    ? `将为每个键创建列：${columnPrefix.trim()}键名`
                                    : '将直接使用键名作为列名'
                                  }
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <Label htmlFor="new-column-name" className="text-sm text-gray-700">
                                  新列名称
                                </Label>
                                <Input
                                  id="new-column-name"
                                  value={newColumnName}
                                  onChange={(e) => setNewColumnName(e.target.value)}
                                  placeholder="输入新列的名称"
                                  className="flex-1 border-gray-300"
                                />
                              </div>
                            )}
                            
                            {/* 格式选项 */}
                            <div className="space-y-3">
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id="keep-braces"
                                  checked={keepBraces}
                                  onCheckedChange={setKeepBraces}
                                />
                                <label htmlFor="keep-braces" className="text-sm cursor-pointer text-gray-700">
                                  保留原始花括号格式 {'{键:值}'}
                                </label>
                              </div>
                              
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id="exclude-keys"
                                  checked={excludeKeys}
                                  onCheckedChange={setExcludeKeys}
                                />
                                <label htmlFor="exclude-keys" className="text-sm cursor-pointer text-gray-700">
                                  单元格中不写入键
                                </label>
                              </div>
                              
                              <div className="text-xs text-gray-500 bg-white p-2 rounded border">
                                <p><strong>格式说明：</strong></p>
                                <p>• 默认格式：键:值</p>
                                <p>• 保留花括号：{'{键:值}'}</p>
                                <p>• 不写入键：值（仅写入值部分）</p>
                                <p>注意：不写入键选项优先级最高，勾选后将忽略花括号选项</p>
                              </div>
                            </div>
                            
                            {/* 分隔符设置 - 仅在合并模式下显示 */}
                            {!enableSeparateColumns && (
                              <div className="space-y-2">
                                <Label htmlFor="separator" className="text-sm text-gray-700">
                                  多个键值对的分隔符
                                </Label>
                                <div className="flex gap-2">
                                  <Input
                                    id="separator"
                                    value={customSeparator}
                                    onChange={(e) => handleSeparatorChange(e.target.value)}
                                    placeholder="输入分隔符"
                                    className="flex-1 border-gray-300"
                                  />
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setCustomSeparator('\n')}
                                    className="whitespace-nowrap border-gray-300 text-gray-700"
                                  >
                                    换行
                                  </Button>
                                </div>
                                <p className="text-xs text-gray-500">
                                  支持输入 \n 表示换行符，或点击"换行"按钮快速设置
                                </p>
                              </div>
                            )}
                            
                            {/* 预览效果 */}
                            {selectedKeys.length > 0 && (
                              <div className="space-y-2">
                                <Label className="text-sm text-gray-700">预览效果:</Label>
                                <div className="p-2 bg-white border border-gray-200 rounded text-sm font-mono whitespace-pre-wrap">
                                  {previewKeyValueExtraction() || '暂无预览'}
                                </div>
                              </div>
                            )}
                          </div>

                          <Button 
                            onClick={applyKeyValueExtraction}
                            disabled={!enableSeparateColumns && !newColumnName.trim()}
                            className="w-full bg-gray-900 hover:bg-gray-800 text-white"
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            {enableSeparateColumns 
                              ? `应用分列提取 (${selectedKeys.length} 个键 → ${selectedKeys.length} 列)`
                              : `应用合并提取 (${selectedKeys.length} 个键 → 1 列)`
                            }
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {extractedKeyValues.length === 0 && (
                    <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <p className="text-sm text-yellow-800">
                        未在此单元格中找到 {'{键:值}'} 格式的数据
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </TabsContent>

          {/* 行关键字解析 */}
          <TabsContent value="keyword" className="space-y-6 mt-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-3">行关键字解析</h3>
              <p className="text-sm text-gray-600 mb-4">
                选择要解析的列，输入关键词（用逗号分隔，支持精确空格匹配），系统将提取包含这些关键词的行
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label htmlFor="column-select" className="text-gray-700">选择列</Label>
                  <Select value={selectedColumn} onValueChange={setSelectedColumn}>
                    <SelectTrigger className="border-gray-300">
                      <SelectValue placeholder="选择要解析的列" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableColumns.map(col => (
                        <SelectItem key={col} value={col}>
                          {col}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="keywords" className="text-gray-700">关键词</Label>
                  <Input
                    id="keywords"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    placeholder="输入关键词，用逗号分隔，支持精确空格匹配"
                    className="border-gray-300"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    例如：商家 ,订单号,状态（支持精确匹配包含空格的关键词，不会自动去除空格）
                  </p>
                </div>
              </div>

              {/* 预览结果 */}
              {selectedColumn && keywordInput && (
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium mb-3 text-gray-900">预览结果 (前3行):</h4>
                    <div className="space-y-3">
                      {previewKeywordExtraction().map((preview, index) => (
                        <div key={index} className="border border-gray-200 rounded-lg p-3">
                          <div className="text-sm text-gray-600 mb-2">
                            第 {preview.rowIndex + 1} 行
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <div className="text-xs font-medium text-gray-500 mb-1">原始内容:</div>
                              <div className="text-sm bg-gray-50 border border-gray-200 p-2 rounded max-h-20 overflow-y-auto">
                                <div className="whitespace-pre-wrap">
                                  {preview.original ? String(preview.original).substring(0, 200) + 
                                    (String(preview.original).length > 200 ? '...' : '') : '空'}
                                </div>
                              </div>
                            </div>
                            <div>
                              <div className="text-xs font-medium text-gray-500 mb-1">提取结果:</div>
                              <div className="text-sm bg-green-50 border border-green-200 p-2 rounded max-h-20 overflow-y-auto">
                                <div className="whitespace-pre-wrap">
                                  {preview.extracted || '无匹配内容'}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="keyword-column-name" className="text-gray-700">新列名称</Label>
                    <Input
                      id="keyword-column-name"
                      value={newColumnName}
                      onChange={(e) => setNewColumnName(e.target.value)}
                      placeholder="输入新列的名称"
                      className="mt-1 border-gray-300"
                    />
                  </div>

                  <Button 
                    onClick={applyKeywordExtraction}
                    disabled={!newColumnName.trim()}
                    className="w-full bg-gray-900 hover:bg-gray-800 text-white"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    应用行关键字解析规则到整列
                  </Button>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default DataExtractor;
