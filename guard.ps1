param([Parameter(Mandatory)][int]$EditorId,[int]$Seconds=45)
$ErrorActionPreference='Stop'
$editor=Get-Process -Id $EditorId
if($editor.ProcessName -ne 'libresprite'){throw 'Unexpected editor'}
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$ae=[Windows.Automation.AutomationElement]
$scope=[Windows.Automation.TreeScope]
$proc=New-Object Windows.Automation.PropertyCondition($ae::ProcessIdProperty,$EditorId)
$until=[DateTime]::UtcNow.AddSeconds([Math]::Min($Seconds,120))
# No global keystrokes. Only the negative response to a sequence prompt for
# a Nightshift input is allowed. Never interact with save/overwrite dialogs.
while(!$editor.HasExited -and [DateTime]::UtcNow -lt $until){
  foreach($win in $ae::RootElement.FindAll($scope::Children,$proc)){
    try{
      if($win.Current.NativeWindowHandle -eq $editor.MainWindowHandle -or !$win.Current.IsEnabled){continue}
      $parts=$win.FindAll($scope::Descendants,[Windows.Automation.Condition]::TrueCondition)
      $body=$win.Current.Name+' '+(($parts | ForEach-Object {$_.Current.Name}) -join ' ')
      if($body -notmatch '(?i)(load|open|import).{0,90}(sequence|animation)' -or
         $body -notmatch '(?i)(Nightshift[\\/]Sprites[\\/]|(clubroom|recess)[-\w]*\.aseprite|actors\.png)' -or
         $body -match '(?i)overwrite|replace|discard|save changes|delete'){continue}
      foreach($part in $parts){
        if($part.Current.ControlType -eq [Windows.Automation.ControlType]::Button -and
           $part.Current.Name -in @('No','&No','Single file','Open single file') -and $part.Current.IsEnabled){
          $part.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
          Write-Output 'Handled Nightshift sequence prompt'
          break
        }
      }
    }catch [Windows.Automation.ElementNotAvailableException]{continue}
  }
  Start-Sleep -Milliseconds 220
}
