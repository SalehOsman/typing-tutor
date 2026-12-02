; Script generated for Inno Setup 6+
; Typing Tutor - Windows Fluent Installer

#define MyAppName "Typing Tutor"
#define MyAppEnglishName "Typing Tutor"
#define MyAppVersion "1.0.2"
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
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin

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
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Check: ShouldLaunchAfterInstall; Flags: nowait postinstall skipifsilent

[Code]
var
  VCRedistDownloadPage: TDownloadWizardPage;
  WebView2DownloadPage: TDownloadWizardPage;
  VCRedistDownloaded: Boolean;
  WebView2Downloaded: Boolean;
  VCRedistInstallFailed: Boolean;
  NeedsReboot: Boolean;

function HasVCRedistVersion(const RootKey: Integer; const SubKey: String): Boolean;
var
  Installed, Major, Minor: Cardinal;
begin
  Result := False;
  if RegQueryDWordValue(RootKey, SubKey, 'Installed', Installed) and (Installed = 1) then
  begin
    if RegQueryDWordValue(RootKey, SubKey, 'Major', Major) and
       RegQueryDWordValue(RootKey, SubKey, 'Minor', Minor) then
    begin
      if (Major > 14) or ((Major = 14) and (Minor >= 28)) then
        Result := True;
    end;
  end;
end;

