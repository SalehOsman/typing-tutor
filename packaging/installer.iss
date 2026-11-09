; Script generated for Inno Setup 6+
; Typing Tutor - Windows 11 Fluent Installer

#define MyAppName "Typing Tutor"
#define MyAppEnglishName "Typing Tutor"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Typing Tutor Contributors"
#define MyAppExeName "typing-tutor.exe"

[Setup]
AppId={{1C553011-EED2-4F8F-81D1-072EE96F83A8}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\TypingTutor
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
SourceDir=..
OutputDir=dist
OutputBaseFilename=TypingTutor-Setup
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
Source: "target\release\typing-tutor.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "assets\ui\app.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\app.ico"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\app.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
