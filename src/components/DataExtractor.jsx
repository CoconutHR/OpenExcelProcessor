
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
import { Sparkles, Check, Columns, FileText, ArrowRight, Trash2, Copy, Search, X, AlertCircle, Plus, Download, Key, Settings } from 'lucide-react';
import { AlertDescription, Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
const DataExtractor = ({ data, onDataChange, selectedRange }) => {
  const [extractionType, setExtractionType] = useState('smart');
  const [selectedCell, setSelectedCell] = useState(null);
  const [selectedColumn, setSelectedColumn] = useState('');
  const [keywordInput, setKeywordInput] = useState('');
  const [extractedKeyValues, setExtractedKeyValues] = useState([]);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [newColumnName, setNewColumnName] = useState('');
  
  const [keepBraces, setKeepBraces] = useState(false);
  const [customSeparator, setCustomSeparator] = useState(';');
  const [enableSeparateColumns, setEnableSeparateColumns] = useState(false);
  const [columnPrefix, setColumnPrefix] = useState('');
  const [excludeKeys, setExcludeKeys] = useState(false);

  const [parsedData, setParsedData] = useState(null);
  const [dataType, setDataType] = useState(null);
  const [customColumnNames, setCustomColumnNames] = useState({});
  const [deleteMode, setDeleteMode] = useState('specific');
  const [keysToDelete, setKeysToDelete] = useState([]);
  const [deleteKeywordInput, setDeleteKeywordInput] = useState('');
  const [detectedPrefix, setDetectedPrefix] = useState('');

  const availableColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    return Object.keys(data[0]).filter(key => key !== '__rowIndex');
  }, [data]);

  const displayData = useMemo(() => {
    if (!data || !selectedRange) return [];
    const { startRow, endRow } = selectedRange;
    return data.slice(startRow, endRow + 1);
  }, [data, selectedRange]);

  // 智能提取 JSON/JSONL 内容并返回前缀
  const extractContentWithPrefix = (text) => {
    if (!text) return { content: '', prefix: '' };
    
    const str = String(text).trim();
    
    // 尝试找到 JSON 对象的起始位置
    const jsonStartIndex = str.indexOf('{');
    
    if (jsonStartIndex > 0) {
      // 存在前缀内容
      const prefix = str.substring(0, jsonStartIndex).trim();
      const content = str.substring(jsonStartIndex);
      return { content, prefix };
    }
    
    // 没有前缀
    return { content: str, prefix: '' };
  };

  const parseKeyValuePairs = (content) => {
    if (!content) return [];
    
    const text = String(content);
    const keyValuePairs = [];
    
    let startIndex = 0;
    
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
        
        keyValuePairs.push({ key, value, original });
        startIndex = closeBraceIndex + 1;
      } else {
        startIndex = openBraceIndex + 1;
      }
    }
    
    return keyValuePairs;
  };

  const parseByLineKeywords = (content, keywords) => {
    if (!content || !keywords) return '';
    
    const text = String(content);
    const lines = text.split('\n');
    const keywordList = keywords.split(',').map(k => k).filter(k => k !== '');
    
    const matchedLines = lines.filter(line => {
      return keywordList.some(keyword => {
        return line.includes(keyword);
      });
    });
    
    return matchedLines.join('\n');
  };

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

  const isValidJSON = (str) => {
    try {
      const parsed = JSON.parse(str);
      return typeof parsed === 'object' && parsed !== null;
    } catch (e) {
      return false;
    }
  };

  const isJSONLFormat = (str) => {
    if (typeof str !== 'string') return false;
    const jsonlPattern = /\{[^{}]+:[^{}]+\}/;
    return jsonlPattern.test(str);
  };

  const parseJSON = (jsonString) => {
    try {
      const parsed = JSON.parse(jsonString);
      const keyValuePairs = [];
      
      const extractKeyValues = (obj, prefix = '') => {
        Object.entries(obj).forEach(([key, value]) => {
          const fullKey = prefix ? `${prefix}.${key}` : key;
          
          if (value && typeof value === 'object' && !Array.isArray(value)) {
            extractKeyValues(value, fullKey);
          } else {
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

  const parseJSONL = (content) => {
    if (!content) return [];
    
    const text = String(content);
    const keyValuePairs = [];
    let startIndex = 0;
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
        const processedValue = processEscapeCharacters(value);
        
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

  const handleCellSelect = (rowIndex, columnName) => {
    const cellContent = data[rowIndex][columnName];
    const keyValues = parseKeyValuePairs(cellContent);
    
    setSelectedCell({ rowIndex, columnName, content: cellContent });
    setExtractedKeyValues(keyValues);
    setSelectedKeys([]);
    setNewColumnName('');
    setColumnPrefix('');
  };

  const handleSmartCellSelect = (rowIndex, columnName) => {
    const cellContent = data[rowIndex][columnName];
    const cellString = String(cellContent || '');
    
    // 提取内容和前缀
    const { content, prefix } = extractContentWithPrefix(cellString);
    
    // 尝试解析 JSON
    if (isValidJSON(content)) {
      const parsed = parseJSON(content);
      if (parsed && parsed.length > 0) {
        setDataType('json');
        setParsedData(parsed);
        setSelectedCell({ rowIndex, columnName, content: cellContent });
        setDetectedPrefix(prefix);
        setSelectedKeys([]);
        setCustomColumnNames({});
        setKeysToDelete([]);
        setDeleteKeywordInput('');
        return;
      }
    }
    
    // 尝试解析 JSONL
    if (isJSONLFormat(content)) {
      const parsed = parseJSONL(content);
      if (parsed.length > 0) {
        setDataType('jsonl');
        setParsedData(parsed);
        setSelectedCell({ rowIndex, columnName, content: cellContent });
        setDetectedPrefix(prefix);
        setSelectedKeys([]);
        setCustomColumnNames({});
        setKeysToDelete([]);
        setDeleteKeywordInput('');
        return;
      }
    }
    
    setDataType(null);
    setParsedData(null);
    setSelectedCell({ rowIndex, columnName, content: cellContent });
    setDetectedPrefix('');
  };

  const handleKeySelection = (key, checked) => {
    if (checked) {
      setSelectedKeys(prev => [...prev, key]);
    } else {
      setSelectedKeys(prev => prev.filter(k => k !== key));
      if (extractionType === 'smart') {
        setCustomColumnNames(prev => {
          const newNames = { ...prev };
          delete newNames[key];
          return newNames;
        });
      }
    }
  };

  const handleSelectAllKeys = () => {
    if (extractionType === 'smart') {
      if (dataType === 'json') {
        setSelectedKeys(parsedData.map(kv => kv.key));
      } else if (dataType === 'jsonl') {
        setSelectedKeys(parsedData.map(kv => kv.uniqueId));
      }
    } else {
      const allKeys = extractedKeyValues.map(kv => kv.key);
      setSelectedKeys(allKeys);
    }
  };

  const handleDeselectAllKeys = () => {
    setSelectedKeys([]);
    if (extractionType === 'smart') {
      setCustomColumnNames({});
    }
  };

  const handleSeparatorChange = (value) => {
    const processedValue = value.replace(/\\n/g, '\n');
    setCustomSeparator(processedValue);
  };

  const handleCustomColumnNameChange = (key, value) => {
    setCustomColumnNames(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const applyKeyValueExtraction = () => {
    if (!selectedCell || selectedKeys.length === 0) {
      alert('请选择要提取的键');
      return;
    }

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
      selectedKeys.forEach(selectedKey => {
        const newColName = columnPrefix.trim() ? `${columnPrefix.trim()}${selectedKey}` : selectedKey;
        
        updatedData.forEach(row => {
          const cellContent = row[columnName];
          const keyValues = parseKeyValuePairs(cellContent);
          const found = keyValues.find(kv => kv.key === selectedKey);
          
          if (found) {
            if (excludeKeys) {
              row[newColName] = found.value;
            } else if (keepBraces) {
              row[newColName] = `{${found.key}:${found.value}}`;
            } else {
              row[newColName] = `${found.key}:${found.value}`;
            }
          } else {
            row[newColName] = '';
          }
        });
      });
    } else {
      updatedData.forEach(row => {
        const cellContent = row[columnName];
        const keyValues = parseKeyValuePairs(cellContent);
        
        const extractedValues = selectedKeys.map(selectedKey => {
          const found = keyValues.find(kv => kv.key === selectedKey);
          if (!found) return '';
          
          if (excludeKeys) {
            return found.value;
          } else if (keepBraces) {
            return `{${found.key}:${found.value}}`;
          } else {
            return `${found.key}:${found.value}`;
          }
        }).filter(v => v).join(customSeparator);
        
        row[newColumnName.trim()] = extractedValues;
      });
    }

    onDataChange(updatedData);
    
    setSelectedCell(null);
    setExtractedKeyValues([]);
    setSelectedKeys([]);
    setNewColumnName('');
    setColumnPrefix('');
  };

  const applyKeywordExtraction = () => {
    if (!selectedColumn || !keywordInput.trim() || !newColumnName.trim()) {
      alert('请选择列、输入关键词并设置新列名');
      return;
    }

    const updatedData = [...data];
    
    updatedData.forEach(row => {
      const cellContent = row[selectedColumn];
      const extractedContent = parseByLineKeywords(cellContent, keywordInput);
      row[newColumnName.trim()] = extractedContent;
    });

    onDataChange(updatedData);
    
    setSelectedColumn('');
    setKeywordInput('');
    setNewColumnName('');
  };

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
      
      const newColumnName = customColumnNames[selectedKey]?.trim() || selectedKey;
      
      updatedData.forEach(row => {
        const cellContent = String(row[columnName] || '');
        const { content } = extractContentWithPrefix(cellContent);
        
        if (isValidJSON(content)) {
          const parsed = parseJSON(content);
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
    
    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setSelectedKeys([]);
    setCustomColumnNames({});
    setDetectedPrefix('');
  };

  const applyJSONLExtraction = () => {
    if (!selectedCell || selectedKeys.length === 0 || !parsedData) {
      alert('请选择要提取的键值对');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];
    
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
    
    Object.entries(keyGroups).forEach(([key, uniqueIds]) => {
      const newColumnName = customColumnNames[uniqueIds[0]]?.trim() || key;
      
      updatedData.forEach(row => {
        const cellContent = String(row[columnName] || '');
        const { content } = extractContentWithPrefix(cellContent);
        
        if (isJSONLFormat(content)) {
          const parsed = parseJSONL(content);
          if (parsed) {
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
    
    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setSelectedKeys([]);
    setCustomColumnNames({});
    setDetectedPrefix('');
  };

  const handleDeleteKeySelection = (uniqueId, checked) => {
    if (checked) {
      setKeysToDelete(prev => [...prev, uniqueId]);
    } else {
      setKeysToDelete(prev => prev.filter(k => k !== uniqueId));
    }
  };

  const handleSelectAllDeleteKeys = () => {
    setKeysToDelete(parsedData.map(kv => kv.uniqueId));
  };

  const handleDeselectAllDeleteKeys = () => {
    setKeysToDelete([]);
  };

  const applyDelete = () => {
    if (!selectedCell || !parsedData) {
      alert('请先选择单元格');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];
    
    updatedData.forEach(row => {
      const cellContent = String(row[columnName] || '');
      const { content, prefix } = extractContentWithPrefix(cellContent);
      
      if (!isJSONLFormat(content)) return;
      
      const parsed = parseJSONL(content);
      if (!parsed || parsed.length === 0) return;
      
      let itemsToRemove = [];
      
      if (deleteMode === 'specific') {
        itemsToRemove = parsed.filter(kv => keysToDelete.includes(kv.uniqueId));
      } else if (deleteMode === 'keyKeyword') {
        if (!deleteKeywordInput.trim()) return;
        itemsToRemove = parsed.filter(kv => 
          kv.key.toLowerCase().includes(deleteKeywordInput.toLowerCase())
        );
      } else if (deleteMode === 'valueKeyword') {
        if (!deleteKeywordInput.trim()) return;
        itemsToRemove = parsed.filter(kv => 
          String(kv.value).toLowerCase().includes(deleteKeywordInput.toLowerCase())
        );
      }
      
      let newContent = content;
      itemsToRemove.sort((a, b) => b.startIndex - a.startIndex).forEach(item => {
        newContent = newContent.substring(0, item.startIndex) + 
                    newContent.substring(item.endIndex);
      });
      
      newContent = newContent.replace(/\n{2,}/g, '\n').trim();
      
      // 如果有前缀，保留前缀
      row[columnName] = prefix ? `${prefix}${newContent}` : newContent;
    });

    onDataChange(updatedData);
    
    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setKeysToDelete([]);
    setDeleteKeywordInput('');
    setDetectedPrefix('');
  };

  const previewDelete = () => {
    if (!selectedCell || !parsedData) return '';
    
    const { content } = selectedCell;
    const cellString = String(content || '');
    const { content: extractedContent, prefix } = extractContentWithPrefix(cellString);
    const parsed = parseJSONL(extractedContent);
    
    let itemsToRemove = [];
    
    if (deleteMode === 'specific') {
      itemsToRemove = parsed.filter(kv => keysToDelete.includes(kv.uniqueId));
    } else if (deleteMode === 'keyKeyword') {
      if (!deleteKeywordInput.trim()) return cellString;
      itemsToRemove = parsed.filter(kv => 
        kv.key.toLowerCase().includes(deleteKeywordInput.toLowerCase())
      );
    } else if (deleteMode === 'valueKeyword') {
      if (!deleteKeywordInput.trim()) return cellString;
      itemsToRemove = parsed.filter(kv => 
        String(kv.value).toLowerCase().includes(deleteKeywordInput.toLowerCase())
      );
    }
    
    let newContent = extractedContent;
    itemsToRemove.sort((a, b) => b.startIndex - a.startIndex).forEach(item => {
      newContent = newContent.substring(0, item.startIndex) + 
                  newContent.substring(item.endIndex);
    });
    
    newContent = newContent.replace(/\n{2,}/g, '\n').trim();
    
    // 如果有前缀，保留前缀
    return prefix ? `${prefix}${newContent}` : newContent;
  };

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

  const previewKeyValueExtraction = () => {
    if (!selectedCell || selectedKeys.length === 0) return '';
    
    const { columnName } = selectedCell;
    const sampleRow = data[selectedCell.rowIndex];
    const cellContent = sampleRow[columnName];
    const keyValues = parseKeyValuePairs(cellContent);
    
    if (enableSeparateColumns) {
      const previewColumns = selectedKeys.map(selectedKey => {
        const found = keyValues.find(kv => kv.key === selectedKey);
        const colName = columnPrefix.trim() ? `${columnPrefix.trim()}${selectedKey}` : selectedKey;
        if (!found) return `${colName}: [空]`;
        
        let value;
        if (excludeKeys) {
          value = found.value;
        } else if (keepBraces) {
          value = `{${found.key}:${found.value}}`;
        } else {
          value = `${found.key}:${found.value}`;
        }
        return `${colName}: ${value}`;
      });
      return previewColumns.join('\n');
    } else {
      const extractedValues = selectedKeys.map(selectedKey => {
        const found = keyValues.find(kv => kv.key === selectedKey);
        if (!found) return '';
        
        if (excludeKeys) {
          return found.value;
        } else if (keepBraces) {
          return `{${found.key}:${found.value}}`;
        } else {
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
          <TabsList className="grid w-full grid-cols-3 bg-gray-100">
            <TabsTrigger value="smart" className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <Sparkles className="h-4 w-4" />
              智能处理
            </TabsTrigger>
            <TabsTrigger value="keyvalue" className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <Key className="h-4 w-4" />
              键值对解析
            </TabsTrigger>
            <TabsTrigger value="keyword" className="flex items-center gap-2 data-[state=active]:bg-white data-[state=active]:text-gray-900">
              <FileText className="h-4 w-4" />
              行关键字解析
            </TabsTrigger>
          </TabsList>

          {/* 智能处理 */}
          <TabsContent value="smart" className="space-y-6 mt-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-3">智能数据解析</h3>
              <p className="text-sm text-gray-600 mb-4">
                点击单元格自动识别 JSON 或 JSONL 格式数据，智能处理转义字符并提取字段。支持自动识别和去除内容前缀（如"信号:"等提示文本）
              </p>

              <div className="border border-gray-200 rounded-lg mb-4">
                <div className="p-4 bg-gray-50 border-b border-gray-200">
                  <h4 className="font-medium text-gray-900">点击单元格进行智能解析</h4>
                  <p className="text-sm text-gray-500 mt-1">支持 JSON 和 JSONL 格式自动识别，自动处理前缀内容</p>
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
                                  onClick={() => handleSmartCellSelect(row.__rowIndex || index, col)}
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

              {selectedCell && (
                <div className="space-y-4">
                  {dataType && parsedData && parsedData.length > 0 ? (
                    <>
                      <div className={`p-4 rounded-lg border ${
                        dataType === 'jsonl' 
                          ? 'bg-gradient-to-r from-green-50 to-blue-50 border-green-200' 
                          : 'bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200'
                      }`}>
                        <h4 className={`font-medium mb-2 flex items-center gap-2 ${
                          dataType === 'jsonl' ? 'text-green-900' : 'text-purple-900'
                        }`}>
                          <Check className="h-4 w-4" />
                          已识别: 第 {selectedCell.rowIndex + 1} 行，{selectedCell.columnName} 列
                        </h4>
                        <p className={`text-sm ${
                          dataType === 'jsonl' ? 'text-green-800' : 'text-purple-800'
                        }`}>
                          数据类型: <Badge variant="outline" className="ml-1 bg-white">
                            {dataType === 'json' ? 'JSON 格式' : 'JSONL 格式'}
                          </Badge>
                        </p>
                        <p className={`text-sm mt-1 ${
                          dataType === 'jsonl' ? 'text-green-800' : 'text-purple-800'
                        }`}>
                          解析到 {parsedData.length} 个字段
                        </p>
                        {detectedPrefix && (
                          <div className={`mt-2 p-2 rounded border ${
                            dataType === 'jsonl' ? 'bg-green-100 border-green-300' : 'bg-purple-100 border-purple-300'
                          }`}>
                            <p className="text-xs font-medium mb-1">检测到内容前缀:</p>
                            <p className="text-sm font-mono break-words">{detectedPrefix}</p>
                            <p className="text-xs mt-1 opacity-75">系统已自动去除前缀进行解析</p>
                          </div>
                        )}
                      </div>

                      {dataType === 'json' ? (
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
                              {parsedData.map((kv) => (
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
                                className="w-full bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 text-white"
                              >
                                <Plus className="h-4 w-4 mr-2" />
                                分别提取选中键值对到新列 ({selectedKeys.length} 个)
                              </Button>
                            )}
                          </TabsContent>

                          <TabsContent value="delete" className="space-y-4 mt-4">
                            <div className="space-y-4">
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

                              {(deleteMode === 'keyKeyword' || deleteMode === 'valueKeyword') && (
                                <div>
                                  <Label htmlFor="delete-keyword-input" className="text-sm font-medium text-gray-900">
                                    {deleteMode === 'keyKeyword' ? '键关键词' : '值关键词'}
                                  </Label>
                                  <Input
                                    id="delete-keyword-input"
                                    value={deleteKeywordInput}
                                    onChange={(e) => setDeleteKeywordInput(e.target.value)}
                                    placeholder={`输入${deleteMode === 'keyKeyword' ? '键' : '值'}关键词进行匹配删除`}
                                    className="mt-1 border-gray-300"
                                  />
                                </div>
                              )}

                              {(keysToDelete.length > 0 || deleteKeywordInput.trim()) && (
                                <div className="space-y-2">
                                  <Label className="text-sm font-medium text-gray-900">预览删除后效果:</Label>
                                  <div className="p-3 bg-gray-50 border border-gray-200 rounded text-sm font-mono whitespace-pre-wrap max-h-40 overflow-y-auto">
                                    {previewDelete() || '空'}
                                  </div>
                                </div>
                              )}

                              <Button 
                                onClick={applyDelete}
                                disabled={
                                  (deleteMode === 'specific' && keysToDelete.length === 0) ||
                                  ((deleteMode === 'keyKeyword' || deleteMode === 'valueKeyword') && !deleteKeywordInput.trim())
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
                          <li>JSON 格式：标准的 JSON 对象或数组（可含前缀文本）</li>
                          <li>JSONL 格式：包含 {'{键:值}'} 格式的文本（可含前缀文本）</li>
                          <li>示例："信号: {'{'}type:warning, message:test{'}'}"</li>
                        </ul>
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </div>
          </TabsContent>

          {/* 键值对解析 */}
          <TabsContent value="keyvalue" className="space-y-6 mt-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-3">键值对解析</h3>
              <p className="text-sm text-gray-600 mb-4">
                选择包含 {'{键:值}'} 格式数据的单元格，系统将自动解析并让您选择要提取的键值对。支持嵌套花括号的正确解析。
              </p>

              <div className="border border-gray-200 rounded-lg mb-4">
                <div className="p-4 bg-gray-50 border-b border-gray-200">
                  <h4 className="font-medium text-gray-900">点击单元格进行键值对解析</h4>
                  <p className="text-sm text-gray-500 mt-1">表格支持左右滑动查看所有列</p>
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
                </div>
              </div>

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
                            </div>
                            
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
                              </div>
                            )}
                            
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
                    placeholder="输入关键词，用逗号分隔"
                    className="border-gray-300"
                  />
                </div>
              </div>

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
                                  {preview.original ? String(preview.original).substring(0, 200) : '空'}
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
