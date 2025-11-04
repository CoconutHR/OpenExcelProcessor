import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { X, Plus, Filter } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

const DataFilter = ({ columns, filters, onFiltersChange, isEmbedded = false }) => {
  const [isOpen, setIsOpen] = useState(false);

  const filterTypes = [
    { value: 'not_empty', label: '不为空' },
    { value: 'empty', label: '为空' },
    { value: 'contains', label: '包含字符' },
    { value: 'not_contains', label: '不包含字符' },
    { value: 'equals', label: '等于字符' },
    { value: 'not_equals', label: '不等于字符' },
    { value: 'regex', label: '正则匹配' }
  ];

  const addFilter = () => {
    const newFilter = {
      id: Date.now(),
      column: columns[0] || '',
      type: 'not_empty',
      value: ''
    };
    onFiltersChange([...filters, newFilter]);
  };

  const removeFilter = (filterId) => {
    onFiltersChange(filters.filter(f => f.id !== filterId));
  };

  const updateFilter = (filterId, field, value) => {
    onFiltersChange(filters.map(f => 
      f.id === filterId ? { ...f, [field]: value } : f
    ));
  };

  const clearAllFilters = () => {
    onFiltersChange([]);
  };

  const needsValue = (type) => {
    return !['not_empty', 'empty'].includes(type);
  };

  // 如果是嵌入模式，直接返回内容，不包装在 Collapsible 中
  if (isEmbedded) {
    return (
      <div>
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-medium">筛选条件</h4>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={addFilter}>
              <Plus className="h-3 w-3 mr-1" />
              添加条件
            </Button>
            {filters.length > 0 && (
              <Button variant="outline" size="sm" onClick={clearAllFilters}>
                清空全部
              </Button>
            )}
          </div>
        </div>
        
        {filters.length === 0 ? (
          <div className="text-center py-4 text-gray-500">
            <p>暂无筛选条件，点击"添加条件"开始筛选</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filters.map((filter, index) => (
              <div key={filter.id} className="flex items-end gap-3 p-3 border rounded-lg">
                <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <Label className="text-sm">列</Label>
                    <Select
                      value={filter.column}
                      onValueChange={(value) => updateFilter(filter.id, 'column', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="选择列" />
                      </SelectTrigger>
                      <SelectContent>
                        {columns.map(col => (
                          <SelectItem key={col} value={col}>
                            {col}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label className="text-sm">条件</Label>
                    <Select
                      value={filter.type}
                      onValueChange={(value) => updateFilter(filter.id, 'type', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="选择条件" />
                      </SelectTrigger>
                      <SelectContent>
                        {filterTypes.map(type => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {needsValue(filter.type) && (
                    <div>
                      <Label className="text-sm">值</Label>
                      <Input
                        value={filter.value}
                        onChange={(e) => updateFilter(filter.id, 'value', e.target.value)}
                        placeholder="输入筛选值"
                      />
                    </div>
                  )}
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => removeFilter(filter.id)}
                  className="flex-shrink-0"
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 独立模式，保持原有的 Collapsible 结构
  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="outline" className="flex items-center gap-2">
          <Filter className="h-4 w-4" />
          数据筛选
          {filters.length > 0 && (
            <Badge variant="secondary" className="ml-1">
              {filters.length}
            </Badge>
          )}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Card className="mt-2">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>筛选条件</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={addFilter}>
                  <Plus className="h-3 w-3 mr-1" />
                  添加条件
                </Button>
                {filters.length > 0 && (
                  <Button variant="outline" size="sm" onClick={clearAllFilters}>
                    清空全部
                  </Button>
                )}
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {filters.length === 0 ? (
              <div className="text-center py-4 text-gray-500">
                <p>暂无筛选条件，点击"添加条件"开始筛选</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filters.map((filter, index) => (
                  <div key={filter.id} className="flex items-end gap-3 p-3 border rounded-lg">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <Label className="text-sm">列</Label>
                        <Select
                          value={filter.column}
                          onValueChange={(value) => updateFilter(filter.id, 'column', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="选择列" />
                          </SelectTrigger>
                          <SelectContent>
                            {columns.map(col => (
                              <SelectItem key={col} value={col}>
                                {col}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <Label className="text-sm">条件</Label>
                        <Select
                          value={filter.type}
                          onValueChange={(value) => updateFilter(filter.id, 'type', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="选择条件" />
                          </SelectTrigger>
                          <SelectContent>
                            {filterTypes.map(type => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      {needsValue(filter.type) && (
                        <div>
                          <Label className="text-sm">值</Label>
                          <Input
                            value={filter.value}
                            onChange={(e) => updateFilter(filter.id, 'value', e.target.value)}
                            placeholder="输入筛选值"
                          />
                        </div>
                      )}
                    </div>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeFilter(filter.id)}
                      className="flex-shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default DataFilter;
