
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { CardContent, CardHeader, Card, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import React, { useMemo, useState, useCallback } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { SelectItem, Select, SelectContent, SelectValue, SelectTrigger } from '@/components/ui/select';
import { Sparkles, Check, Columns, FileText, ArrowRight, Trash2, Type, Copy, Search, X, AlertCircle, Plus, Download, Layers, Key, Settings } from 'lucide-react';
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
  const [detectedSuffix, setDetectedSuffix] = useState('');
  const [multipleJsonBlocks, setMultipleJsonBlocks] = useState([]);

  const availableColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    return Object.keys(data[0]).filter(key => key !== '__rowIndex');
  }, [data]);

  // 仅用于界面预览，限制渲染行数避免大数据卡顿
  const PREVIEW_ROW_LIMIT = 200;
  const BATCH_SIZE = 1500;
  const yieldToMain = () => new Promise(resolve => setTimeout(resolve, 0));

  const displayData = useMemo(() => {
    if (!data || !selectedRange) return [];
    const { startRow, endRow } = selectedRange;
    return data.slice(startRow, Math.min(endRow + 1, startRow + PREVIEW_ROW_LIMIT));
  }, [data, selectedRange]);

  // 清理字符串的转义字符和首尾引号
  const cleanString = (str) => {
    if (typeof str !== 'string') return str;
    
    // 去除首尾的引号
    let cleaned = str.trim();
    if ((cleaned.startsWith('"') && cleaned.endsWith('"')) || 
        (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
      cleaned = cleaned.slice(1, -1);
    }
    
    // 处理转义字符
    cleaned = cleaned
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t')
      .replace(/\\r/g, '\r')
      .replace(/\\\\/g, '\\')
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'");
    
    return cleaned;
  };

  // 增强的字符串清理函数 - 类似 Python 的 strip()
  const stripString = (str) => {
    if (typeof str !== 'string') return str;
    
    // 去除首尾的空白字符（包括空格、制表符、换行符等）
    let cleaned = str.trim();
    
    // 去除首尾的空行（连续的换行符）
    cleaned = cleaned.replace(/^\n+/, '').replace(/\n+$/, '');
    
    return cleaned;
  };

  // 处理纯文本的转义字符
  const processPlainTextEscapes = (text) => {
    if (typeof text !== 'string') return text;
    
    // 先处理转义字符
    let processed = text
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\\/g, '\\')
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\b/g, '\b')
      .replace(/\\f/g, '\f')
      .replace(/\\v/g, '\v');
    
    // 清理首尾空白字符和空行
    processed = stripString(processed);
    
    return processed;
  };

  // 检测文本中是否包含转义字符
  const hasEscapeCharacters = (text) => {
    if (typeof text !== 'string') return false;
    
    const escapePatterns = [
      /\\n/,
      /\\r/,
      /\\t/,
      /\\\\/,
      /\\"/,
      /\\'/,
      /\\b/,
      /\\f/,
      /\\v/
    ];
    
    return escapePatterns.some(pattern => pattern.test(text));
  };

  // 增强的JSON提取功能 - 区分 JSONL 和多 JSON 块
  const extractJsonBlocks = (text) => {
    if (!text) return { blocks: [], prefix: '', suffix: '', separators: [], isJsonL: false };
    
    const str = String(text).trim();
    const blocks = [];
    const separators = [];
    let currentIndex = 0;
    let prefix = '';
    let suffix = '';
    
    while (currentIndex < str.length) {
      const openBraceIndex = str.indexOf('{', currentIndex);
      
      if (openBraceIndex === -1) {
        if (blocks.length > 0) {
          suffix = str.substring(currentIndex).trim();
        }
        break;
      }
      
      if (blocks.length === 0 && openBraceIndex > 0) {
        prefix = str.substring(0, openBraceIndex).trim();
      }
      
      if (blocks.length > 0 && openBraceIndex > currentIndex) {
        const separator = str.substring(currentIndex, openBraceIndex).trim();
        separators.push(separator);
      }
      
      let braceCount = 0;
      let jsonEndIndex = -1;
      
      for (let i = openBraceIndex; i < str.length; i++) {
        if (str[i] === '{') braceCount++;
        if (str[i] === '}') {
          braceCount--;
          if (braceCount === 0) {
            jsonEndIndex = i;
            break;
          }
        }
      }
      
      if (jsonEndIndex !== -1) {
        const jsonStr = str.substring(openBraceIndex, jsonEndIndex + 1);
        
        try {
          const parsed = JSON.parse(jsonStr);
          if (typeof parsed === 'object' && parsed !== null) {
            blocks.push({
              content: jsonStr,
              parsed: parsed,
              startIndex: openBraceIndex,
              endIndex: jsonEndIndex + 1
            });
          }
        } catch (e) {
          // JSON 解析失败，跳过
        }
        
        currentIndex = jsonEndIndex + 1;
      } else {
        currentIndex = openBraceIndex + 1;
      }
    }
    
    // 判断是否为 JSONL 格式
    let isJsonL = false;
    if (blocks.length > 1) {
      const hasOnlyWhitespaceSeparators = separators.every(sep => 
        sep === '' || /^\s*$/.test(sep)
      );
      const hasNoMeaningfulPrefixSuffix = (prefix === '' || /^\s*$/.test(prefix)) && 
                                          (suffix === '' || /^\s*$/.test(suffix));
      
      if (hasOnlyWhitespaceSeparators && hasNoMeaningfulPrefixSuffix) {
        isJsonL = true;
      }
    }
    
    return { blocks, prefix, suffix, separators, isJsonL };
  };

  const extractContentWithPrefix = (text) => {
    if (!text) return { content: '', prefix: '', suffix: '' };
    
    const str = String(text).trim();
    
    const jsonStartIndex = str.indexOf('{');
    const jsonEndIndex = str.lastIndexOf('}');
    
    if (jsonStartIndex > 0 && jsonEndIndex > jsonStartIndex) {
      const prefix = str.substring(0, jsonStartIndex).trim();
      const content = str.substring(jsonStartIndex, jsonEndIndex + 1);
      const suffix = str.substring(jsonEndIndex + 1).trim();
      return { content, prefix, suffix };
    } else if (jsonStartIndex === 0 && jsonEndIndex === str.length - 1) {
      return { content: str, prefix: '', suffix: '' };
    } else if (jsonStartIndex === 0 && jsonEndIndex < str.length - 1) {
      const content = str.substring(jsonStartIndex, jsonEndIndex + 1);
      const suffix = str.substring(jsonEndIndex + 1).trim();
      return { content, prefix: '', suffix };
    }
    
    return { content: str, prefix: '', suffix: '' };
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
              // 处理转义字符后清理首尾空白
              processedValue = stripString(processEscapeCharacters(value));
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
      
      const rawKey = text.substring(openBraceIndex + 1, colonIndex).trim();
      if (!rawKey) {
        startIndex = openBraceIndex + 1;
        continue;
      }
      
      const key = cleanString(rawKey);
      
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
        const rawValue = text.substring(valueStartIndex, closeBraceIndex).trim();
        const original = text.substring(openBraceIndex, closeBraceIndex + 1);
        
        // 清理引号、转义符，并去除首尾空白
        const processedValue = stripString(cleanString(rawValue));
        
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
    
    // 首先检查是否有多个JSON块
    const { blocks, prefix, suffix, separators, isJsonL } = extractJsonBlocks(cellString);
    
    // 如果识别为 JSONL 格式，使用 JSONL 解析
    if (blocks.length > 1 && isJsonL) {
      const { content, prefix: singlePrefix, suffix: singleSuffix } = extractContentWithPrefix(cellString);
      
      const parsed = parseJSONL(content);
      if (parsed.length > 0) {
        setDataType('jsonl');
        setParsedData(parsed);
        setMultipleJsonBlocks([]);
        setSelectedCell({ rowIndex, columnName, content: cellContent });
        setDetectedPrefix(singlePrefix);
        setDetectedSuffix(singleSuffix);
        setSelectedKeys([]);
        setCustomColumnNames({});
        setKeysToDelete([]);
        setDeleteKeywordInput('');
        return;
      }
    }
    
    // 如果有多个JSON块且不是JSONL（有其他文本分隔）
    if (blocks.length > 1 && !isJsonL) {
      const allFields = [];
      blocks.forEach((block, blockIndex) => {
        const parsed = parseJSON(block.content);
        if (parsed && parsed.length > 0) {
          parsed.forEach(field => {
            allFields.push({
              ...field,
              blockIndex: blockIndex + 1,
              blockId: `block${blockIndex + 1}_${field.key}`
            });
          });
        }
      });
      
      if (allFields.length > 0) {
        setDataType('multipleJson');
        setParsedData(allFields);
        setMultipleJsonBlocks(blocks);
        setSelectedCell({ rowIndex, columnName, content: cellContent });
        setDetectedPrefix(prefix);
        setDetectedSuffix(suffix);
        setSelectedKeys([]);
        setCustomColumnNames({});
        setKeysToDelete([]);
        setDeleteKeywordInput('');
        return;
      }
    }
    
    const { content, prefix: singlePrefix, suffix: singleSuffix } = extractContentWithPrefix(cellString);
    
    // 尝试解析单个JSON
    if (isValidJSON(content)) {
      const parsed = parseJSON(content);
      if (parsed && parsed.length > 0) {
        setDataType('json');
        setParsedData(parsed);
        setMultipleJsonBlocks([]);
        setSelectedCell({ rowIndex, columnName, content: cellContent });
        setDetectedPrefix(singlePrefix);
        setDetectedSuffix(singleSuffix);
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
        setMultipleJsonBlocks([]);
        setSelectedCell({ rowIndex, columnName, content: cellContent });
        setDetectedPrefix(singlePrefix);
        setDetectedSuffix(singleSuffix);
        setSelectedKeys([]);
        setCustomColumnNames({});
        setKeysToDelete([]);
        setDeleteKeywordInput('');
        return;
      }
    }
    
    // 检测是否为纯文本（包含转义字符）
    if (hasEscapeCharacters(cellString)) {
      setDataType('plaintext');
      setParsedData({
        original: cellString,
        processed: processPlainTextEscapes(cellString),
        escapeCount: (cellString.match(/\\[nrtbfv'"\\]/g) || []).length
      });
      setMultipleJsonBlocks([]);
      setSelectedCell({ rowIndex, columnName, content: cellContent });
      setDetectedPrefix('');
      setDetectedSuffix('');
      setSelectedKeys([]);
      setCustomColumnNames({});
      setKeysToDelete([]);
      setDeleteKeywordInput('');
      return;
    }
    
    setDataType(null);
    setParsedData(null);
    setMultipleJsonBlocks([]);
    setSelectedCell({ rowIndex, columnName, content: cellContent });
    setDetectedPrefix('');
    setDetectedSuffix('');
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
      } else if (dataType === 'multipleJson') {
        setSelectedKeys(parsedData.map(kv => kv.blockId));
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

  // 应用纯文本转义字符处理
  const applyPlainTextProcessing = useCallback(async () => {
    if (!selectedCell || !parsedData || dataType !== 'plaintext') {
      alert('无可用的纯文本处理数据');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];

    for (let start = 0; start < updatedData.length; start += BATCH_SIZE) {
      const end = Math.min(start + BATCH_SIZE, updatedData.length);
      for (let i = start; i < end; i++) {
        const row = updatedData[i];
        const cellContent = String(row[columnName] || '');
        if (hasEscapeCharacters(cellContent)) {
          row[columnName] = processPlainTextEscapes(cellContent);
        }
      }
      if (end < updatedData.length) await yieldToMain();
    }

    onDataChange(updatedData);

    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setDetectedPrefix('');
    setDetectedSuffix('');
  }, [selectedCell, parsedData, dataType, data, onDataChange]);

  const applyKeyValueExtraction = useCallback(async () => {
    if (!selectedCell || selectedKeys.length === 0) {
      alert('请选择要提取的键');
      return;
    }

    if (!enableSeparateColumns && !newColumnName.trim()) {
      alert('请输入新列名');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];

    if (enableSeparateColumns) {
      for (let start = 0; start < updatedData.length; start += BATCH_SIZE) {
        const end = Math.min(start + BATCH_SIZE, updatedData.length);
        for (let i = start; i < end; i++) {
          const row = updatedData[i];
          const cellContent = row[columnName];
          const keyValues = parseKeyValuePairs(cellContent);

          selectedKeys.forEach(selectedKey => {
            const newColName = columnPrefix.trim() ? `${columnPrefix.trim()}${selectedKey}` : selectedKey;
            const found = keyValues.find(kv => kv.key === selectedKey);

            if (found) {
              const cleanedValue = stripString(found.value);
              if (excludeKeys) {
                row[newColName] = cleanedValue;
              } else if (keepBraces) {
                row[newColName] = `{${found.key}:${cleanedValue}}`;
              } else {
                row[newColName] = `${found.key}:${cleanedValue}`;
              }
            } else {
              row[newColName] = '';
            }
          });
        }
        if (end < updatedData.length) await yieldToMain();
      }
    } else {
      const targetColumnName = newColumnName.trim();
      for (let start = 0; start < updatedData.length; start += BATCH_SIZE) {
        const end = Math.min(start + BATCH_SIZE, updatedData.length);
        for (let i = start; i < end; i++) {
          const row = updatedData[i];
          const cellContent = row[columnName];
          const keyValues = parseKeyValuePairs(cellContent);

          const extractedValues = selectedKeys.map(selectedKey => {
            const found = keyValues.find(kv => kv.key === selectedKey);
            if (!found) return '';

            const cleanedValue = stripString(found.value);

            if (excludeKeys) {
              return cleanedValue;
            } else if (keepBraces) {
              return `{${found.key}:${cleanedValue}}`;
            } else {
              return `${found.key}:${cleanedValue}`;
            }
          }).filter(v => v).join(customSeparator);

          row[targetColumnName] = extractedValues;
        }
        if (end < updatedData.length) await yieldToMain();
      }
    }

    onDataChange(updatedData);

    setSelectedCell(null);
    setExtractedKeyValues([]);
    setSelectedKeys([]);
    setNewColumnName('');
    setColumnPrefix('');
  }, [selectedCell, selectedKeys, enableSeparateColumns, newColumnName, data, columnPrefix, excludeKeys, keepBraces, customSeparator, onDataChange]);

  const applyKeywordExtraction = useCallback(async () => {
    if (!selectedColumn || !keywordInput.trim() || !newColumnName.trim()) {
      alert('请选择列、输入关键词并设置新列名');
      return;
    }

    const updatedData = [...data];
    const targetColumnName = newColumnName.trim();

    for (let start = 0; start < updatedData.length; start += BATCH_SIZE) {
      const end = Math.min(start + BATCH_SIZE, updatedData.length);
      for (let i = start; i < end; i++) {
        const row = updatedData[i];
        const cellContent = row[selectedColumn];
        const extractedContent = parseByLineKeywords(cellContent, keywordInput);
        row[targetColumnName] = extractedContent;
      }
      if (end < updatedData.length) await yieldToMain();
    }

    onDataChange(updatedData);

    setSelectedColumn('');
    setKeywordInput('');
    setNewColumnName('');
  }, [selectedColumn, keywordInput, newColumnName, data, onDataChange]);

  // 修复：JSON 格式提取应用到整列
  const applyJSONExtraction = useCallback(async () => {
    if (!selectedCell || selectedKeys.length === 0 || !parsedData) {
      alert('请选择要提取的字段');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];

    for (let start = 0; start < updatedData.length; start += BATCH_SIZE) {
      const end = Math.min(start + BATCH_SIZE, updatedData.length);
      for (let i = start; i < end; i++) {
        const row = updatedData[i];
        const cellContent = String(row[columnName] || '');
        const { content } = extractContentWithPrefix(cellContent);

        if (!isValidJSON(content)) {
          selectedKeys.forEach(selectedKey => {
            const targetCol = customColumnNames[selectedKey]?.trim() || selectedKey;
            row[targetCol] = '';
          });
          continue;
        }

        const parsed = parseJSON(content);
        selectedKeys.forEach(selectedKey => {
          const targetCol = customColumnNames[selectedKey]?.trim() || selectedKey;
          const found = parsed ? parsed.find(kv => kv.key === selectedKey) : null;
          row[targetCol] = found ? found.value : '';
        });
      }
      if (end < updatedData.length) await yieldToMain();
    }

    onDataChange(updatedData);

    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setSelectedKeys([]);
    setCustomColumnNames({});
    setDetectedPrefix('');
    setDetectedSuffix('');
    setMultipleJsonBlocks([]);
  }, [selectedCell, selectedKeys, parsedData, data, customColumnNames, onDataChange]);

  // 修复：多 JSON 块提取应用到整列
  const applyMultipleJsonExtraction = useCallback(async () => {
    if (!selectedCell || selectedKeys.length === 0 || !parsedData) {
      alert('请选择要提取的字段');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];

    for (let start = 0; start < updatedData.length; start += BATCH_SIZE) {
      const end = Math.min(start + BATCH_SIZE, updatedData.length);
      for (let i = start; i < end; i++) {
        const row = updatedData[i];
        const cellContent = String(row[columnName] || '');
        const { blocks } = extractJsonBlocks(cellContent);

        selectedKeys.forEach(selectedBlockId => {
          const fieldData = parsedData.find(kv => kv.blockId === selectedBlockId);
          if (!fieldData) return;

          const targetCol = customColumnNames[selectedBlockId]?.trim() || `Block${fieldData.blockIndex}_${fieldData.key}`;

          if (blocks.length > fieldData.blockIndex - 1) {
            const targetBlock = blocks[fieldData.blockIndex - 1];
            const parsed = parseJSON(targetBlock.content);
            const found = parsed ? parsed.find(kv => kv.key === fieldData.key) : null;
            row[targetCol] = found ? found.value : '';
          } else {
            row[targetCol] = '';
          }
        });
      }
      if (end < updatedData.length) await yieldToMain();
    }

    onDataChange(updatedData);

    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setSelectedKeys([]);
    setCustomColumnNames({});
    setDetectedPrefix('');
    setDetectedSuffix('');
    setMultipleJsonBlocks([]);
  }, [selectedCell, selectedKeys, parsedData, data, customColumnNames, onDataChange]);

  // 修复：JSONL 格式提取应用到整列
  const applyJSONLExtraction = useCallback(async () => {
    if (!selectedCell || selectedKeys.length === 0 || !parsedData) {
      alert('请选择要提取的键值对');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];

    // 按键名分组选中的 uniqueId
    const keyGroups = {};
    selectedKeys.forEach(uniqueId => {
      const item = parsedData.find(kv => kv.uniqueId === uniqueId);
      if (item) {
        if (!keyGroups[item.key]) {
          keyGroups[item.key] = [];
        }
        keyGroups[item.key].push(item.occurrence);
      }
    });

    for (let start = 0; start < updatedData.length; start += BATCH_SIZE) {
      const end = Math.min(start + BATCH_SIZE, updatedData.length);
      for (let i = start; i < end; i++) {
        const row = updatedData[i];
        const cellContent = String(row[columnName] || '');
        const { content } = extractContentWithPrefix(cellContent);

        Object.entries(keyGroups).forEach(([key, occurrences]) => {
          const firstUniqueId = selectedKeys.find(uid =>
            parsedData.find(kv => kv.uniqueId === uid && kv.key === key)
          );
          const targetCol = customColumnNames[firstUniqueId]?.trim() || key;

          if (isJSONLFormat(content)) {
            const parsed = parseJSONL(content);
            if (parsed) {
              const matchedValues = occurrences.map(occ => {
                const found = parsed.find(kv => kv.key === key && kv.occurrence === occ);
                return found ? found.value : '';
              }).filter(v => v);

              row[targetCol] = matchedValues.join('; ');
            } else {
              row[targetCol] = '';
            }
          } else {
            row[targetCol] = '';
          }
        });
      }
      if (end < updatedData.length) await yieldToMain();
    }

    onDataChange(updatedData);

    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setSelectedKeys([]);
    setCustomColumnNames({});
    setDetectedPrefix('');
    setDetectedSuffix('');
  }, [selectedCell, selectedKeys, parsedData, data, customColumnNames, onDataChange]);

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

  const applyDelete = useCallback(async () => {
    if (!selectedCell || !parsedData) {
      alert('请先选择单元格');
      return;
    }

    const { columnName } = selectedCell;
    const updatedData = [...data];

    for (let start = 0; start < updatedData.length; start += BATCH_SIZE) {
      const end = Math.min(start + BATCH_SIZE, updatedData.length);
      for (let i = start; i < end; i++) {
        const row = updatedData[i];
        const cellContent = String(row[columnName] || '');
        const { content, prefix, suffix } = extractContentWithPrefix(cellContent);

        if (!isJSONLFormat(content)) continue;

        const parsed = parseJSONL(content);
        if (!parsed || parsed.length === 0) continue;

        let itemsToRemove = [];

        if (deleteMode === 'specific') {
          itemsToRemove = parsed.filter(kv => keysToDelete.includes(kv.uniqueId));
        } else if (deleteMode === 'keyKeyword') {
          if (!deleteKeywordInput.trim()) continue;
          itemsToRemove = parsed.filter(kv =>
            kv.key.toLowerCase().includes(deleteKeywordInput.toLowerCase())
          );
        } else if (deleteMode === 'valueKeyword') {
          if (!deleteKeywordInput.trim()) continue;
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

        let result = newContent;
        if (prefix) result = `${prefix}${result}`;
        if (suffix) result = `${result}${suffix}`;

        row[columnName] = result;
      }
      if (end < updatedData.length) await yieldToMain();
    }

    onDataChange(updatedData);

    setSelectedCell(null);
    setParsedData(null);
    setDataType(null);
    setKeysToDelete([]);
    setDeleteKeywordInput('');
    setDetectedPrefix('');
    setDetectedSuffix('');
  }, [selectedCell, parsedData, data, deleteMode, keysToDelete, deleteKeywordInput, onDataChange]);

  const previewDelete = () => {
    if (!selectedCell || !parsedData) return '';
    
    const { content } = selectedCell;
    const cellString = String(content || '');
    const { content: extractedContent, prefix, suffix } = extractContentWithPrefix(cellString);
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
    
    let result = newContent;
    if (prefix) result = `${prefix}${result}`;
    if (suffix) result = `${result}${suffix}`;
    
    return result;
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
        
        // 清理值的首尾空白
        const cleanedValue = stripString(found.value);
        
        let value;
        if (excludeKeys) {
          value = cleanedValue;
        } else if (keepBraces) {
          value = `{${found.key}:${cleanedValue}}`;
        } else {
          value = `${found.key}:${cleanedValue}`;
        }
        return `${colName}: ${value}`;
      });
      return previewColumns.join('\n');
    } else {
      const extractedValues = selectedKeys.map(selectedKey => {
        const found = keyValues.find(kv => kv.key === selectedKey);
        if (!found) return '';
        
        // 清理值的首尾空白
        const cleanedValue = stripString(found.value);
        
        if (excludeKeys) {
          return cleanedValue;
        } else if (keepBraces) {
          return `{${found.key}:${cleanedValue}}`;
        } else {
          return `${found.key}:${cleanedValue}`;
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
                点击单元格自动识别数据格式：JSON、JSONL、纯文本（含转义字符）等，智能处理并提取内容。提取的值会自动清理首尾空白字符和空行。
              </p>

              <div className="border border-gray-200 rounded-lg mb-4">
                <div className="p-4 bg-gray-50 border-b border-gray-200">
                  <h4 className="font-medium text-gray-900">点击单元格进行智能解析</h4>
                  <p className="text-sm text-gray-500 mt-1">支持 JSON、JSONL 和纯文本格式自动识别</p>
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
                  {dataType && parsedData ? (
                    <>
                      {dataType === 'plaintext' ? (
                        // 纯文本处理界面
                        <>
                          <div className="p-4 rounded-lg border bg-gradient-to-r from-orange-50 to-blue-50 border-orange-200">
                            <h4 className="font-medium mb-2 flex items-center gap-2 text-orange-900">
                              <Check className="h-4 w-4" />
                              已识别: 第 {selectedCell.rowIndex + 1} 行，{selectedCell.columnName} 列
                            </h4>
                            <p className="text-sm text-orange-800">
                              数据类型: <Badge variant="outline" className="ml-1 bg-white">
                                <span className="flex items-center gap-1">
                                  <Type className="h-3 w-3" />
                                  纯文本（含转义字符）
                                </span>
                              </Badge>
                            </p>
                            <p className="text-sm mt-1 text-orange-800">
                              检测到 {parsedData.escapeCount} 个转义字符，将进行自动处理并清理首尾空白字符
                            </p>
                          </div>

                          <div className="space-y-4">
                            <div className="border border-orange-200 rounded-lg p-4 bg-white">
                              <h5 className="font-medium text-sm text-gray-900 mb-3">处理对比预览</h5>
                              
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <div className="text-xs font-medium text-gray-500 mb-2">原始内容:</div>
                                  <div className="p-3 bg-gray-50 border border-gray-200 rounded text-sm font-mono max-h-40 overflow-y-auto">
                                    <div className="whitespace-pre-wrap break-words">
                                      {parsedData.original}
                                    </div>
                                  </div>
                                </div>
                                
                                <div>
                                  <div className="text-xs font-medium text-orange-600 mb-2">处理后内容:</div>
                                  <div className="p-3 bg-orange-50 border border-orange-200 rounded text-sm font-mono max-h-40 overflow-y-auto">
                                    <div className="whitespace-pre-wrap break-words">
                                      {parsedData.processed}
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                                <div className="flex items-center gap-2 mb-2">
                                  <Settings className="h-4 w-4 text-blue-600" />
                                  <span className="text-sm font-medium text-blue-900">处理说明</span>
                                </div>
                                <div className="text-xs text-blue-800 space-y-1">
                                  <p>• <code className="bg-white px-1 py-0.5 rounded">\n</code> → 换行符</p>
                                  <p>• <code className="bg-white px-1 py-0.5 rounded">\r</code> → 回车符</p>
                                  <p>• <code className="bg-white px-1 py-0.5 rounded">\t</code> → 制表符</p>
                                  <p>• <code className="bg-white px-1 py-0.5 rounded">\\</code> → 反斜杠</p>
                                  <p>• 自动清理首尾的空白字符和空行（类似 Python 的 .strip()）</p>
                                </div>
                              </div>
                            </div>

                            <Button 
                              onClick={applyPlainTextProcessing}
                              className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                            >
                              <Plus className="h-4 w-4 mr-2" />
                              应用转义字符处理到整列
                            </Button>
                          </div>
                        </>
                      ) : (
                        // 原有的 JSON/JSONL/多JSON块处理界面
                        <>
                          <div className={`p-4 rounded-lg border ${
                            dataType === 'multipleJson'
                              ? 'bg-gradient-to-r from-yellow-50 to-blue-50 border-yellow-200'
                              : dataType === 'jsonl' 
                              ? 'bg-gradient-to-r from-green-50 to-blue-50 border-green-200' 
                              : 'bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200'
                          }`}>
                            <h4 className={`font-medium mb-2 flex items-center gap-2 ${
                              dataType === 'multipleJson'
                                ? 'text-yellow-900'
                                : dataType === 'jsonl' ? 'text-green-900' : 'text-purple-900'
                            }`}>
                              <Check className="h-4 w-4" />
                              已识别: 第 {selectedCell.rowIndex + 1} 行，{selectedCell.columnName} 列
                            </h4>
                            <p className={`text-sm ${
                              dataType === 'multipleJson'
                                ? 'text-yellow-800'
                                : dataType === 'jsonl' ? 'text-green-800' : 'text-purple-800'
                            }`}>
                              数据类型: <Badge variant="outline" className="ml-1 bg-white">
                                {dataType === 'multipleJson' ? (
                                  <span className="flex items-center gap-1">
                                    <Layers className="h-3 w-3" />
                                    多个 JSON 块
                                  </span>
                                ) : dataType === 'json' ? 'JSON 格式' : 'JSONL 格式'}
                              </Badge>
                            </p>
                            {dataType === 'multipleJson' ? (
                              <>
                                <p className={`text-sm mt-1 text-yellow-800`}>
                                  识别到 {multipleJsonBlocks.length} 个独立的 JSON 块，共 {parsedData.length} 个字段
                                </p>
                                <div className="mt-3 space-y-2">
                                  {multipleJsonBlocks.map((block, index) => (
                                    <div key={index} className="p-2 rounded border bg-white border-yellow-300">
                                      <p className="text-xs font-medium">JSON 块 {index + 1}:</p>
                                      <p className="text-xs font-mono text-gray-600 truncate">
                                        {block.content.substring(0, 100)}...
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </>
                            ) : (
                              <p className={`text-sm mt-1 ${
                                dataType === 'jsonl' ? 'text-green-800' : 'text-purple-800'
                              }`}>
                                解析到 {parsedData.length} 个字段，已自动清理引号和转义字符
                              </p>
                            )}
                            {detectedPrefix && (
                              <div className={`mt-2 p-2 rounded border ${
                                dataType === 'multipleJson'
                                  ? 'bg-yellow-100 border-yellow-300'
                                  : dataType === 'jsonl' ? 'bg-green-100 border-green-300' : 'bg-purple-100 border-purple-300'
                              }`}>
                                <p className="text-xs font-medium mb-1">检测到内容前缀:</p>
                                <p className="text-sm font-mono break-words">{detectedPrefix}</p>
                              </div>
                            )}
                            {detectedSuffix && (
                              <div className={`mt-2 p-2 rounded border ${
                                dataType === 'multipleJson'
                                  ? 'bg-yellow-100 border-yellow-300'
                                  : dataType === 'jsonl' ? 'bg-green-100 border-green-300' : 'bg-purple-100 border-purple-300'
                              }`}>
                                <p className="text-xs font-medium mb-1">检测到内容后缀:</p>
                                <p className="text-sm font-mono break-words">{detectedSuffix}</p>
                              </div>
                            )}
                          </div>

                          {dataType === 'multipleJson' ? (
                            <div>
                              <div className="flex items-center justify-between mb-3">
                                <h4 className="font-medium text-gray-900">选择要提取的字段（按JSON块分组）:</h4>
                                <div className="flex gap-2">
                                  <Button variant="outline" size="sm" onClick={handleSelectAllKeys} className="border-gray-300 text-gray-700">
                                    全选
                                  </Button>
                                  <Button variant="outline" size="sm" onClick={handleDeselectAllKeys} className="border-gray-300 text-gray-700">
                                    全不选
                                  </Button>
                                </div>
                              </div>
                              
                              {multipleJsonBlocks.map((block, blockIndex) => {
                                const blockFields = parsedData.filter(f => f.blockIndex === blockIndex + 1);
                                return (
                                  <div key={blockIndex} className="mb-6">
                                    <div className="flex items-center gap-2 mb-3 p-2 bg-yellow-50 rounded border border-yellow-200">
                                      <Layers className="h-4 w-4 text-yellow-600" />
                                      <span className="font-medium text-yellow-900">JSON 块 {blockIndex + 1}</span>
                                      <Badge variant="outline" className="ml-auto">
                                        {blockFields.length} 个字段
                                      </Badge>
                                    </div>
                                    
                                    <div className="grid grid-cols-1 gap-3">
                                      {blockFields.map((field) => (
                                        <div key={field.blockId} className="flex items-start space-x-3 p-3 border border-gray-200 rounded-lg bg-white">
                                          <Checkbox
                                            id={`field-${field.blockId}`}
                                            checked={selectedKeys.includes(field.blockId)}
                                            onCheckedChange={(checked) => handleKeySelection(field.blockId, checked)}
                                            className="mt-1"
                                          />
                                          <div className="flex-1 min-w-0 space-y-2">
                                            <label htmlFor={`field-${field.blockId}`} className="cursor-pointer block">
                                              <div className="font-medium text-sm text-gray-900">{field.key}</div>
                                              <div className="text-xs text-gray-600 break-words whitespace-pre-wrap mt-1">
                                                {String(field.value).substring(0, 200)}
                                                {String(field.value).length > 200 ? '...' : ''}
                                              </div>
                                            </label>
                                            {selectedKeys.includes(field.blockId) && (
                                              <div className="pt-2">
                                                <Label htmlFor={`custom-name-${field.blockId}`} className="text-xs text-gray-600">
                                                  自定义列名（留空使用 "Block{blockIndex + 1}_{field.key}"）
                                                </Label>
                                                <Input
                                                  id={`custom-name-${field.blockId}`}
                                                  value={customColumnNames[field.blockId] || ''}
                                                  onChange={(e) => handleCustomColumnNameChange(field.blockId, e.target.value)}
                                                  placeholder={`Block${blockIndex + 1}_${field.key}`}
                                                  className="mt-1 h-8 text-sm border-gray-300"
                                                />
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}

                              {selectedKeys.length > 0 && (
                                <Button 
                                  onClick={applyMultipleJsonExtraction}
                                  className="w-full bg-yellow-500 hover:bg-yellow-600 text-white"
                                >
                                  <Plus className="h-4 w-4 mr-2" />
                                  提取选中字段到新列 ({selectedKeys.length} 个)
                                </Button>
                              )}
                            </div>
                          ) : dataType === 'json' ? (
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
                                  className="w-full bg-purple-600 hover:bg-purple-700 text-white"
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
                                    className="w-full bg-green-600 hover:bg-green-700 text-white"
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
                      )}
                    </>
                  ) : selectedCell && (
                    <Alert variant="destructive" className="border-yellow-200 bg-yellow-50">
                      <AlertCircle className="h-4 w-4 text-yellow-600" />
                      <AlertDescription className="text-yellow-800">
                        无法识别此单元格的数据格式。支持的格式：
                        <ul className="list-disc list-inside mt-2 space-y-1">
                          <li>JSON 格式：标准的 JSON 对象或数组（可含前后缀文本）</li>
                          <li>JSONL 格式：每行一个 JSON 对象，如 {'{'}key:value{'}'}\n{'{'}key2:value2{'}'}</li>
                          <li>多JSON块：多个完整JSON对象被其他文本分隔</li>
                          <li>纯文本：包含转义字符（\n、\r、\t等）的文本内容</li>
                        </ul>
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </div>
          </TabsContent>

          {/* 键值对解析 - 保持原有代码不变 */}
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

          {/* 行关键字解析 - 保持原有代码不变 */}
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
