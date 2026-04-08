use calamine::{open_workbook_auto, Data, DataType, Range, Reader};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::State;

// ============ 数据结构 ============

/// 文件元数据（不包含行数据，避免大文件内存爆炸）
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileMeta {
    pub headers: Vec<String>,
    pub file_name: String,
    pub total_rows: usize,
    pub total_cols: usize,
}

/// Excel 数据状态（存储在 Rust 端，不传输给前端）
#[derive(Debug, Clone)]
pub struct ExcelState {
    pub headers: Vec<String>,
    pub rows: Vec<Vec<String>>,
    pub file_name: String,
    pub total_rows: usize,
    pub total_cols: usize,
}

impl Default for ExcelState {
    fn default() -> Self {
        Self {
            headers: Vec::new(),
            rows: Vec::new(),
            file_name: String::new(),
            total_rows: 0,
            total_cols: 0,
        }
    }
}

pub struct AppState {
    pub excel: Mutex<ExcelState>,
}

// ============ 筛选条件 ============

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilterCondition {
    pub column: String,
    #[serde(rename = "type")]
    pub filter_type: String,
    pub value: String,
}

// ============ 提取结果 ============

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtractionResult {
    pub new_columns: Vec<String>,
    pub rows_updated: usize,
}

// ============ Tauri Commands ============

#[tauri::command]
async fn load_excel_file(
    path: String,
    state: State<'_, AppState>,
) -> Result<FileMeta, String> {
    let path_buf = PathBuf::from(&path);
    let file_name = path_buf
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("unknown.xlsx")
        .to_string();

    let mut workbook = open_workbook_auto(&path_buf)
        .map_err(|e| format!("无法打开文件: {}", e))?;

    // 使用最快模式：不读取公式、样式等额外信息
    let range: Range<Data> = workbook
        .worksheet_range_at(0)
        .ok_or("找不到工作表")?
        .map_err(|e| format!("读取工作表失败: {}", e))?;

    let (rows, cols) = range.get_size();
    if rows == 0 {
        return Err("文件内容为空".to_string());
    }

    // 找表头行
    let mut header_row_idx = 0;
    for r in 0..rows {
        let mut has_data = false;
        for c in 0..cols {
            if let Some(cell) = range.get((r, c)) {
                if !cell.is_empty() {
                    has_data = true;
                    break;
                }
            }
        }
        if has_data {
            header_row_idx = r;
            break;
        }
    }

    // 确定实际列数
    let mut max_col = 0;
    for r in header_row_idx..std::cmp::min(header_row_idx + 10, rows) {
        for c in 0..cols {
            if let Some(cell) = range.get((r, c)) {
                if !cell.is_empty() {
                    max_col = std::cmp::max(max_col, c + 1);
                }
            }
        }
    }

    // 提取表头
    let mut headers = Vec::new();
    for c in 0..max_col {
        if let Some(cell) = range.get((header_row_idx, c)) {
            let val = cell.to_string().trim().to_string();
            if val.is_empty() {
                headers.push(format!("列{}", c + 1));
            } else {
                headers.push(val);
            }
        } else {
            headers.push(format!("列{}", c + 1));
        }
    }

    // 提取数据行
    let mut data_rows = Vec::new();
    for r in (header_row_idx + 1)..rows {
        let mut row_data = Vec::new();
        let mut has_value = false;
        for c in 0..max_col {
            if let Some(cell) = range.get((r, c)) {
                let val = cell.to_string();
                if !val.trim().is_empty() {
                    has_value = true;
                }
                row_data.push(val);
            } else {
                row_data.push(String::new());
            }
        }
        if has_value {
            data_rows.push(row_data);
        }
    }

    let total_rows = data_rows.len();
    let total_cols = headers.len();

    // 存储到 AppState（不返回给前端）
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    *excel = ExcelState {
        headers: headers.clone(),
        rows: data_rows,
        file_name: file_name.clone(),
        total_rows,
        total_cols,
    };

    // 只返回元数据，不传输行数据
    Ok(FileMeta {
        headers,
        file_name,
        total_rows,
        total_cols,
    })
}

/// 获取文件元数据（不含行数据）
#[tauri::command]
async fn get_file_meta(
    state: State<'_, AppState>,
) -> Result<FileMeta, String> {
    let excel = state.excel.lock().map_err(|e| e.to_string())?;
    Ok(FileMeta {
        headers: excel.headers.clone(),
        file_name: excel.file_name.clone(),
        total_rows: excel.total_rows,
        total_cols: excel.total_cols,
    })
}