function IsVCRedistInstalled: Boolean;
begin
  Result :=
    FileExists(ExpandConstant('{sys}\vcruntime140.dll')) and
    FileExists(ExpandConstant('{sys}\vcruntime140_1.dll')) and
    (
      HasVCRedistVersion(HKLM, 'SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64') or
      HasVCRedistVersion(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\VisualStudio\14.0\VC\Runtimes\x64')
    );
end;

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

function ShouldInstallVCRedist: Boolean;
begin
  Result := VCRedistDownloaded and FileExists(ExpandConstant('{tmp}\vc_redist.x64.exe'));
end;

function ShouldInstallWebView2: Boolean;
begin
  Result := WebView2Downloaded and FileExists(ExpandConstant('{tmp}\MicrosoftEdgeWebview2Setup.exe'));
end;

function ShouldLaunchAfterInstall: Boolean;
begin
  Result := (not NeedsReboot) and (not VCRedistInstallFailed);
end;

function NeedRestart(): Boolean;
begin
  Result := NeedsReboot;
end;

procedure InitializeWizard;
begin
  VCRedistDownloaded := False;
  WebView2Downloaded := False;
  VCRedistInstallFailed := False;
  NeedsReboot := False;

  VCRedistDownloadPage := CreateDownloadPage(
    'Microsoft Visual C++ Redistributable (x64)',
    'Downloading Microsoft Visual C++ 2015-2022 Redistributable (x64)...',
    nil
  );
  VCRedistDownloadPage.ShowBaseNameInsteadOfUrl := True;

  WebView2DownloadPage := CreateDownloadPage(
    'Microsoft Edge WebView2 Runtime',
    'Downloading Microsoft Edge WebView2 Evergreen Bootstrapper...',
    nil
  );
  WebView2DownloadPage.ShowBaseNameInsteadOfUrl := True;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID <> wpReady then
    Exit;

  if (not IsVCRedistInstalled) and (not ShouldInstallVCRedist) then
  begin
    VCRedistDownloaded := False;
    VCRedistDownloadPage.Clear;
    VCRedistDownloadPage.Add('https://aka.ms/vs/17/release/vc_redist.x64.exe', 'vc_redist.x64.exe', '');
    VCRedistDownloadPage.Show;
    try
      try
        VCRedistDownloadPage.Download;
        VCRedistDownloaded := True;
      except
        VCRedistDownloaded := False;
        Result := False;
        if (not WizardSilent) and (not VCRedistDownloadPage.AbortedByUser) then
          SuppressibleMsgBox(
            'Could not download Microsoft Visual C++ 2015-2022 Redistributable (x64), which is required to run Typing Tutor. Please check your internet connection or install vc_redist.x64.exe manually from https://aka.ms/vs/17/release/vc_redist.x64.exe and retry.',
            mbError, MB_OK, IDOK
          );
      end;
    finally
      VCRedistDownloadPage.Hide;
    end;
    if not Result then
      Exit;
  end;

  if (not IsWebView2Installed) and (not ShouldInstallWebView2) then
  begin
    WebView2Downloaded := False;
    WebView2DownloadPage.Clear;
    WebView2DownloadPage.Add('https://go.microsoft.com/fwlink/p/?LinkId=2124703', 'MicrosoftEdgeWebview2Setup.exe', '');
    WebView2DownloadPage.Show;
    try
      try
        WebView2DownloadPage.Download;
        WebView2Downloaded := True;
      except
        WebView2Downloaded := False;
        if WebView2DownloadPage.AbortedByUser then
          Result := False
        else if not WizardSilent then
          SuppressibleMsgBox(
            'Could not download Microsoft Edge WebView2 Runtime. Setup will continue and Typing Tutor will automatically fall back to your web browser if WebView2 is unavailable.',
            mbInformation, MB_OK, IDOK
          );
      end;
    finally
      WebView2DownloadPage.Hide;
    end;
  end;
end;

procedure UninstallLegacyPerUserInstall;
var
  SubKey, UninstallCmd, ExePath, Params: String;
  QuotePos, SpacePos, ResultCode: Integer;
begin
  SubKey := 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{1C553011-EED2-4F8F-81D1-072EE96F83A8}_is1';
  UninstallCmd := '';
  if not RegQueryStringValue(HKCU, SubKey, 'QuietUninstallString', UninstallCmd) then
    if not RegQueryStringValue(HKCU, SubKey, 'UninstallString', UninstallCmd) then
      Exit;

  UninstallCmd := Trim(UninstallCmd);
  if UninstallCmd = '' then
    Exit;

  ExePath := '';
  Params := '';
  if UninstallCmd[1] = '"' then
  begin
    Delete(UninstallCmd, 1, 1);
    QuotePos := Pos('"', UninstallCmd);
    if QuotePos > 0 then
    begin
      ExePath := Copy(UninstallCmd, 1, QuotePos - 1);
      Params := Trim(Copy(UninstallCmd, QuotePos + 1, MaxInt));
    end;
  end else
  begin
    SpacePos := Pos(' ', UninstallCmd);
    if SpacePos > 0 then
    begin
      ExePath := Copy(UninstallCmd, 1, SpacePos - 1);
      Params := Trim(Copy(UninstallCmd, SpacePos + 1, MaxInt));
    end else
      ExePath := UninstallCmd;
  end;

  if Params = '' then
    Params := '/VERYSILENT /NORESTART /SUPPRESSMSGBOXES'
  else if Pos('/VERYSILENT', Uppercase(Params)) = 0 then
    Params := '/VERYSILENT /NORESTART /SUPPRESSMSGBOXES';

  if (ExePath <> '') and FileExists(ExePath) then
    Exec(ExePath, Params, '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  ResultCode: Integer;
begin
  if CurStep = ssInstall then
  begin
    UninstallLegacyPerUserInstall;

    if ShouldInstallVCRedist then
    begin
      if not Exec(ExpandConstant('{tmp}\vc_redist.x64.exe'), '/install /quiet /norestart', '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
      begin
        VCRedistInstallFailed := True;
        if not WizardSilent then
          SuppressibleMsgBox(
            'Failed to launch Microsoft Visual C++ 2015-2022 Redistributable (x64). Please install vc_redist.x64.exe manually from https://aka.ms/vs/17/release/vc_redist.x64.exe before launching Typing Tutor.',
            mbError, MB_OK, IDOK
          );
      end else if ResultCode = 3010 then
      begin
        NeedsReboot := True;
      end else if (ResultCode <> 0) and (ResultCode <> 1638) then
      begin
        VCRedistInstallFailed := True;
        if not WizardSilent then
          SuppressibleMsgBox(
            Format('Microsoft Visual C++ 2015-2022 Redistributable (x64) installation returned exit code %d. Please install vc_redist.x64.exe manually from https://aka.ms/vs/17/release/vc_redist.x64.exe before launching Typing Tutor.', [ResultCode]),
            mbError, MB_OK, IDOK
          );
      end;
    end;
  end;
end;
