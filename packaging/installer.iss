; Script generated for Inno Setup 6+
; Typing Tutor - Windows Fluent Installer

#define MyAppName "Typing Tutor"
#define MyAppEnglishName "Typing Tutor"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Saleh Osman"
#define MyAppURL "https://github.com/SalehOsman/typing-tutor"
#define MyAppExeName "typing-tutor.exe"

[Setup]
AppId={{1C553011-EED2-4F8F-81D1-072EE96F83A8}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}/issues
AppUpdatesURL={#MyAppURL}/releases
LicenseFile=LICENSE
DefaultDirName={autopf}\TypingTutor
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
SourceDir=..
OutputDir=dist
OutputBaseFilename=TypingTutor-Setup
SetupIconFile=assets\ui\app.ico
UninstallDisplayIcon={app}\app.ico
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
Source: "LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "THIRD_PARTY_LICENSES.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "README.en.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\app.ico"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\app.ico"; Tasks: desktopicon

[Run]
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; Check: ShouldInstallWebView2; StatusMsg: "Installing Microsoft Edge WebView2 Runtime..."; Flags: waituntilterminated
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[Code]
var
  DownloadPage: TDownloadWizardPage;
  WebView2Downloaded: Boolean;

function HasWebView2Version(const RootKey: Integer; const SubKey: String): Boolean;
var
  Version: String;
begin
  Result := False;
  if RegQueryStringValue(RootKey, SubKey, 'pv', Version) then
  begin
    if (Version <> '') and (Version <> '0.0.0.0') then
      Result := True;
  end;
end;

function IsWebView2Installed: Boolean;
begin
  Result :=
    HasWebView2Version(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}') or
    HasWebView2Version(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}') or
    HasWebView2Version(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}');
end;

function ShouldInstallWebView2: Boolean;
begin
  Result := WebView2Downloaded and FileExists(ExpandConstant('{tmp}\MicrosoftEdgeWebview2Setup.exe'));
end;

procedure InitializeWizard;
begin
  WebView2Downloaded := False;
  DownloadPage := CreateDownloadPage(
    'Microsoft Edge WebView2 Runtime',
    'Downloading Microsoft Edge WebView2 Evergreen Bootstrapper...',
    nil
  );
  DownloadPage.ShowBaseNameInsteadOfUrl := True;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if (CurPageID = wpReady) and (not IsWebView2Installed) then
  begin
    WebView2Downloaded := False;
    DownloadPage.Clear;
    DownloadPage.Add('https://go.microsoft.com/fwlink/p/?LinkId=2124703', 'MicrosoftEdgeWebview2Setup.exe', '');
    DownloadPage.Show;
    try
      try
        DownloadPage.Download;
        WebView2Downloaded := True;
      except
        WebView2Downloaded := False;
        if (not WizardSilent) and (not DownloadPage.AbortedByUser) then
          SuppressibleMsgBox(
            'Could not download Microsoft Edge WebView2 Runtime. Setup will continue and Typing Tutor will automatically fall back to your web browser if WebView2 is unavailable.',
            mbInformation, MB_OK, IDOK
          );
      end;
    finally
      DownloadPage.Hide;
    end;
  end;
end;