/// 按需获取指定范围的行数据（分页加载，避免大文件内存爆炸）
#[tauri::command]
async fn get_rows_range(
    start: usize,
    end: usize,
    state: State<'_, AppState>,
) -> Result<Vec<Vec<String>>, String> {
    let excel = state.excel.lock().map_err(|e| e.to_string())?;
    let start = start.min(excel.total_rows);
    let end = end.min(excel.total_rows);
    Ok(excel.rows[start..end].to_vec())
}

/// 获取指定行的数据（用于单元格预览等）
#[tauri::command]
async fn get_row(
    row_index: usize,
    state: State<'_, AppState>,
) -> Result<Vec<String>, String> {
    let excel = state.excel.lock().map_err(|e| e.to_string())?;
    if row_index >= excel.total_rows {
        return Err("行索引超出范围".to_string());
    }
    Ok(excel.rows[row_index].clone())
}

/// 获取列数据样本（用于列编辑预览）
#[tauri::command]
async fn get_column_sample(
    column_index: usize,
    sample_size: usize,
    state: State<'_, AppState>,
) -> Result<Vec<String>, String> {
    let excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }
    let limit = sample_size.min(excel.total_rows);
    let mut sample = Vec::with_capacity(limit);
    for i in 0..limit {
        if column_index < excel.rows[i].len() {
            sample.push(excel.rows[i][column_index].clone());
        } else {
            sample.push(String::new());
        }
    }
    Ok(sample)
}

#[tauri::command]
async fn apply_column_prefix_suffix(
    column_index: usize,
    prefix: String,
    suffix: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }
    for row in excel.rows.iter_mut() {
        if column_index < row.len() {
            row[column_index] = format!("{}{}{}", prefix, row[column_index], suffix);
        }
    }
    Ok(())
}

#[tauri::command]
async fn apply_column_replace(
    column_index: usize,
    find_text: String,
    replace_text: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }
    for row in excel.rows.iter_mut() {
        if column_index < row.len() {
            row[column_index] = row[column_index].replace(&find_text, &replace_text);
        }
    }
    Ok(())
}

#[tauri::command]
async fn apply_cell_edit(
    row_index: usize,
    column_index: usize,
    new_value: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if row_index >= excel.total_rows {
        return Err("行索引超出范围".to_string());
    }
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }
    excel.rows[row_index][column_index] = new_value;
    Ok(())
}

#[tauri::command]
async fn apply_column_rename(
    old_name: String,
    new_name: String,
    state: State<'_, AppState>,
) -> Result<FileMeta, String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    for h in excel.headers.iter_mut() {
        if *h == old_name {
            *h = new_name.clone();
            break;
        }
    }
    Ok(FileMeta {
        headers: excel.headers.clone(),
        file_name: excel.file_name.clone(),
        total_rows: excel.total_rows,
        total_cols: excel.total_cols,
    })
}

#[tauri::command]
async fn apply_filter(
    conditions: Vec<FilterCondition>,
    state: State<'_, AppState>,
) -> Result<Vec<usize>, String> {
    let excel = state.excel.lock().map_err(|e| e.to_string())?;
    let mut matched_indices = Vec::new();

    for (idx, row) in excel.rows.iter().enumerate() {
        if conditions.is_empty() {
            matched_indices.push(idx);
            continue;
        }

        let mut all_match = true;
        for cond in &conditions {
            let cell_val = if let Some(pos) = excel.headers.iter().position(|h| h == &cond.column) {
                if pos < row.len() {
                    row[pos].clone()
                } else {
                    String::new()
                }
            } else {
                String::new()
            };

            let matched = match cond.filter_type.as_str() {
                "not_empty" => cell_val.trim() != "",
                "empty" => cell_val.trim() == "",
                "contains" => cell_val.to_lowercase().contains(&cond.value.to_lowercase()),
                "not_contains" => !cell_val.to_lowercase().contains(&cond.value.to_lowercase()),
                "equals" => cell_val.to_lowercase() == cond.value.to_lowercase(),
                "not_equals" => cell_val.to_lowercase() != cond.value.to_lowercase(),
                "regex" => match Regex::new(&cond.value) {
                    Ok(re) => re.is_match(&cell_val),
                    Err(_) => false,
                },
                _ => true,
            };

            if !matched {
                all_match = false;
                break;
            }
        }

        if all_match {
            matched_indices.push(idx);
        }
    }

    Ok(matched_indices)
}

