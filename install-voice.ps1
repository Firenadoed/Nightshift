param([switch]$Ensure)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$modelHash='2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d'
if($Ensure -and (Test-Path voice)){
    if(!(Test-Path voice\smol.gguf) -or !(Test-Path voice\llama-cli.exe)){throw 'Incomplete voice directory. Remove voice/ and re-run.'}
    if((Get-FileHash voice\smol.gguf).Hash -ne $modelHash){throw 'Unexpected SmolLM2 model checksum'}
    return
}
if(Test-Path voice){throw 'voice already exists. Move it aside to reinstall.'}
New-Item -ItemType Directory -Force .tools | Out-Null
function FetchVerified($url,$file,$sha){
    if(!(Test-Path $file)){
        curl.exe -fLsS --retry 2 -o "$file.part" $url
        if($LASTEXITCODE){throw "Download failed: $file"}
        Move-Item "$file.part" $file
    }
    if((Get-FileHash $file).Hash -ne $sha){throw "Unexpected checksum: $file"}
}
FetchVerified 'https://github.com/ggml-org/llama.cpp/releases/download/b6500/llama-b6500-bin-win-cpu-x64.zip' '.tools/llama-b6500.zip' '73e00267e852e666a6fce2c3fb7a2603dd1934a37259f3f45c2c1b6983fa605a'
FetchVerified 'https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf' '.tools/smol.gguf' $modelHash
$stage=New-Item -ItemType Directory ".tools/voice-$([guid]::NewGuid())"
tar.exe -xf .tools/llama-b6500.zip -C $stage.FullName llama-cli.exe llama.dll ggml.dll ggml-base.dll 'ggml-cpu-*.dll' libcurl-x64.dll libomp140.x86_64.dll 'LICENSE*'
if($LASTEXITCODE){throw 'Runtime extraction failed'}
curl.exe -fLsS --retry 2 https://raw.githubusercontent.com/ggml-org/llama.cpp/b6500/LICENSE -o "$stage/LICENSE-llama.cpp"
if($LASTEXITCODE){throw 'Missing llama.cpp license'}
curl.exe -fLsS --retry 2 https://www.apache.org/licenses/LICENSE-2.0.txt -o "$stage/LICENSE-SmolLM2"
if($LASTEXITCODE){throw 'Missing model license'}
Move-Item .tools/smol.gguf $stage.FullName
Move-Item $stage.FullName voice
Remove-Item .tools/llama-b6500.zip
Write-Output "Local dialogue installed: $((Get-ChildItem voice | Measure-Object Length -Sum).Sum) bytes"
