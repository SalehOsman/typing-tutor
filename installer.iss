; Script generated for Inno Setup 6+
; مدرب الطباعة (Arabic Typing Tutor) - Windows 11 Fluent Installer

#define MyAppName "مدرب الطباعة"
#define MyAppEnglishName "Arabic Typing Tutor"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Arabic Typing Team"
#define MyAppExeName "arabictyping.exe"

[Setup]
AppId={{9F82A4D1-5C68-469E-8A51-512E27AC3578}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} ({#MyAppEnglishName}) {#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\ArabicTyping
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
OutputDir=dist
OutputBaseFilename=ArabicTyping_Setup
SetupIconFile=assets\ui\app.ico
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest

[Languages]
Name: "arabic"; MessagesFile: "compiler:Languages\Arabic.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "arabictyping.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "assets\ui\app.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\app.ico"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\app.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