#[tauri::command]
async fn extract_key_value_pairs(
    column_index: usize,
    selected_keys: Vec<String>,
    new_col_name: String,
    keep_braces: bool,
    exclude_keys: bool,
    separator: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }

    let _target_col_idx = excel.headers.len();
    excel.headers.push(new_col_name.clone());

    for row in excel.rows.iter_mut() {
        let cell_content = if column_index < row.len() {
            row[column_index].clone()
        } else {
            String::new()
        };

        let key_values = parse_key_value_pairs(&cell_content);
        let mut extracted_values = Vec::new();

        for key in &selected_keys {
            if let Some(kv) = key_values.iter().find(|k| &k.key == key) {
                let cleaned = strip_string(&kv.value);
                let val = if exclude_keys {
                    cleaned
                } else if keep_braces {
                    format!("{{{}:{}}}", kv.key, cleaned)
                } else {
                    format!("{}:{}", kv.key, cleaned)
                };
                if !val.is_empty() {
                    extracted_values.push(val);
                }
            }
        }

        row.push(extracted_values.join(&separator));
    }

    Ok(())
}

#[tauri::command]
async fn extract_key_value_separate(
    column_index: usize,
    selected_keys: Vec<String>,
    column_prefix_name: String,
    keep_braces: bool,
    exclude_keys: bool,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }

    let mut new_col_indices = Vec::new();
    for key in &selected_keys {
        let col_name = if column_prefix_name.is_empty() {
            key.clone()
        } else {
            format!("{}{}", column_prefix_name, key)
        };
        excel.headers.push(col_name);
        new_col_indices.push(excel.headers.len() - 1);
    }

    for row in excel.rows.iter_mut() {
        let cell_content = if column_index < row.len() {
            row[column_index].clone()
        } else {
            String::new()
        };

        let key_values = parse_key_value_pairs(&cell_content);

        for (i, key) in selected_keys.iter().enumerate() {
            let target_idx = new_col_indices[i];
            if let Some(kv) = key_values.iter().find(|k| &k.key == key) {
                let cleaned = strip_string(&kv.value);
                let val = if exclude_keys {
                    cleaned
                } else if keep_braces {
                    format!("{{{}:{}}}", kv.key, cleaned)
                } else {
                    format!("{}:{}", kv.key, cleaned)
                };
                while row.len() <= target_idx {
                    row.push(String::new());
                }
                row[target_idx] = val;
            } else {
                while row.len() <= target_idx {
                    row.push(String::new());
                }
            }
        }
    }

    excel.total_cols = excel.headers.len();
    Ok(())
}

#[tauri::command]
async fn extract_json_column(
    column_index: usize,
    selected_keys: Vec<String>,
    custom_names: HashMap<String, String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }

    // 先收集所有key对应的新列名
    let mut key_to_col_idx: HashMap<String, usize> = HashMap::new();
    for key in &selected_keys {
        let col_name = custom_names.get(key).cloned().unwrap_or(key.clone());
        if !excel.headers.contains(&col_name) {
            excel.headers.push(col_name.clone());
        }
        let idx = excel.headers.iter().position(|h| h == &col_name).unwrap();
        key_to_col_idx.insert(key.clone(), idx);
    }

    for row in excel.rows.iter_mut() {
        let cell_content = if column_index < row.len() {
            row[column_index].clone()
        } else {
            String::new()
        };

        let (content, _, _) = extract_content_with_prefix(&cell_content);

        if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(&content) {
            let flat = flatten_json(&parsed, "");
            for key in &selected_keys {
                let target_col = key_to_col_idx[key];
                // 查找匹配的key
                let val = flat.iter()
                    .find(|(k, _)| k == key || k.ends_with(&format!(".{}", key)))
                    .map(|(_, v)| v.clone())
                    .unwrap_or_default();
                while row.len() <= target_col {
                    row.push(String::new());
                }
                row[target_col] = val;
            }
        } else {
            // JSON解析失败，填充空值
            for key in &selected_keys {
                let target_col = key_to_col_idx[key];
                while row.len() <= target_col {
                    row.push(String::new());
                }
                row[target_col] = String::new();
            }
        }
    }

    excel.total_cols = excel.headers.len();
    Ok(())
}

