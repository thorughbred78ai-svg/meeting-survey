//! 會議調查管理系統 Meeting Survey System（Rust 版）
//! 單一 axum 服務：前端靜態檔案內嵌 binary，資料以 JSON 存於 data/。
//! 創作者：HHHuang，MIT 授權。


// 全域記憶體分配器：mimalloc（Microsoft 維護，小體積、高效能；
// 可用 --no-default-features 關閉，改回系統分配器）。
#[cfg(feature = "mimalloc")]
#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use axum::{
    body::Bytes,
    extract::{DefaultBodyLimit, Path},
    http::{header, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use serde_json::{json, Value};
use std::{
    path::PathBuf,
    sync::{Mutex, OnceLock},
};

const STORES: &[&str] = &[
    "attendees", "meetingRooms", "contacts", "meetings",
    "surveys", "responses", "settings", "checkins",
];
const MAX_BODY: usize = 10 * 1024 * 1024;

static FILES: &[(&str, &[u8])] = &[
    ("css/dark.css", include_bytes!("../static/css/dark.css")), 
    ("css/layout.css", include_bytes!("../static/css/layout.css")), 
    ("css/style.css", include_bytes!("../static/css/style.css")), 
    ("index.html", include_bytes!("../static/index.html")), 
    ("js/app.js", include_bytes!("../static/js/app.js")), 
    ("js/config.js", include_bytes!("../static/js/config.js")), 
    ("js/db.js", include_bytes!("../static/js/db.js")),
    ("js/i18n.js", include_bytes!("../static/js/i18n.js")), 
    ("js/router.js", include_bytes!("../static/js/router.js")), 
    ("js/utils.js", include_bytes!("../static/js/utils.js")), 
    ("js/vendor/qrcode.min.js", include_bytes!("../static/js/vendor/qrcode.min.js")), 
    ("modules/attendees.js", include_bytes!("../static/modules/attendees.js")), 
    ("modules/auth.js", include_bytes!("../static/modules/auth.js")), 
    ("modules/checkin.js", include_bytes!("../static/modules/checkin.js")), 
    ("modules/contacts.js", include_bytes!("../static/modules/contacts.js")), 
    ("modules/dashboard.js", include_bytes!("../static/modules/dashboard.js")), 
    ("modules/email.js", include_bytes!("../static/modules/email.js")), 
    ("modules/meetingrooms.js", include_bytes!("../static/modules/meetingrooms.js")), 
    ("modules/meetings.js", include_bytes!("../static/modules/meetings.js")), 
    ("modules/reports.js", include_bytes!("../static/modules/reports.js")), 
    ("modules/respond.js", include_bytes!("../static/modules/respond.js")), 
    ("modules/scheduler.js", include_bytes!("../static/modules/scheduler.js")), 
    ("modules/settings.js", include_bytes!("../static/modules/settings.js")), 
    ("modules/statistics.js", include_bytes!("../static/modules/statistics.js")), 
    ("modules/survey.js", include_bytes!("../static/modules/survey.js")), 
];

fn data_dir() -> PathBuf {
    std::env::var("MEETING_SURVEY_DATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("data"))
}

fn lock() -> &'static Mutex<()> {
    static L: OnceLock<Mutex<()>> = OnceLock::new();
    L.get_or_init(|| Mutex::new(()))
}

fn valid_store(s: &str) -> bool { STORES.contains(&s) }
fn valid_id(s: &str) -> bool {
    !s.is_empty() && s.len() <= 200
        && s.chars().all(|c| c.is_ascii_alphanumeric() || "-_".contains(c))
}

fn load(store: &str) -> Vec<Value> {
    let p = data_dir().join(format!("{store}.json"));
    std::fs::read(&p)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default()
}

fn save(store: &str, items: &[Value]) -> std::io::Result<()> {
    let dir = data_dir();
    std::fs::create_dir_all(&dir)?;
    let tmp = dir.join(format!(".{store}.json.tmp"));
    std::fs::write(&tmp, serde_json::to_vec(items).unwrap())?;
    std::fs::rename(&tmp, dir.join(format!("{store}.json")))
}

fn err(code: StatusCode, msg: &str) -> Response {
    (code, Json(json!({"error": msg}))).into_response()
}

async fn health() -> Json<Value> { Json(json!({"ok": true, "service": "meeting-survey"})) }

async fn list(Path(store): Path<String>) -> Response {
    if !valid_store(&store) { return err(StatusCode::NOT_FOUND, "unknown store"); }
    let _g = lock().lock().unwrap();
    Json(load(&store)).into_response()
}

async fn get_one(Path((store, id)): Path<(String, String)>) -> Response {
    if !valid_store(&store) || !valid_id(&id) { return err(StatusCode::NOT_FOUND, "not found"); }
    let _g = lock().lock().unwrap();
    match load(&store).into_iter().find(|v| v.get("id").and_then(|x| x.as_str()) == Some(&id)) {
        Some(v) => Json(v).into_response(),
        None => err(StatusCode::NOT_FOUND, "not found"),
    }
}

async fn put_one(Path((store, id)): Path<(String, String)>, body: Bytes) -> Response {
    if !valid_store(&store) || !valid_id(&id) { return err(StatusCode::BAD_REQUEST, "invalid store or id"); }
    let mut v: Value = match serde_json::from_slice::<Value>(&body) {
        Ok(v) if v.is_object() => v,
        _ => return err(StatusCode::BAD_REQUEST, "body must be a JSON object"),
    };
    v["id"] = json!(id);
    let _g = lock().lock().unwrap();
    let mut items = load(&store);
    if let Some(slot) = items.iter_mut().find(|x| x.get("id").and_then(|y| y.as_str()) == Some(&id)) {
        *slot = v.clone();
    } else {
        items.push(v.clone());
    }
    match save(&store, &items) {
        Ok(()) => Json(v).into_response(),
        Err(e) => err(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
    }
}

async fn delete_one(Path((store, id)): Path<(String, String)>) -> Response {
    if !valid_store(&store) || !valid_id(&id) { return err(StatusCode::BAD_REQUEST, "invalid store or id"); }
    let _g = lock().lock().unwrap();
    let mut items = load(&store);
    items.retain(|x| x.get("id").and_then(|y| y.as_str()) != Some(&id));
    match save(&store, &items) {
        Ok(()) => Json(json!({"ok": true})).into_response(),
        Err(e) => err(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
    }
}

async fn clear(Path(store): Path<String>) -> Response {
    if !valid_store(&store) { return err(StatusCode::NOT_FOUND, "unknown store"); }
    let _g = lock().lock().unwrap();
    match save(&store, &[]) {
        Ok(()) => Json(json!({"ok": true})).into_response(),
        Err(e) => err(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
    }
}

fn mime(path: &str) -> &'static str {
    match path.rsplit('.').next().unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "svg" => "image/svg+xml",
        _ => "application/octet-stream",
    }
}

async fn static_file(Path(path): Path<String>) -> Response {
    let path = if path.is_empty() { "index.html".to_string() } else { path };
    match FILES.iter().find(|(n, _)| *n == path) {
        Some((n, bytes)) => (
            [(header::CONTENT_TYPE, mime(n))],
            Bytes::from_static(bytes),
        ).into_response(),
        None => err(StatusCode::NOT_FOUND, "not found"),
    }
}

async fn index() -> Response { static_file(Path(String::new())).await }


// --- systemd socket activation + idle exit (no extra dependencies) ---
// When started via a .socket unit, systemd passes the listening socket as
// fd 3 and sets LISTEN_FDS>=1; otherwise we bind the address ourselves.
// After IDLE_TIMEOUT_SECS (default 600, 0 = disabled) with no requests the
// process exits and the socket unit re-activates it on the next connection.
static LAST_ACTIVITY: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

fn now_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

async fn track_activity(req: axum::extract::Request, next: axum::middleware::Next) -> Response {
    LAST_ACTIVITY.store(now_secs(), std::sync::atomic::Ordering::Relaxed);
    let resp = next.run(req).await;
    LAST_ACTIVITY.store(now_secs(), std::sync::atomic::Ordering::Relaxed);
    resp
}

fn spawn_idle_exit(service: &'static str) {
    let timeout: u64 = std::env::var("IDLE_TIMEOUT_SECS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(600);
    LAST_ACTIVITY.store(now_secs(), std::sync::atomic::Ordering::Relaxed);
    if timeout == 0 {
        return;
    }
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_secs(1));
        let last = LAST_ACTIVITY.load(std::sync::atomic::Ordering::Relaxed);
        if now_secs().saturating_sub(last) >= timeout {
            println!(
                "{service} idle for {timeout}s, exiting (socket activation restarts on next request)"
            );
            std::process::exit(0);
        }
    });
}

