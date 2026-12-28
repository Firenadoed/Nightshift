use std::{env, fs, path::PathBuf};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    println!("cargo:rerun-if-changed=packaging/icon.png");
    if env::var("CARGO_CFG_TARGET_OS")? == "windows" {
        let icon = embedinator::Icon::from_png_bytes(fs::read("packaging/icon.png")?);
        embedinator::ResourceBuilder::from_env().add_icon(1, icon).finish();
    }
    println!("cargo:rerun-if-changed=public");
    let mut code = String::from("fn asset(path: &str) -> Option<&'static [u8]> {match path {\n");
    // Keep the browser's initial asset fan-out small on resource-limited PCs.
    for (name, sources) in [
        ("project-tools.js", ["data.js", "insights.js"]),
        ("room.css", ["room.css", "insights.css"]),
    ] {
        let target = out.join(name);
        let contents = sources.into_iter().map(|s| fs::read_to_string(PathBuf::from("public").join(s)))
            .collect::<Result<Vec<_>,_>>()?.join("\n");
        fs::write(&target, contents)?;
        code.push_str(&format!("\"/{name}\" => Some(include_bytes!({target:?})),\n"));
    }
    for file in fs::read_dir("public").unwrap(){
        let p=file.unwrap().path();
        let name=p.file_name().unwrap().to_str().unwrap();
        if matches!(name, "room.css" | "insights.css" | "data.js" | "insights.js") {continue;}
        code.push_str(&format!("\"/{name}\" => Some(include_bytes!({:?})),\n",p.canonicalize().unwrap()));
    }
    code.push_str("_=>None}}");
    fs::write(out.join("assets.rs"),code)?;
    Ok(())
}