#[tauri::command]
async fn extract_jsonl_column(
    column_index: usize,
    selected_unique_ids: Vec<String>,
    custom_names: HashMap<String, String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }

    let mut col_name_to_idx: HashMap<String, usize> = HashMap::new();
    for uid in &selected_unique_ids {
        let col_name = custom_names.get(uid).cloned().unwrap_or(uid.clone());
        if !excel.headers.contains(&col_name) {
            excel.headers.push(col_name.clone());
        }
        let idx = excel.headers.iter().position(|h| h == &col_name).unwrap();
        col_name_to_idx.insert(uid.clone(), idx);
    }

    for row in excel.rows.iter_mut() {
        let cell_content = if column_index < row.len() {
            row[column_index].clone()
        } else {
            String::new()
        };

        let parsed = parse_jsonl(&cell_content);

        for uid in &selected_unique_ids {
            let target_col = *col_name_to_idx.get(uid).unwrap();
            // uid格式: key_occurrence_index
            let parts: Vec<&str> = uid.rsplitn(3, '_').collect();
            if parts.len() >= 3 {
                let key = parts[2];
                let target_val = parsed.iter()
                    .find(|kv| kv.key == key)
                    .map(|kv| strip_string(&kv.value))
                    .unwrap_or_default();
                while row.len() <= target_col {
                    row.push(String::new());
                }
                row[target_col] = target_val;
            }
        }
    }

    excel.total_cols = excel.headers.len();
    Ok(())
}

#[tauri::command]
async fn extract_multiple_json_column(
    column_index: usize,
    selected_block_ids: Vec<String>,
    custom_names: HashMap<String, String>,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }

    let mut col_name_to_idx: HashMap<String, usize> = HashMap::new();
    for bid in &selected_block_ids {
        let col_name = custom_names.get(bid).cloned().unwrap_or(bid.clone());
        if !excel.headers.contains(&col_name) {
            excel.headers.push(col_name.clone());
        }
        let idx = excel.headers.iter().position(|h| h == &col_name).unwrap();
        col_name_to_idx.insert(bid.clone(), idx);
    }

    for row in excel.rows.iter_mut() {
        let cell_content = if column_index < row.len() {
            row[column_index].clone()
        } else {
            String::new()
        };

        let blocks = extract_json_blocks(&cell_content);

        for bid in &selected_block_ids {
            let target_col = *col_name_to_idx.get(bid).unwrap();
            // bid格式: blockN_key
            let parts: Vec<&str> = bid.splitn(2, '_').collect();
            if parts.len() == 2 {
                let block_idx: usize = parts[0].trim_start_matches("block").parse().unwrap_or(1);
                let key = parts[1];
                let val = blocks.get(block_idx - 1)
                    .and_then(|b| b.get(key))
                    .cloned()
                    .unwrap_or_default();
                while row.len() <= target_col {
                    row.push(String::new());
                }
                row[target_col] = val;
            }
        }
    }

    excel.total_cols = excel.headers.len();
    Ok(())
}

#[tauri::command]
async fn extract_keyword_lines(
    column_index: usize,
    keywords: String,
    new_col_name: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }

    excel.headers.push(new_col_name.clone());
    let target_idx = excel.headers.len() - 1;
    let keyword_list: Vec<&str> = keywords.split(',').map(|k| k.trim()).filter(|k| !k.is_empty()).collect();

    for row in excel.rows.iter_mut() {
        let cell_content = if column_index < row.len() {
            row[column_index].clone()
        } else {
            String::new()
        };

        let lines: Vec<&str> = cell_content.split('\n').collect();
        let matched: Vec<&&str> = lines.iter()
            .filter(|line| keyword_list.iter().any(|kw| line.contains(kw)))
            .collect();
        let result = matched.iter().map(|s| **s).collect::<Vec<&str>>().join("\n");

        while row.len() <= target_idx {
            row.push(String::new());
        }
        row[target_idx] = result;
    }

    excel.total_cols = excel.headers.len();
    Ok(())
}

#[tauri::command]
async fn process_plain_text_escapes(
    column_index: usize,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut excel = state.excel.lock().map_err(|e| e.to_string())?;
    if column_index >= excel.total_cols {
        return Err("列索引超出范围".to_string());
    }

    for row in excel.rows.iter_mut() {
        if column_index < row.len() {
            row[column_index] = process_escape_chars(&row[column_index]);
        }
    }
    Ok(())
}

