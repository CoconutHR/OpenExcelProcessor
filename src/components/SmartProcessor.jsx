import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Sparkles, Plus, Trash2, AlertCircle, Check } from 'lucide-react';

const SmartProcessor = ({ data, onDataChange, selectedRange }) => {
  const [selectedCell, setSelectedCell] = useState(null);
  const [parsedData, setParsedData] = useState(null);
  const [dataType, setDataType] = useState(null); // 'json' or 'jsonl'
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [customColumnNames, setCustomColumnNames] = useState({});
  
  // 删除功能状态
  const [deleteMode, setDeleteMode] = useState('specific'); // 'specific', 'keyKeyword', 'valueKeyword'
  const [keysToDelete, setKeysToDelete] = useState([]);
  const [keywordInput, setKeywordInput] = useState('');

  // 获取可用的列
  const availableColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    return Object.keys(data[0]).filter(key => key !== '__rowIndex');
  }, [data]);

  // 获取显示的数据
  const displayData = useMemo(() => {
    if (!data || !selectedRange) return [];
    const { startRow, endRow } = selectedRange;
    return data.slice(startRow, endRow + 1);
  }, [data, selectedRange]);

  // 处理转义字符
  const processEscapeCharacters = (text) => {
    if (typeof text !== 'string') return text;
    return text
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t')
      .replace(/\\r/g, '\r')
      .replace(/\\\\/g, '\\')
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'");
  };

  // 判断是否为 JSON 格式
  const isValidJSON = (str) => {
    try {
      const parsed = JSON.parse(str);
      return typeof parsed === 'object' && parsed !== null;
    } catch (e) {
      return false;
    }
  };

  // 判断是否为 JSONL 格式（包含 {key:value} 格式）
  const isJSONLFormat = (str) => {
    if (typeof str !== 'string') return false;
    // 检查是否包含 {key:value} 格式
    const jsonlPattern = /\{[^{}]+:[^{}]+\}/;
    return jsonlPattern.test(str);
  };

  // 解析 JSON 数据
  const parseJSON = (jsonString) => {
    try {
      const parsed = JSON.parse(jsonString);
      const keyValuePairs = [];
      
      const extractKeyValues = (obj, prefix = '') => {
        Object.entries(obj).forEach(([key, value]) => {
          const fullKey = prefix ? `${prefix}.${key}` : key;
          
          if (value && typeof value === 'object' && !Array.isArray(value)) {
            // 嵌套对象，递归处理
            extractKeyValues(value, fullKey);
          } else {
            // 处理值
            let processedValue = value;
            if (typeof value === 'string') {
              processedValue = processEscapeCharacters(value);
            } else if (Array.isArray(value)) {
              processedValue = JSON.stringify(value);
            } else if (typeof value === 'object' && value !== null) {
              processedValue = JSON.stringify(value);
            }
            
            keyValuePairs.push({
              key: fullKey,
              value: processedValue,
              originalValue: value
            });
          }
        });
      };
      
      extractKeyValues(parsed);
      return keyValuePairs;
    } catch (e) {
      return null;
    }
  };

  // 解析 JSONL 格式（{key:value} 格式）
  const parseJSONL = (content) => {
    if (!content) return [];
    
    const text = String(content);
    const keyValuePairs = [];
    let startIndex = 0;
    
    // 用于跟踪同名键的计数
    const keyCount = {};
    
    while (startIndex < text.length) {
      const openBraceIndex = text.indexOf('{', startIndex);
      if (openBraceIndex === -1) break;
      
      const colonIndex = text.indexOf(':', openBraceIndex + 1);
      if (colonIndex === -1) {
        startIndex = openBraceIndex + 1;
        continue;
      }
      
      const key = text.substring(openBraceIndex + 1, colonIndex).trim();
      if (!key) {
        startIndex = openBraceIndex + 1;
        continue;
      }
      
      let braceCount = 1;
      let valueStartIndex = colonIndex + 1;
      let currentIndex = valueStartIndex;
      let closeBraceIndex = -1;
      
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
        const value = text.substring(valueStartIndex, closeBraceIndex).trim();
        const original = text.substring(openBraceIndex, closeBraceIndex + 1);
        
        // 处理转义字符
        const processedValue = processEscapeCharacters(value);
        
        // 生成唯一标识符
        keyCount[key] = (keyCount[key] || 0) + 1;
        const uniqueId = `${key}_${keyCount[key]}_${openBraceIndex}`;
        
        keyValuePairs.push({ 
          key, 
          value: processedValue, 
          original,
          startIndex: openBraceIndex,
          endIndex: closeBraceIndex + 1,
          uniqueId,
          occurrence: keyCount[key]
        });
        startIndex = closeBraceIndex + 1;
      } else {
        startIndex = openBraceIndex + 1;
      }
    }
    
    return keyValuePairs;
  };

  // 处理单元格选择
  const handleCellSelect = (rowIndex, columnName) => {
    const cellContent = data[rowIndex][columnName];
    const cellString = String(cellContent || '');
    
    // 判断数据类型
    if (isValidJSON(cellString)) {
      // JSON 格式
      const parsed = parseJSON(cellString);
      if (parsed && parsed.length > 0) {
        setDataType('json');
        setParsedData(parsed);
        setSelectedCell({ rowIndex, columnName, content: cellContent });
        setSelectedKeys([]);
        setCustomColumnNames({});
        setKeysToDelete([]);
        setKeywordInput('');
        return;
      }
    }
    
    if (isJSONLFormat(cellString)) {
      // JSONL 格式
      const parsed = parseJSONL(cellString);
      if (parsed.length > 0) {
        setDataType('jsonl');
        setParsedData(parsed);
        setSelectedCell({ rowIndex, columnName, content: cellContent });
        setSelectedKeys([]);
        setCustomColumnNames({});
        setKeysToDelete([]);
        setKeywordInput('');
        return;
      }
    }
    
    // 无法识别的格式
    setDataType(null);
    setParsedData(null);
    setSelectedCell({ rowIndex, columnName, content: cellContent });
  };

  // 处理键选择
  const handleKeySelection = (key, checked) => {
    if (checked) {
      setSelectedKeys(prev => [...prev, key]);
    } else {
      setSelectedKeys(prev => prev.filter(k => k !== key));
      // 同时移除自定义列名
      setCustomColumnNames(prev => {
        const newNames = { ...prev };
        delete newNames[key];
        return newNames;
      });
    }
  };

  // 全选键
  const handleSelectAllKeys = () => {
    if (dataType === 'json') {
      setSelectedKeys(parsedData.map(kv => kv.key));
    } else if (dataType === 'jsonl') {
      setSelectedKeys(parsedData.map(kv => kv.uniqueId));
    }
  };

  // 全不选键
  const handleDeselectAllKeys = () => {
    setSelectedKeys([]);
    setCustomColumnNames({});
  };

  // 处理自定义列名输入
  const handleCustomColumnNameChange = (key, value) => {
    setCustomColumnNames(prev => ({
      ...prev,
      [key]: value
    }));
  };

  // 应用 JSON 提取
  const applyJSONExtraction = () => {
    if (!selectedCell || selectedKeys.length === 0 || !parsedData) {
      alert('请选择要提取的字段');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];
    
    selectedKeys.forEach(selectedKey => {
      const keyData = parsedData.find(kv => kv.key === selectedKey);
      if (!keyData) return;
      
      // 确定列名
      const newColumnName = customColumnNames[selectedKey]?.trim() || selectedKey;
      
      updatedData.forEach(row => {
        const cellContent = String(row[columnName] || '');
        if (isValidJSON(cellContent)) {
          const parsed = parseJSON(cellContent);
          if (parsed) {
            const found = parsed.find(kv => kv.key === selectedKey);
            row[newColumnName] = found ? found.value : '';
          } else {
            row[newColumnName] = '';
          }
        } else {
          row[newColumnName] = '';
        }
      });
    });

    onDataChange(updatedData);
    
    // 重置状态
    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setSelectedKeys([]);
    setCustomColumnNames({});
  };

  // 应用 JSONL 提取
  const applyJSONLExtraction = () => {
    if (!selectedCell || selectedKeys.length === 0 || !parsedData) {
      alert('请选择要提取的键值对');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];
    
    // 按键分组选中的项
    const keyGroups = {};
    selectedKeys.forEach(uniqueId => {
      const item = parsedData.find(kv => kv.uniqueId === uniqueId);
      if (item) {
        if (!keyGroups[item.key]) {
          keyGroups[item.key] = [];
        }
        keyGroups[item.key].push(uniqueId);
      }
    });
    
    // 为每个键创建列
    Object.entries(keyGroups).forEach(([key, uniqueIds]) => {
      const newColumnName = customColumnNames[uniqueIds[0]]?.trim() || key;
      
      updatedData.forEach(row => {
        const cellContent = String(row[columnName] || '');
        if (isJSONLFormat(cellContent)) {
          const parsed = parseJSONL(cellContent);
          if (parsed) {
            // 提取所有匹配的值
            const matchedValues = uniqueIds.map(uid => {
              const found = parsed.find(kv => kv.uniqueId === uid);
              return found ? found.value : '';
            }).filter(v => v);
            
            row[newColumnName] = matchedValues.join('; ');
          } else {
            row[newColumnName] = '';
          }
        } else {
          row[newColumnName] = '';
        }
      });
    });

    onDataChange(updatedData);
    
    // 重置状态
    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setSelectedKeys([]);
    setCustomColumnNames({});
  };

  // 处理删除键选择
  const handleDeleteKeySelection = (uniqueId, checked) => {
    if (checked) {
      setKeysToDelete(prev => [...prev, uniqueId]);
    } else {
      setKeysToDelete(prev => prev.filter(k => k !== uniqueId));
    }
  };

  // 全选删除键
  const handleSelectAllDeleteKeys = () => {
    setKeysToDelete(parsedData.map(kv => kv.uniqueId));
  };

  // 全不选删除键
  const handleDeselectAllDeleteKeys = () => {
    setKeysToDelete([]);
  };

  // 应用删除操作
  const applyDelete = () => {
    if (!selectedCell || !parsedData) {
      alert('请先选择单元格');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];
    
    updatedData.forEach(row => {
      const cellContent = String(row[columnName] || '');
      if (!isJSONLFormat(cellContent)) return;
      
      const parsed = parseJSONL(cellContent);
      if (!parsed || parsed.length === 0) return;
      
      let itemsToRemove = [];
      
      if (deleteMode === 'specific') {
        // 删除指定的键值对
        itemsToRemove = parsed.filter(kv => keysToDelete.includes(kv.uniqueId));
      } else if (deleteMode === 'keyKeyword') {
        // 按键关键词匹配删除
        if (!keywordInput.trim()) return;
        itemsToRemove = parsed.filter(kv => 
          kv.key.toLowerCase().includes(keywordInput.toLowerCase())
        );
      } else if (deleteMode === 'valueKeyword') {
        // 按值关键词匹配删除
        if (!keywordInput.trim()) return;
        itemsToRemove = parsed.filter(kv => 
          String(kv.value).toLowerCase().includes(keywordInput.toLowerCase())
        );
      }
      
      // 从原始内容中删除匹配的键值对
      let newContent = cellContent;
      // 按照位置倒序删除，避免索引偏移
      itemsToRemove.sort((a, b) => b.startIndex - a.startIndex).forEach(item => {
        newContent = newContent.substring(0, item.startIndex) + 
                    newContent.substring(item.endIndex);
      });
      
      row[columnName] = newContent;
    });

    onDataChange(updatedData);
    
    // 重置状态
    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setKeysToDelete([]);
    setKeywordInput('');
  };

  // 预览删除效果
  const previewDelete = () => {
    if (!selectedCell || !parsedData) return '';
    
    const { content } = selectedCell;
    const cellString = String(content || '');
    const parsed = parseJSONL(cellString);
    
    let itemsToRemove = [];
    
    if (deleteMode === 'specific') {
      itemsToRemove = parsed.filter(kv => keysToDelete.includes(kv.uniqueId));
    } else if (deleteMode === 'keyKeyword') {
      if (!keywordInput.trim()) return cellString;
      itemsToRemove = parsed.filter(kv => 
        kv.key.toLowerCase().includes(keywordInput.toLowerCase())
      );
    } else if (deleteMode === 'valueKeyword') {
      if (!keywordInput.trim()) return cellString;
      itemsToRemove = parsed.filter(kv => 
        String(kv.value).toLowerCase().includes(keywordInput.toLowerCase())
      );
    }
    
    let newContent = cellString;
    itemsToRemove.sort((a, b) => b.startIndex - a.startIndex).forEach(item => {
      newContent = newContent.substring(0, item.startIndex) + 
                  newContent.substring(item.endIndex);
    });
    
    return newContent;
  };

  return (
    <Card className="w-full border-gray-200">
      <CardHeader className="border-b border-gray-100 bg-gray-50">
        <CardTitle className="flex items-center gap-3 text-gray-900">
          <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-blue-600 rounded-md flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          智能处理工具
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-3">智能数据解析</h3>
            <p className="text-sm text-gray-600 mb-4">
              点击单元格自动识别 JSON 或 JSONL 格式数据，智能处理转义字符并提取字段
            </p>

            {/* 数据表格 */}
            <div className="border border-gray-200 rounded-lg mb-4">
              <div className="p-4 bg-gray-50 border-b border-gray-200">
                <h4 className="font-medium text-gray-900">点击单元格进行智能解析</h4>
                <p className="text-sm text-gray-500 mt-1">支持 JSON 和 JSONL 格式自动识别</p>
              </div>
              
              <div className="relative">
                <div className="overflow-auto max-h-64">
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
                                className={`px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 transition-colors border-r border-gray-200 min-w-[150px] max-w-[200px] ${
                                  selectedCell?.rowIndex === (row.__rowIndex || index) && 
                                  selectedCell?.columnName === col ? 'bg-blue-100' : ''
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
              </div>
            </div>

            {/* 解析结果 */}
            {selectedCell && (
              <div className="space-y-4">
                {dataType && parsedData && parsedData.length > 0 ? (
                  <>
                    <div className="p-4 bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg border border-purple-200">
                      <h4 className="font-medium mb-2 text-purple-900 flex items-center gap-2">
                        <Check className="h-4 w-4" />
                        已识别: 第 {selectedCell.rowIndex + 1} 行，{selectedCell.columnName} 列
                      </h4>
                      <p className="text-sm text-purple-800">
                        数据类型: <Badge variant="outline" className="ml-1 bg-white">
                          {dataType === 'json' ? 'JSON 格式' : 'JSONL 格式'}
                        </Badge>
                      </p>
                      <p className="text-sm text-purple-800 mt-1">
                        解析到 {parsedData.length} 个字段
                      </p>
                    </div>

                    {dataType === 'json' ? (
                      // JSON 格式 - 提取字段
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium text-gray-900">选择要提取的字段:</h4>
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={handleSelectAllKeys} className="border-gray-300 text-gray-700">
                              全选
                            </Button>
                            <Button variant="outline" size="sm" onClick={handleDeselectAllKeys} className="border-gray-300 text-gray-700">
                              全不选
                            </Button>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-1 gap-3 mb-4">
                          {parsedData.map((kv, index) => (
                            <div key={index} className="flex items-start space-x-3 p-3 border border-gray-200 rounded-lg bg-white">
                              <Checkbox
                                id={`json-key-${index}`}
                                checked={selectedKeys.includes(kv.key)}
                                onCheckedChange={(checked) => handleKeySelection(kv.key, checked)}
                                className="mt-1"
                              />
                              <div className="flex-1 min-w-0 space-y-2">
                                <label htmlFor={`json-key-${index}`} className="cursor-pointer block">
                                  <div className="font-medium text-sm text-gray-900">{kv.key}</div>
                                  <div className="text-xs text-gray-600 break-words whitespace-pre-wrap mt-1">
                                    {String(kv.value).substring(0, 200)}
                                    {String(kv.value).length > 200 ? '...' : ''}
                                  </div>
                                </label>
                                {selectedKeys.includes(kv.key) && (
                                  <div className="pt-2">
                                    <Label htmlFor={`custom-name-${index}`} className="text-xs text-gray-600">
                                      自定义列名（留空使用字段名）
                                    </Label>
                                    <Input
                                      id={`custom-name-${index}`}
                                      value={customColumnNames[kv.key] || ''}
                                      onChange={(e) => handleCustomColumnNameChange(kv.key, e.target.value)}
                                      placeholder={kv.key}
                                      className="mt-1 h-8 text-sm border-gray-300"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {selectedKeys.length > 0 && (
                          <Button 
                            onClick={applyJSONExtraction}
                            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            提取选中字段到新列 ({selectedKeys.length} 个)
                          </Button>
                        )}
                      </div>
                    ) : (
                      // JSONL 格式 - 提取或删除
                      <Tabs defaultValue="extract" className="w-full">
                        <TabsList className="grid w-full grid-cols-2 bg-gray-100">
                          <TabsTrigger value="extract" className="flex items-center gap-2">
                            <Plus className="h-4 w-4" />
                            提取键值对
                          </TabsTrigger>
                          <TabsTrigger value="delete" className="flex items-center gap-2">
                            <Trash2 className="h-4 w-4" />
                            删除键值对
                          </TabsTrigger>
                        </TabsList>

                        {/* 提取功能 */}
                        <TabsContent value="extract" className="space-y-4 mt-4">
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
                          
                          <div className="grid grid-cols-1 gap-3 mb-4">
                            {parsedData.map((kv, index) => (
                              <div key={kv.uniqueId} className="flex items-start space-x-3 p-3 border border-gray-200 rounded-lg bg-white">
                                <Checkbox
                                  id={`jsonl-key-${kv.uniqueId}`}
                                  checked={selectedKeys.includes(kv.uniqueId)}
                                  onCheckedChange={(checked) => handleKeySelection(kv.uniqueId, checked)}
                                  className="mt-1"
                                />
                                <div className="flex-1 min-w-0 space-y-2">
                                  <label htmlFor={`jsonl-key-${kv.uniqueId}`} className="cursor-pointer block">
                                    <div className="flex items-center gap-2">
                                      <span className="font-medium text-sm text-gray-900">{kv.key}</span>
                                      {kv.occurrence > 1 && (
                                        <Badge variant="outline" className="text-xs">
                                          第 {kv.occurrence} 个
                                        </Badge>
                                      )}
                                    </div>
                                    <div className="text-xs text-gray-600 break-words whitespace-pre-wrap mt-1">
                                      {String(kv.value).substring(0, 200)}
                                      {String(kv.value).length > 200 ? '...' : ''}
                                    </div>
                                  </label>
                                  {selectedKeys.includes(kv.uniqueId) && (
                                    <div className="pt-2">
                                      <Label htmlFor={`custom-name-${kv.uniqueId}`} className="text-xs text-gray-600">
                                        自定义列名（留空使用键名）
                                      </Label>
                                      <Input
                                        id={`custom-name-${kv.uniqueId}`}
                                        value={customColumnNames[kv.uniqueId] || ''}
                                        onChange={(e) => handleCustomColumnNameChange(kv.uniqueId, e.target.value)}
                                        placeholder={kv.key}
                                        className="mt-1 h-8 text-sm border-gray-300"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          {selectedKeys.length > 0 && (
                            <Button 
                              onClick={applyJSONLExtraction}
                              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
                            >
                              <Plus className="h-4 w-4 mr-2" />
                              提取选中键值对到新列 ({selectedKeys.length} 个)
                            </Button>
                          )}
                        </TabsContent>

                        {/* 删除功能 */}
                        <TabsContent value="delete" className="space-y-4 mt-4">
                          <div className="space-y-4">
                            {/* 删除模式选择 */}
                            <div className="grid grid-cols-3 gap-2">
                              <Button
                                variant={deleteMode === 'specific' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setDeleteMode('specific')}
                                className={deleteMode === 'specific' ? 'bg-gray-900' : 'border-gray-300 text-gray-700'}
                              >
                                指定删除
                              </Button>
                              <Button
                                variant={deleteMode === 'keyKeyword' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setDeleteMode('keyKeyword')}
                                className={deleteMode === 'keyKeyword' ? 'bg-gray-900' : 'border-gray-300 text-gray-700'}
                              >
                                键关键词
                              </Button>
                              <Button
                                variant={deleteMode === 'valueKeyword' ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setDeleteMode('valueKeyword')}
                                className={deleteMode === 'valueKeyword' ? 'bg-gray-900' : 'border-gray-300 text-gray-700'}
                              >
                                值关键词
                              </Button>
                            </div>

                            {/* 指定删除模式 */}
                            {deleteMode === 'specific' && (
                              <div>
                                <div className="flex items-center justify-between mb-3">
                                  <h4 className="font-medium text-gray-900">选择要删除的键值对:</h4>
                                  <div className="flex gap-2">
                                    <Button variant="outline" size="sm" onClick={handleSelectAllDeleteKeys} className="border-gray-300 text-gray-700">
                                      全选
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={handleDeselectAllDeleteKeys} className="border-gray-300 text-gray-700">
                                      全不选
                                    </Button>
                                  </div>
                                </div>
                                
                                <div className="grid grid-cols-1 gap-2 mb-4">
                                  {parsedData.map((kv) => (
                                    <div key={kv.uniqueId} className="flex items-center space-x-2 p-2 border border-gray-200 rounded bg-white">
                                      <Checkbox
                                        id={`delete-${kv.uniqueId}`}
                                        checked={keysToDelete.includes(kv.uniqueId)}
                                        onCheckedChange={(checked) => handleDeleteKeySelection(kv.uniqueId, checked)}
                                      />
                                      <label htmlFor={`delete-${kv.uniqueId}`} className="flex-1 cursor-pointer text-sm">
                                        <span className="font-medium text-gray-900">{kv.key}</span>
                                        {kv.occurrence > 1 && (
                                          <Badge variant="outline" className="ml-2 text-xs">
                                            第 {kv.occurrence} 个
                                          </Badge>
                                        )}
                                        <span className="text-gray-600 ml-2">: {String(kv.value).substring(0, 50)}</span>
                                      </label>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* 关键词删除模式 */}
                            {(deleteMode === 'keyKeyword' || deleteMode === 'valueKeyword') && (
                              <div>
                                <Label htmlFor="keyword-input" className="text-sm font-medium text-gray-900">
                                  {deleteMode === 'keyKeyword' ? '键关键词' : '值关键词'}
                                </Label>
                                <Input
                                  id="keyword-input"
                                  value={keywordInput}
                                  onChange={(e) => setKeywordInput(e.target.value)}
                                  placeholder={`输入${deleteMode === 'keyKeyword' ? '键' : '值'}关键词进行匹配删除`}
                                  className="mt-1 border-gray-300"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                  将删除所有{deleteMode === 'keyKeyword' ? '键名' : '值'}中包含此关键词的键值对
                                </p>
                              </div>
                            )}

                            {/* 预览删除效果 */}
                            {(keysToDelete.length > 0 || keywordInput.trim()) && (
                              <div className="space-y-2">
                                <Label className="text-sm font-medium text-gray-900">预览删除后效果:</Label>
                                <div className="p-3 bg-gray-50 border border-gray-200 rounded text-sm font-mono whitespace-pre-wrap max-h-40 overflow-y-auto">
                                  {previewDelete() || '空'}
                                </div>
                              </div>
                            )}

                            {/* 应用删除按钮 */}
                            <Button 
                              onClick={applyDelete}
                              disabled={
                                (deleteMode === 'specific' && keysToDelete.length === 0) ||
                                ((deleteMode === 'keyKeyword' || deleteMode === 'valueKeyword') && !keywordInput.trim())
                              }
                              variant="destructive"
                              className="w-full"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              应用删除到整列
                            </Button>
                          </div>
                        </TabsContent>
                      </Tabs>
                    )}
                  </>
                ) : selectedCell && (
                  <Alert variant="destructive" className="border-yellow-200 bg-yellow-50">
                    <AlertCircle className="h-4 w-4 text-yellow-600" />
                    <AlertDescription className="text-yellow-800">
                      无法识别此单元格的数据格式。支持的格式：
                      <ul className="list-disc list-inside mt-2 space-y-1">
                        <li>JSON 格式：标准的 JSON 对象或数组</li>
                        <li>JSONL 格式：包含 {'{键:值}'} 格式的文本</li>
                      </ul>
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default SmartProcessor;
