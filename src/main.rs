#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde_json::{Value,json};
use std::{
    collections::{HashMap,VecDeque},env,fs,
    io::{Read,Seek,SeekFrom},
    path::PathBuf,process::{Child,Command},
    sync::{Arc,Mutex},thread,
    time::{Duration,SystemTime,UNIX_EPOCH},
};
use tiny_http::{Server,Response,Request,Header,Method};
include!(concat!(env!("OUT_DIR"),"/assets.rs"));
const ROLES:[&str;12]=["opencode","antigravity","dev","qa","res","designer","pm","arch","ops","gate","codex","claude"];
const SUBAGENT_DESKS:[&str;8]=["dev","res","qa","designer","arch","ops","gate","pm"];
type State=Arc<Mutex<Value>>;
const CONNECTOR:&str=include_str!("../connector/index.ts");
fn plugin_path()->PathBuf{
    let home=PathBuf::from(env::var_os("USERPROFILE").or_else(||env::var_os("HOME")).unwrap_or_default());
    env::var_os("XDG_CONFIG_HOME").map(PathBuf::from).unwrap_or_else(||home.join(".config")).join("opencode/plugins/nightshift/index.ts")
}
fn now()->u64{SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64}
fn update(state:&mut Value,id:&str,status:&str,text:&str){
    let agent=&mut state["office"][id];
    agent["status"]=json!(status);
    let history=agent["events"].as_array_mut().unwrap();
    history.insert(0,json!({"time":now(),"text":text.chars().take(240).collect::<String>(),"status":status}));
    history.truncate(40);
}
fn set_label(state:&mut Value,id:&str,label:Option<&str>){
    let agent=&mut state["office"][id];
    match label{
        Some(l) if !l.is_empty()=>{agent["label"]=json!(l.chars().take(60).collect::<String>());}
        _=>{if let Some(obj)=agent.as_object_mut(){obj.remove("label");}}
    }
}
fn clean_arg(val:&Value)->Option<String>{
    let raw=val.as_str()?.trim();
    if raw.is_empty(){return None}
    let decoded=if raw.starts_with('"')&&raw.ends_with('"'){
        serde_json::from_str::<String>(raw).unwrap_or_else(|_|raw.to_string())
    }else{raw.to_string()};
    let one_line=decoded.split_whitespace().collect::<Vec<_>>().join(" ");
    if one_line.is_empty(){None}else{Some(one_line.chars().take(80).collect())}
}
fn extract_conversation_id(content:&str)->Option<String>{
    let idx=content.find("\"conversationId\"")?;
    let rest=&content[idx+"\"conversationId\"".len()..];
    let colon=rest.find(':')?;
    let after=&rest[colon+1..].trim_start();
    let quoted=after.strip_prefix('"')?;
    let end=quoted.find('"')?;
    let id=&quoted[..end];
    if id.is_empty(){None}else{Some(id.to_string())}
}
fn preferred_desk(role:&str,type_name:&str)->&'static str{
    let key=format!("{} {}",role,type_name).to_ascii_lowercase();
    let has=|terms:&[&str]|terms.iter().any(|t|key.contains(t));
    if has(&["research","explore","investigat","analyst","browser","search"]){"res"}
    else if has(&["qa","test","verif","debug","bug","audit"]){"qa"}
    else if has(&["design","ui","ux","css","style","image","visual","frontend"]){"designer"}
    else if has(&["arch","plan","system","schema","database","data"]){"arch"}
    else if has(&["deploy","ops","devops","ci","infra","perf","optimiz","security"]){"ops"}
    else if has(&["review","gate","lint","critic"]){"gate"}
    else if has(&["pm","manager","coord","lead","orchestr","swarm"]){"pm"}
    else{"dev"}
}
fn pick_desk(state:&State,role:&str,type_name:&str)->&'static str{
    let pref=preferred_desk(role,type_name);
    let s=state.lock().unwrap();
    if s["office"][pref]["status"]!="working"{return pref}
    SUBAGENT_DESKS.into_iter().find(|d|s["office"][*d]["status"]!="working").unwrap_or(pref)
}
fn active_step_title(args:&Value)->Option<String>{
    let steps_val=args.get("steps")?;
    let parsed:Value=if let Some(s)=steps_val.as_str(){
        serde_json::from_str(s).ok()?
    }else{steps_val.clone()};
    for step in parsed.as_array()?{
        if step["status"].as_str()==Some("in_progress"){
            if let Some(title)=step["title"].as_str(){
                let clean=title.split_whitespace().collect::<Vec<_>>().join(" ");
                if !clean.is_empty(){return Some(clean.chars().take(80).collect())}
            }
        }
    }
    None
}
#[derive(Default)]
struct Tracker{
    desks:HashMap<String,(&'static str,Option<String>)>,
    pending:HashMap<String,VecDeque<(String,String)>>,
}
impl Tracker{
    fn desk_for(&mut self,session:&str,record:&Value,state:&State)->(&'static str,Option<String>){
        if let Some(entry)=self.desks.get(session){return entry.clone()}
        if record["type"].as_str()==Some("SYSTEM_MESSAGE")
            &&record["content"].as_str().is_some_and(|c|c.contains("sender="))
        {
            let desk=pick_desk(state,"Subagent","");
            let entry=(desk,Some("Subagent".to_string()));
            self.desks.insert(session.to_string(),entry.clone());
            return entry;
        }
        ("antigravity",None)
    }
}
fn activity(state:&State,tracker:&mut Tracker,session:&str,record:&Value){
    let (desk,label)=tracker.desk_for(session,record,state);
    let emit=|status:&str,text:&str|{
        let mut s=state.lock().unwrap();
        if let Some(ref l)=label{set_label(&mut s,desk,Some(l))}
        update(&mut s,desk,status,text);
    };
    match record["type"].as_str(){
        Some("USER_INPUT")=>emit("working","Received a new request"),
        Some("SYSTEM_MESSAGE")=>{
            if desk!="antigravity"{emit("working","Started subagent task")}
        }
        Some("PLANNER_RESPONSE")=>{
            if let Some(calls)=record["tool_calls"].as_array().filter(|x|!x.is_empty()){
                for call in calls{
                    let tool=call["name"].as_str().unwrap_or("");
                    let args=&call["args"];
                    if tool=="invoke_subagent"{
                        let role=args.get("Role").and_then(clean_arg).unwrap_or_else(||"Subagent".to_string());
                        let tname=args.get("TypeName").and_then(clean_arg).unwrap_or_default();
                        tracker.pending.entry(session.to_string()).or_default().push_back((role.clone(),tname));
                        emit("working",&format!("Delegating to {role}"));
                        continue
                    }
                    if tool=="update_focus"{
                        if let Some(focus)=args.get("focus").and_then(clean_arg){
                            emit("working",&focus);
                            continue
                        }
                    }
                    if tool=="update_steps"{
                        if let Some(title)=active_step_title(args){
                            emit("working",&format!("Step: {title}"));
                            continue
                        }
                    }
                    if tool=="send_message"{
                        emit("working",if desk=="antigravity"{"Messaging a subagent"}else{"Reporting back to parent"});
                        continue
                    }
                    let has=|terms:&[&str]|terms.iter().any(|t|tool.contains(t));
                    if has(&["ask","permission"]){emit("blocked","Waiting for input");continue}
                    if has(&["command","terminal","shell"]){
                        if let Some(summary)=args.get("toolSummary").and_then(clean_arg){
                            emit("working",&format!("Terminal: {summary}"));
                        }else{emit("working","Using the terminal")}
                        continue
                    }
                    let msg=if has(&["edit","write","replace","patch"]){"Editing a file"}
                    else if has(&["web","browser"]){"Browsing the web"}
                    else if has(&["read","view","list"]){"Reading project context"}
                    else if has(&["grep","search","find"]){"Searching the project"}
                    else{"Calling a tool"};
                    emit("working",msg)
                }
            }else if record["content"].is_string(){
                if desk=="antigravity"{emit("idle","Response recorded")}
                else{emit("done","Task completed")}
            }
        }
        Some("GENERIC")=>{
            if let Some(content)=record["content"].as_str(){
                if content.contains("Created the following subagent:"){
                    if let Some(child_id)=extract_conversation_id(content){
                        let (role,tname)=tracker.pending.get_mut(session)
                            .and_then(|q|q.pop_front())
                            .unwrap_or_else(||("Subagent".to_string(),String::new()));
                        let child_desk=pick_desk(state,&role,&tname);
                        tracker.desks.insert(child_id,(child_desk,Some(role.clone())));
                        let mut s=state.lock().unwrap();
                        set_label(&mut s,child_desk,Some(&role));
                        update(&mut s,child_desk,"working",&format!("Assigned: {role}"));
                    }
                }
            }
            if let Some(code)=record["exit_code"].as_i64(){
                emit("working",&format!("Command exited with code {code}"))
            }
        }
        _=>if let Some(code)=record["exit_code"].as_i64(){
            emit("working",&format!("Command exited with code {code}"))
        }
    }
}
#[derive(Default)]
struct Cursor{offset:u64,pending:Vec<u8>,skip:bool}
impl Cursor{
    fn consume(&mut self,buf:&[u8],state:&State,tracker:&mut Tracker,session:&str){
        for part in buf.split_inclusive(|b|*b==b'\n'){
            if self.pending.len()+part.len()>2_000_000{self.skip=true}
            if !self.skip{self.pending.extend_from_slice(part)}
            if part.ends_with(b"\n"){
                if !self.skip{
                    if let Ok(v)=serde_json::from_slice::<Value>(&self.pending){activity(state,tracker,session,&v)}
                }
                self.pending.clear();self.skip=false;
            }
        }
        self.offset+=buf.len() as u64
    }
}
fn watch(state:State){
    let home=PathBuf::from(env::var_os("USERPROFILE").or_else(||env::var_os("HOME")).unwrap_or_default());
    let plugin=plugin_path();
    let roots=match env::var_os("NIGHTSHIFT_BRAIN"){
        Some(path)=>vec![PathBuf::from(path)],
        None=>vec![home.join(".gemini/antigravity/brain"),home.join(".gemini/antigravity-ide/brain")]
    };
    let started=SystemTime::now();
    let mut offsets=HashMap::new();
    let mut tracker=Tracker::default();
    loop{
        let mut count=0;
        for root in &roots {
            let Ok(dirs)=fs::read_dir(root) else{continue};
            for dir in dirs.flatten(){
                if !dir.file_type().is_ok_and(|t|t.is_dir()){continue}
                let session=dir.file_name().to_string_lossy().to_string();
                let path=dir.path().join(".system_generated/logs/transcript.jsonl");
                let Ok(meta)=fs::metadata(&path) else{continue};
                count+=1;
                let pos=offsets.entry(path.clone()).or_insert_with(|| Cursor{
                    offset:if meta.modified().is_ok_and(|m|m>=started){0}else{meta.len()},..Default::default()
                });
                if pos.offset>meta.len(){*pos=Cursor::default()}
                if meta.len()<=pos.offset{continue}
                let Ok(mut file)=fs::File::open(path) else{continue};
                if file.seek(SeekFrom::Start(pos.offset)).is_err(){continue}
                let mut buf=[0;65536];
                while pos.offset<meta.len(){
                    match file.read(&mut buf){
                        Ok(0)|Err(_)=>break,
                        Ok(n)=>pos.consume(&buf[..n],&state,&mut tracker,&session)
                    }
                }
            }
        }
        {
            let mut s=state.lock().unwrap();
            s["connections"]=json!({"folders":count,"plugin":plugin.is_file()});
            for id in ROLES{
                let a=&s["office"][id];
                if a["status"]=="working"&&now().saturating_sub(a["events"][0]["time"].as_u64().unwrap_or_default())>90000{
                    update(&mut s,id,"idle","No recent signal");
                    if id!="antigravity"&&id!="opencode"{set_label(&mut s,id,None)}
                }
            }
        }
        thread::sleep(Duration::from_millis(1400))
    }
}
fn header<'a>(req:&'a Request,key:&'static str)->&'a str{
    req.headers().iter().find(|h|h.field.equiv(key)).map(|h|h.value.as_str()).unwrap_or("")
}
fn respond(mut r:Request,state:&State,port:u16){
    let host=header(&r,"Host");
    let origin=header(&r,"Origin");
    if (host!=format!("127.0.0.1:{port}")&&host!=format!("localhost:{port}"))||(!origin.is_empty()&&origin!=format!("http://{host}")){
        let _=r.respond(Response::empty(403));return
    }
    let path=r.url().split('?').next().unwrap_or("/");
    if matches!(path,"/api/connect"|"/api/disconnect")&&r.method()==&Method::Post{
        let target=plugin_path();
        let install=path=="/api/connect";
        let result:Result<(),std::io::Error>=if install{
            match target.parent(){Some(p)=>fs::create_dir_all(p),None=>Ok(())}
                .and_then(|()|fs::write(&target,CONNECTOR))
        }else{
            match fs::remove_file(&target){Ok(())=>Ok(()),Err(e)if e.kind()==std::io::ErrorKind::NotFound=>Ok(()),Err(e)=>Err(e)}
        };
        let (code,body)=match result{
            Ok(())=>(200,json!({"ok":true,"installed":install,"path":target.to_string_lossy()})),
            Err(e)=>(500,json!({"ok":false,"error":e.to_string()})),
        };
        let _=r.respond(Response::from_data(body.to_string().into_bytes()).with_status_code(code).with_header(Header::from_bytes("Content-Type","application/json").unwrap()));
        return
    }
    let (bytes,mime)=if path=="/api/status"&&r.method()==&Method::Post{
        if header(&r,"Content-Type").split(';').next()!=Some("application/json"){let _=r.respond(Response::empty(415));return}
        let mut raw=vec![];
        if r.as_reader().take(8193).read_to_end(&mut raw).is_err()||raw.len()>8192{let _=r.respond(Response::empty(413));return}
        let data:Value=serde_json::from_slice(&raw).unwrap_or_default();
        let id=data["agent"].as_str().or_else(||ROLES.into_iter().find(|k|data[*k].is_string())).unwrap_or("");
        let status=data["status"].as_str().or_else(||data[id].as_str()).unwrap_or("");
        if !ROLES.contains(&id)||!["working","idle","blocked","done"].contains(&status){let _=r.respond(Response::empty(400));return}
        update(&mut state.lock().unwrap(),id,status,data["message"].as_str().or_else(||data["workflow"].as_str()).unwrap_or(status));
        let _=r.respond(Response::empty(204));return
    }else if r.method()!=&Method::Get{let _=r.respond(Response::empty(405));return}
    else if path=="/api/status"{(state.lock().unwrap().to_string().into_bytes(),"application/json")}
    else if let Some(b)=asset(if path=="/"{"/index.html"}else{path}){
        let mime=match path.rsplit('.').next(){Some("css")=>"text/css",Some("js")=>"text/javascript",Some("png")=>"image/png",_=>"text/html; charset=utf-8"};
        (b.to_vec(),mime)
    }else{let _=r.respond(Response::empty(404));return};
    let _=r.respond(Response::from_data(bytes).with_header(Header::from_bytes("Content-Type",mime).unwrap()).with_header(Header::from_bytes("Cache-Control","no-store").unwrap()));
}
fn find_app_browser()->Option<PathBuf>{
    let mut candidates=Vec::new();
    for var in ["ProgramFiles(x86)","ProgramFiles"]{
        if let Some(base)=env::var_os(var){
            let base=PathBuf::from(base);
            candidates.push(base.join("Microsoft/Edge/Application/msedge.exe"));
            candidates.push(base.join("Google/Chrome/Application/chrome.exe"));
        }
    }
    if let Some(local)=env::var_os("LOCALAPPDATA"){
        let base=PathBuf::from(local);
        candidates.push(base.join("Microsoft/Edge/Application/msedge.exe"));
        candidates.push(base.join("Google/Chrome/Application/chrome.exe"));
    }
    candidates.into_iter().find(|p|p.is_file())
}
fn server_ready(port:u16)->bool{
    use std::net::{SocketAddr,TcpStream};
    for _ in 0..50{
        let addr=SocketAddr::from(([127,0,0,1],port));
        if TcpStream::connect_timeout(&addr,Duration::from_millis(200)).is_ok(){return true}
        thread::sleep(Duration::from_millis(100));
    }
    false
}
fn app_window_exists()->bool{
    if cfg!(not(windows)){return false}
    #[cfg(windows)]
    {
        use std::ffi::c_void;
        type HWND=*mut c_void;
        type WNDENUMPROC=unsafe extern "system" fn(HWND,isize)->i32;
        #[link(name="user32")]
        unsafe extern "system"{
            fn EnumWindows(cb:WNDENUMPROC,lparam:isize)->i32;
            fn IsWindowVisible(hwnd:HWND)->i32;
            fn GetWindowTextLengthW(hwnd:HWND)->i32;
            fn GetWindowTextW(hwnd:HWND,buf:*mut u16,max:i32)->i32;
            fn GetClassNameW(hwnd:HWND,buf:*mut u16,max:i32)->i32;
        }
        unsafe extern "system" fn check(hwnd:HWND,lparam:isize)->i32{
            unsafe{
                if IsWindowVisible(hwnd)==0{return 1}
                let len=GetWindowTextLengthW(hwnd);
                if len<=0{return 1}
                let mut buf=vec![0u16;(len+1) as usize];
                if GetWindowTextW(hwnd,buf.as_mut_ptr(),buf.len() as i32)<=0{return 1}
                let title=String::from_utf16_lossy(&buf[..len as usize]);
                // Only Edge/Chrome windows count: other windows (Explorer
                // folders, terminals, OpenCode) may also mention Nightshift.
                let mut cls=[0u16;64];
                let clen=GetClassNameW(hwnd,cls.as_mut_ptr(),cls.len() as i32);
                let class=if clen>0{String::from_utf16_lossy(&cls[..clen as usize])}else{String::new()};
                if class=="Chrome_WidgetWin_1"&&title.contains("Nightshift"){*(lparam as *mut bool)=true;return 0}
                1
            }
        }
        let mut found=false;
        unsafe{EnumWindows(check,&mut found as *mut bool as isize)};
        return found
    }
    #[allow(unreachable_code)]
    false
}
fn wait_for_window_close(child:Option<&mut Child>){
    // Edge may hand off to an existing process: the launcher can exit while
    // the app window lives on in another process. Keep the server up while
    // the Nightshift window exists; only quit once it has been seen and gone.
    // With no child (default-browser fallback) the child is never done, so
    // disappearance of a seen window is still detected the same way.
    let mut child=child;
    let mut seen=false;
    let mut missing=0;
    let mut waited=0;
    loop{
        thread::sleep(Duration::from_millis(500));
        let child_done=child.as_deref_mut().is_some_and(|c|matches!(c.try_wait(),Ok(Some(_))));
        if app_window_exists(){seen=true;missing=0;waited=0}
        else if seen{missing+=1;if missing>=3{break}}
        else if child_done{waited+=1;if waited>=20{break}}
    }
}
fn open_app_window(url:&str)->Option<Child>{
    let exe=find_app_browser()?;
    let profile=env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(||env::temp_dir()).join("Nightshift/profile");
    let _=fs::create_dir_all(&profile);
    Command::new(exe)
        .arg(format!("--app={url}"))
        .arg(format!("--user-data-dir={}",profile.display()))
        .args(["--no-first-run","--disable-features=Translate","--window-size=1280,800"])
        .spawn().ok()
}
fn main(){
    let port=env::var("NIGHTSHIFT_PORT").ok().and_then(|v|v.parse().ok()).unwrap_or(5174);
    let url=format!("http://127.0.0.1:{port}");
    let args:Vec<String>=env::args().collect();
    let headless=args.iter().any(|a|a=="--no-open"||a=="--server");
    let server=match Server::http(("127.0.0.1",port)){
        Ok(s)=>s,
        Err(_)=>{ // Already running: just open a window on the live instance.
            if !headless{server_ready(port);let _=open_app_window(&url);}
            return
        }
    };
    let server=Arc::new(server);
    let mut data=json!({"office":{},"connections":{}});
    for id in ROLES{data["office"][id]=json!({"events":[],"status":"idle"})}
    let state=Arc::new(Mutex::new(data));
    let watcher=state.clone();thread::spawn(move||watch(watcher));
    for _ in 0..4{
        let (srv,s)=(server.clone(),state.clone());
        thread::spawn(move||for r in srv.incoming_requests(){respond(r,&s,port)});
    }
    if headless{
        println!("Nightshift clubroom  {url}\nCtrl+C stops the server.");
        loop{thread::park()}
    }else{
        // Start fully automatically for non-technical users: server is
        // already listening above; only open the window once it answers,
        // and keep serving until that window is closed.
        server_ready(port);
        if let Some(mut child)=open_app_window(&url){
            wait_for_window_close(Some(&mut child));
        }else{
            // Last resort (no Edge/Chrome): default browser window.
            let _=Command::new("explorer.exe").arg(&url).spawn();
            wait_for_window_close(None);
        }
    }
}