// ============ 导出 ============

#[tauri::command]
async fn export_excel_file(
    file_path: String,
    columns: Vec<String>,
    row_indices: Vec<usize>,
    state: State<'_, AppState>,
) -> Result<String, String> {
    let excel = state.excel.lock().map_err(|e| e.to_string())?;

    // 构建CSV内容 (使用UTF-8 BOM以支持Excel打开)
    let mut csv_content = String::from("\u{FEFF}");
    csv_content.push_str(&columns.join(","));
    csv_content.push('\n');

    for &idx in &row_indices {
        if idx < excel.rows.len() {
            let mut values = Vec::new();
            for col in &columns {
                if let Some(pos) = excel.headers.iter().position(|h| h == col) {
                    let val = if pos < excel.rows[idx].len() {
                        &excel.rows[idx][pos]
                    } else {
                        ""
                    };
                    // CSV转义
                    if val.contains(',') || val.contains('"') || val.contains('\n') {
                        values.push(format!("\"{}\"", val.replace('"', "\"\"")));
                    } else {
                        values.push(val.to_string());
                    }
                } else {
                    values.push(String::new());
                }
            }
            csv_content.push_str(&values.join(","));
            csv_content.push('\n');
        }
    }

    std::fs::write(&file_path, csv_content)
        .map_err(|e| format!("写入文件失败: {}", e))?;

    Ok(file_path)
}

// ============ 辅助函数 ============

#[derive(Debug)]
struct KeyValue {
    key: String,
    value: String,
}

fn parse_key_value_pairs(content: &str) -> Vec<KeyValue> {
    let text = content.to_string();
    let mut result = Vec::new();
    let mut start_index = 0;

    while start_index < text.len() {
        if let Some(open_idx) = text[start_index..].find('{') {
            let open_idx = start_index + open_idx;
            if let Some(colon_idx) = text[open_idx + 1..].find(':') {
                let colon_idx = open_idx + 1 + colon_idx;
                let key = text[open_idx + 1..colon_idx].trim().to_string();

                if key.is_empty() {
                    start_index = open_idx + 1;
                    continue;
                }

                let mut brace_count = 1;
                let mut close_idx = None;
                for (i, ch) in text[colon_idx + 1..].char_indices() {
                    if ch == '{' {
                        brace_count += 1;
                    } else if ch == '}' {
                        brace_count -= 1;
                        if brace_count == 0 {
                            close_idx = Some(colon_idx + 1 + i);
                            break;
                        }
                    }
                }

                if let Some(ci) = close_idx {
                    let value = text[colon_idx + 1..ci].trim().to_string();
                    result.push(KeyValue { key, value });
                    start_index = ci + 1;
                } else {
                    start_index = open_idx + 1;
                }
            } else {
                start_index = open_idx + 1;
            }
        } else {
            break;
        }
    }

    result
}

fn strip_string(s: &str) -> String {
    let mut cleaned = s.trim().to_string();
    if (cleaned.starts_with('"') && cleaned.ends_with('"'))
        || (cleaned.starts_with('\'') && cleaned.ends_with('\''))
    {
        cleaned = cleaned[1..cleaned.len() - 1].to_string();
    }
    cleaned
        .replace("\\n", "\n")
        .replace("\\t", "\t")
        .replace("\\r", "\r")
        .replace("\\\\", "\\")
        .replace("\\\"", "\"")
        .replace("\\'", "'")
        .trim()
        .to_string()
}

fn extract_content_with_prefix(text: &str) -> (String, String, String) {
    let s = text.trim();
    if let (Some(start), Some(end)) = (s.find('{'), s.rfind('}')) {
        if end > start {
            let prefix = s[..start].trim().to_string();
            let content = s[start..=end].to_string();
            let suffix = s[end + 1..].trim().to_string();
            return (content, prefix, suffix);
        }
    }
    (s.to_string(), String::new(), String::new())
}

fn flatten_json(val: &serde_json::Value, prefix: &str) -> Vec<(String, String)> {
    let mut result = Vec::new();
    match val {
        serde_json::Value::Object(map) => {
            for (k, v) in map {
                let new_prefix = if prefix.is_empty() {
                    k.clone()
                } else {
                    format!("{}.{}", prefix, k)
                };
                if v.is_object() {
                    result.extend(flatten_json(v, &new_prefix));
                } else {
                    result.push((new_prefix, v.to_string().trim_matches('"').to_string()));
                }
            }
        }
        _ => {
            result.push((prefix.to_string(), val.to_string().trim_matches('"').to_string()));
        }
    }
    result
}

