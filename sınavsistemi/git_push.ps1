# GitHub'a yükleme scripti
# Bu scripti PowerShell'de çalıştırın

# Git encoding ayarları
$env:LANG = "en_US.UTF-8"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

# Mevcut dizine git
Set-Location $PSScriptRoot

# Tüm dosyaları ekle (force ile .gitignore'u bypass etmeden)
Write-Host "Dosyalar ekleniyor..." -ForegroundColor Green
git add -A

# Commit oluştur
Write-Host "Commit oluşturuluyor..." -ForegroundColor Green
git commit -m "Initial commit: Üniversite Online Sınav Sistemi"

# Remote ekle (eğer yoksa)
Write-Host "Remote kontrol ediliyor..." -ForegroundColor Green
$remoteExists = git remote get-url origin 2>$null
if (-not $remoteExists) {
    Write-Host "Remote ekleniyor..." -ForegroundColor Green
    git remote add origin https://github.com/AhmetBurak26/s-nav-sistemi.git
} else {
    Write-Host "Remote zaten mevcut: $remoteExists" -ForegroundColor Yellow
}

# Branch adını kontrol et ve main/master ayarla
$currentBranch = git branch --show-current
Write-Host "Mevcut branch: $currentBranch" -ForegroundColor Cyan

# Push yap
Write-Host "GitHub'a yükleniyor..." -ForegroundColor Green
git push -u origin $currentBranch

Write-Host "Tamamlandı!" -ForegroundColor Green

