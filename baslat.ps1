# ALTIVIA'yı tek komutla başlatır:
#   1) açık kalmış eski sunucu ve Expo'yu kapatır (8000 = API, 8081-8083 = Expo)
#   2) en güncel kodu indirir (git pull)
#   3) bilgisayarın ağ adresini bulup mobile/.env içindeki EXPO_PUBLIC_API_URL satırını günceller
#   4) API sunucusunu AYRI bir pencerede açar
#   5) Expo'yu bu pencerede, önbelleği temizleyerek açar (QR kod burada çıkar)
# Kullanım (herhangi bir terminalde):  & "C:\Users\ilyym\Documents\altivia\altivia\baslat.ps1"

$kok = $PSScriptRoot

Write-Host "1/5 Eski sunucu ve Expo kapatılıyor..." -ForegroundColor Cyan
foreach ($port in 8000, 8081, 8082, 8083) {
    Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
        ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}
Start-Sleep -Seconds 1

Write-Host "2/5 Güncel kod indiriliyor..." -ForegroundColor Cyan
git -C $kok fetch -q
# Bu dosya ilk kez elle konduysa (git takip etmiyorsa) ve GitHub'da da varsa,
# git pull "dosya üzerine yazılır" diye durmasın diye yerel kopyayı kaldırıp GitHub'dakini alırız.
git -C $kok ls-files --error-unmatch baslat.ps1 *> $null
$takipte = ($LASTEXITCODE -eq 0)
git -C $kok cat-file -e '@{u}:baslat.ps1' *> $null
$uzaktaVar = ($LASTEXITCODE -eq 0)
if (-not $takipte -and $uzaktaVar) {
    Remove-Item (Join-Path $kok 'baslat.ps1') -Force
}
git -C $kok pull
if (-not (Test-Path (Join-Path $kok 'baslat.ps1'))) {
    # git pull başarısız olduysa dosyayı GitHub kopyasından geri getir (kaybolmasın).
    git -C $kok checkout '@{u}' -- baslat.ps1
}

Write-Host "3/5 Ağ adresi bulunuyor..." -ForegroundColor Cyan
$ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } |
       Select-Object -First 1).IPv4Address.IPAddress
if (-not $ip) {
    Write-Host "Ağ adresi bulunamadı. Wi-Fi'ye ya da telefonun erişim noktasına bağlı mısın?" -ForegroundColor Red
    return
}
$envDosyasi = Join-Path $kok "mobile\.env"
$satirlar = @()
if (Test-Path $envDosyasi) {
    $satirlar = @(Get-Content $envDosyasi | Where-Object { $_ -notmatch '^\s*EXPO_PUBLIC_API_URL=' })
}
$satirlar += "EXPO_PUBLIC_API_URL=http://${ip}:8000"
[IO.File]::WriteAllLines($envDosyasi, [string[]]$satirlar)
Write-Host "   Sunucu adresi: http://${ip}:8000" -ForegroundColor Green

Write-Host "4/5 Sunucu ayrı pencerede açılıyor..." -ForegroundColor Cyan
$apiKlasoru = Join-Path $kok "api"
Start-Process powershell -ArgumentList @(
    '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command',
    "Set-Location '$apiKlasoru'; .\.venv\Scripts\Activate.ps1; fastapi dev app/main.py --host 0.0.0.0"
)

Write-Host "5/5 Uygulama açılıyor. QR kodu telefonla okut (önce Expo Go'yu tamamen kapat)." -ForegroundColor Cyan
Set-Location (Join-Path $kok "mobile")
npx expo start -c