#[derive(Debug)]
struct JsonlKv {
    key: String,
    value: String,
}

fn parse_jsonl(content: &str) -> Vec<JsonlKv> {
    let mut result = Vec::new();
    let mut key_count: HashMap<String, usize> = HashMap::new();
    let mut start_index = 0;
    let chars: Vec<char> = content.chars().collect();

    while start_index < chars.len() {
        if let Some(open_idx) = chars[start_index..].iter().position(|&c| c == '{') {
            let open_idx = start_index + open_idx;
            if let Some(colon_idx) = chars[open_idx + 1..].iter().position(|&c| c == ':') {
                let colon_idx = open_idx + 1 + colon_idx;
                let raw_key: String = chars[open_idx + 1..colon_idx].iter().collect();
                let key = raw_key.trim().to_string();

                if key.is_empty() {
                    start_index = open_idx + 1;
                    continue;
                }

                let mut brace_count = 1;
                let mut close_idx = None;
                for (i, &ch) in chars[colon_idx + 1..].iter().enumerate() {
                    if ch == '{' {
                        brace_count += 1;
                    } else if ch == '}' {
                        brace_count -= 1;
                        if brace_count == 0 {
                            close_idx = Some(colon_idx + 1 + i);
                            break;
                        }
                    }
                }

                if let Some(ci) = close_idx {
                    let raw_value: String = chars[colon_idx + 1..ci].iter().collect();
                    let processed = strip_string(&raw_value.trim().to_string());

                    *key_count.entry(key.clone()).or_insert(0) += 1;
                    let occurrence = key_count[&key];
                    let unique_id = format!("{}_{}_{}", key, occurrence, open_idx);

                    result.push(JsonlKv {
                        key: unique_id,
                        value: processed,
                    });
                    start_index = ci + 1;
                } else {
                    start_index = open_idx + 1;
                }
            } else {
                start_index = open_idx + 1;
            }
        } else {
            break;
        }
    }

    result
}

fn extract_json_blocks(content: &str) -> Vec<HashMap<String, String>> {
    let mut blocks = Vec::new();
    let mut current = 0;

    while current < content.len() {
        if let Some(start) = content[current..].find('{') {
            let start = current + start;
            let mut brace_count = 1;
            let mut end = None;
            let chars: Vec<char> = content[start + 1..].chars().collect();
            let mut char_idx = start + 1;
            for ch in chars {
                if ch == '{' {
                    brace_count += 1;
                } else if ch == '}' {
                    brace_count -= 1;
                    if brace_count == 0 {
                        end = Some(char_idx);
                        break;
                    }
                }
                char_idx += ch.len_utf8();
            }

            if let Some(end) = end {
                let json_str = &content[start..=end];
                if let Ok(val) = serde_json::from_str::<serde_json::Value>(json_str) {
                    if let serde_json::Value::Object(map) = val {
                        let mut block = HashMap::new();
                        for (k, v) in map {
                            block.insert(k, v.to_string().trim_matches('"').to_string());
                        }
                        blocks.push(block);
                    }
                }
                current = end + 1;
            } else {
                break;
            }
        } else {
            break;
        }
    }

    blocks
}

fn process_escape_chars(text: &str) -> String {
    text.replace("\\n", "\n")
        .replace("\\t", "\t")
        .replace("\\r", "\r")
        .replace("\\\\", "\\")
        .replace("\\\"", "\"")
        .replace("\\'", "'")
        .replace("\\b", "\x08")
        .replace("\\f", "\x0c")
        .replace("\\v", "\x0b")
}

// ============ 应用入口 ============

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(AppState {
            excel: Mutex::new(ExcelState::default()),
        })
        .invoke_handler(tauri::generate_handler![
            load_excel_file,
            get_file_meta,
            get_rows_range,
            get_row,
            get_column_sample,
            apply_column_prefix_suffix,
            apply_column_replace,
            apply_cell_edit,
            apply_column_rename,
            apply_filter,
            extract_key_value_pairs,
            extract_key_value_separate,
            extract_json_column,
            extract_jsonl_column,
            extract_multiple_json_column,
            extract_keyword_lines,
            process_plain_text_escapes,
            export_excel_file,
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
