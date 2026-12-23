param([int]$EditorId=0,[switch]$Recess)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
python club.py
if ($LASTEXITCODE) {throw 'Could not build animation'}
if ($Recess) {
    python sprites.py --recess
    $latest='latest-recess.txt'; $n=6; $w=336; $h=72; $extra='--recess'
} else {
    python sprites.py
    $latest='latest.txt'; $n=12; $w=288; $h=112; $extra=''
}
if ($LASTEXITCODE) {throw 'Native project verification failed'}
$path=[IO.File]::ReadAllText((Join-Path $PSScriptRoot "Sprites\$latest"))
$copy=$path.Replace('.aseprite','-MCP.aseprite')
if (Test-Path $copy) {throw 'Output file already exists; refusing to overwrite'}
$source=ConvertTo-Json -InputObject $path -Compress
$target=ConvertTo-Json -InputObject $copy -Compress
$script=@"
(function(){
  var source=$source;
  app.open(source);
  var s=app.activeSprite;
  if(!s||s.filename.replace(/\\/g,'/')!==source||s.layerCount!==$n||s.width!==$w||s.height!==$h)throw Error('Wrong source');
  for(var i=0;i<$n;i++){
    for(var j=0;j<8;j++)if(!s.layer(i).cel(j))throw Error('Missing cel');
    if(s.layer(i).cel(8))throw Error('Extra frame');
  }
  s.saveAs($target,true);
  console.log('Nightshift: $n layers, eight frames saved');
})();
"@
$script | Set-Content Sprites/import.js -Encoding ascii
$editors=@(Get-Process -Name libresprite -ErrorAction SilentlyContinue)
if(!$EditorId -and $editors.Count -eq 1){$EditorId=$editors[0].Id}
if($EditorId){
    Start-Process powershell.exe -WindowStyle Hidden -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\guard.ps1`" -EditorId $EditorId -Seconds 90"
}
Write-Output $script
Write-Output "Verify: python sprites.py $extra `"$copy`""
