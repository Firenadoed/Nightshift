; Nightshift per-user installer (no admin rights needed).
; Built by packaging/release.ps1 or CI. Version overridable: makensis /DVERSION=x.y.z
Unicode true
!include "MUI2.nsh"

!ifndef VERSION
  !define VERSION "1.1.0"
!endif

!define APPNAME "Nightshift"
!define PUBLISHER "Nightshift contributors"

Name "${APPNAME} ${VERSION}"
OutFile "..\dist\Nightshift-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Nightshift"
InstallDirRegKey HKCU "Software\${APPNAME}" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "${APPNAME} - a local agent activity viewer"

!define MUI_ABORTWARNING
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Nightshift.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Launch Nightshift"
!define MUI_FINISHPAGE_TITLE "Nightshift installed"
!define MUI_FINISHPAGE_TEXT "Nightshift and offline SmolLM2 dialogue are installed. Open Connections to try sample dialogue or connect your tools."

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; One manifest for install and uninstall. Do not bundle unrelated local files.
!macro VoiceFile filename
  File "..\voice\${filename}"
!macroend
!macro RemoveVoiceFile filename
  Delete "$INSTDIR\voice\${filename}"
!macroend
!macro VoiceFiles operation
  !insertmacro ${operation} "smol.gguf"
  !insertmacro ${operation} "llama-cli.exe"
  !insertmacro ${operation} "llama.dll"
  !insertmacro ${operation} "ggml.dll"
  !insertmacro ${operation} "ggml-base.dll"
  !insertmacro ${operation} "libcurl-x64.dll"
  !insertmacro ${operation} "libomp140.x86_64.dll"
  !insertmacro ${operation} "ggml-cpu-x64.dll"
  !insertmacro ${operation} "ggml-cpu-sse42.dll"
  !insertmacro ${operation} "ggml-cpu-sandybridge.dll"
  !insertmacro ${operation} "ggml-cpu-haswell.dll"
  !insertmacro ${operation} "ggml-cpu-skylakex.dll"
  !insertmacro ${operation} "ggml-cpu-icelake.dll"
  !insertmacro ${operation} "ggml-cpu-alderlake.dll"
  !insertmacro ${operation} "ggml-cpu-sapphirerapids.dll"
  !insertmacro ${operation} "LICENSE-SmolLM2"
  !insertmacro ${operation} "LICENSE-llama.cpp"
  !insertmacro ${operation} "LICENSE-curl"
  !insertmacro ${operation} "LICENSE-httplib"
  !insertmacro ${operation} "LICENSE-jsonhpp"
  !insertmacro ${operation} "LICENSE-linenoise"
!macroend

Section "Install"
  SetOutPath "$INSTDIR"
  ; Stop a running copy so files can be replaced.
  nsExec::ExecToLog 'taskkill /IM Nightshift.exe /F'

  File /oname=Nightshift.exe "..\target\release\nightshift.exe"
  File "icon.ico"
  File "..\README.md"
  File "..\LICENSE"

  SetOutPath "$INSTDIR\connector"
  File "..\connector\index.ts"

  SetOutPath "$INSTDIR\voice"
  !insertmacro VoiceFiles VoiceFile

  SetOutPath "$INSTDIR"
  CreateDirectory "$SMPROGRAMS"
  CreateShortcut "$SMPROGRAMS\${APPNAME}.lnk" "$INSTDIR\Nightshift.exe" "" "$INSTDIR\icon.ico"
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\Nightshift.exe" "" "$INSTDIR\icon.ico"

  WriteRegStr HKCU "Software\${APPNAME}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\${APPNAME}" "Version" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteUninstaller "$INSTDIR\Uninstall.exe"
SectionEnd

Section "Uninstall"
  nsExec::ExecToLog 'taskkill /IM Nightshift.exe /F'
  Delete "$SMPROGRAMS\${APPNAME}.lnk"
  Delete "$DESKTOP\${APPNAME}.lnk"
  Delete "$INSTDIR\Nightshift.exe"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\README.md"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$INSTDIR\connector\index.ts"
  RMDir "$INSTDIR\connector"
  !insertmacro VoiceFiles RemoveVoiceFile
  RMDir "$INSTDIR\voice"
  RMDir "$INSTDIR"
  ; The window profile (local settings) under $INSTDIR\profile is kept on purpose.
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}"
  DeleteRegKey HKCU "Software\${APPNAME}"
SectionEnd
