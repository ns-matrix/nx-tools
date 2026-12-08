# Run locally on Windows PowerShell in the cloned nx-tools repository.
# Never commit your private keystore or paste the signing password into GitHub.
param([string]$Repository="ns-matrix/nx-tools",[string]$Alias="nx-tools-release")
$ErrorActionPreference="Stop"
if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) { throw "Java JDK keytool not found. Install JDK 17 or later." }
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw "GitHub CLI (gh) not found. Install it, then run gh auth login." }
gh auth status | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Run gh auth login first." }
$privateDir = Join-Path (Split-Path -Parent $PSScriptRoot) "private"
New-Item -ItemType Directory -Path $privateDir -Force | Out-Null
$keystore = Join-Path $privateDir "nx-release.jks"
$secure = Read-Host "Enter your permanent Android release signing password (minimum 12 characters)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
if ($plain.Length -lt 12) { throw "Password must contain at least 12 characters." }
$env:NX_SIGN_PASSWORD = $plain
try {
  if (-not (Test-Path $keystore)) {
    & keytool -genkeypair -noprompt -storetype PKCS12 -keystore $keystore -alias $Alias -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=NX Tools, O=NX Matrix, C=IN" -storepass:env NX_SIGN_PASSWORD -keypass:env NX_SIGN_PASSWORD
    if ($LASTEXITCODE -ne 0) { throw "Signing key generation failed." }
  } else {
    & keytool -list -keystore $keystore -alias $Alias -storepass:env NX_SIGN_PASSWORD | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Existing keystore password or alias is incorrect. Do not replace the keystore." }
  }
  [Convert]::ToBase64String([IO.File]::ReadAllBytes($keystore)) | gh secret set NX_KEYSTORE_BASE64 --repo $Repository
  if ($LASTEXITCODE -ne 0) { throw "Could not upload keystore secret." }
  $plain | gh secret set NX_KEYSTORE_PASSWORD --repo $Repository
  if ($LASTEXITCODE -ne 0) { throw "Could not configure keystore password." }
  $plain | gh secret set NX_KEY_PASSWORD --repo $Repository
  if ($LASTEXITCODE -ne 0) { throw "Could not configure key password." }
  $Alias | gh secret set NX_KEY_ALIAS --repo $Repository
  if ($LASTEXITCODE -ne 0) { throw "Could not configure signing alias." }
  Write-Host "Signing secrets configured for $Repository."
  Write-Host "Back up $keystore and save its password securely. Never regenerate or delete this key if users need in-place updates."
} finally {
  Remove-Item Env:NX_SIGN_PASSWORD -ErrorAction SilentlyContinue
  $plain=$null
}
