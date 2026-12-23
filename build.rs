use std::{fs,path::PathBuf,env};
fn main(){
    println!("cargo:rerun-if-changed=public");
    let mut code = String::from("fn asset(path: &str) -> Option<&'static [u8]> {match path {\n");
    for file in fs::read_dir("public").unwrap(){
        let p=file.unwrap().path();
        let name=p.file_name().unwrap().to_str().unwrap();
        code.push_str(&format!("\"/{name}\" => Some(include_bytes!({:?})),\n",p.canonicalize().unwrap()));
    }
    code.push_str("_=>None}}");
    fs::write(PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("assets.rs"),code).unwrap();
}
