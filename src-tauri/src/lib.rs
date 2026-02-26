// #[cfg_attr(mobile, tauri::mobile_entry_point)]
// pub fn run() {
//   tauri::Builder::default()
//     .setup(|app| {
//       if cfg!(debug_assertions) {
//         app.handle().plugin(
//           tauri_plugin_log::Builder::default()
//             .level(log::LevelFilter::Info)
//             .build(),
//         )?;
//       }
//       Ok(())
//     })
//     .run(tauri::generate_context!())
//     .expect("error while running tauri application");
// }


use tauri::{Manager, Emitter};
use std::path::PathBuf;

#[tauri::command]
async fn open_download_folder() -> Result<String, String> {
    println!("open_download_folder 被调用");
    
    // 获取下载目录
    let download_dir = if let Some(dir) = dirs::download_dir() {
        println!("找到下载目录: {:?}", dir);
        dir
    } else {
        println!("使用默认下载目录");
        PathBuf::from("C:\\Users\\Public\\Downloads")
    };
    
    let dir_str = download_dir.to_string_lossy().to_string();
    
    // 打开文件夹
    #[cfg(target_os = "windows")]
    {
        match std::process::Command::new("explorer")
            .arg(&dir_str)
            .spawn()
        {
            Ok(_) => println!("成功打开文件夹: {}", dir_str),
            Err(e) => {
                println!("打开文件夹失败: {}", e);
                return Err(format!("打开文件夹失败: {}", e));
            }
        }
    }
    
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dir_str)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&dir_str)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    
    Ok(dir_str)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_shell::init())
    .invoke_handler(tauri::generate_handler![open_download_folder])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      
      println!("Tauri 应用初始化完成");
      
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}