async fn make_listener(addr: &str) -> std::io::Result<tokio::net::TcpListener> {
    // systemd socket activation is Unix-only; on other platforms (e.g.
    // Windows CI) always bind the address ourselves.
    #[cfg(unix)]
    {
        let listen_fds: i32 = std::env::var("LISTEN_FDS")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(0);
        if listen_fds >= 1 {
            use std::os::unix::io::FromRawFd;
            // SAFETY: systemd socket activation passes the listening socket as fd 3.
            let std_listener = unsafe { std::net::TcpListener::from_raw_fd(3) };
            std_listener.set_nonblocking(true)?;
            return tokio::net::TcpListener::from_std(std_listener);
        }
    }
    tokio::net::TcpListener::bind(&addr).await
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8895);
    let app = Router::new()
        .route("/", get(index))
        .route("/api/health", get(health))
        .route("/api/stores/{store}", get(list).delete(clear))
        .route("/api/stores/{store}/{id}", get(get_one).put(put_one).delete(delete_one))
        .route("/{*path}", get(static_file))
        .layer(DefaultBodyLimit::max(MAX_BODY));
    let addr = std::env::var("BIND_ADDR").unwrap_or_else(|_| format!("127.0.0.1:{port}"));
    let app = app.layer(axum::middleware::from_fn(track_activity));
    spawn_idle_exit("meeting-survey");
    let listener = match make_listener(&addr).await {
        Ok(v) => v,
        Err(e) => { eprintln!("error: cannot bind {addr}: {e} (address already in use or invalid; set PORT or BIND_ADDR to a free address)"); std::process::exit(1); }
    };
    println!(
        "meeting-survey listening on http://{}",
        listener.local_addr().map(|a| a.to_string()).unwrap_or(addr)
    );
    if let Err(e) = axum::serve(listener, app).await { eprintln!("error: server failed: {e}"); std::process::exit(1); }
}
