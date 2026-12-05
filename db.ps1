# db.ps1 — Convenience script for managing the local PostgreSQL Docker container
# Usage: .\db.ps1 [start|stop|restart|status|logs|shell|reset|migrate|seed]

param([string]$Action = "help")

$ProjectRoot = $PSScriptRoot
Set-Location $ProjectRoot

function Show-Help {
    Write-Host ""
    Write-Host "╔══════════════════════════════════════════════════╗" -ForegroundColor Cyan
    Write-Host "║   JustLpuThings – Local DB Manager (PostgreSQL)  ║" -ForegroundColor Cyan
    Write-Host "╚══════════════════════════════════════════════════╝" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Usage: .\db.ps1 <action>" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Actions:" -ForegroundColor Green
    Write-Host "  start     Start the PostgreSQL container"
    Write-Host "  stop      Stop the PostgreSQL container"
    Write-Host "  restart   Restart the PostgreSQL container"
    Write-Host "  status    Show container status and health"
    Write-Host "  logs      Tail PostgreSQL logs"
    Write-Host "  shell     Open a psql shell inside the container"
    Write-Host "  migrate   Run all pending SQL migrations"
    Write-Host "  seed      Seed admin user (requires backend deps)"
    Write-Host "  reset     ⚠️  Stop & DELETE all data, then restart fresh"
    Write-Host ""
}

switch ($Action.ToLower()) {
    "start" {
        Write-Host "🚀 Starting PostgreSQL container..." -ForegroundColor Green
        docker-compose up -d postgres
        Write-Host ""
        Write-Host "⏳ Waiting for PostgreSQL to be ready..." -ForegroundColor Yellow
        Start-Sleep -Seconds 5
        docker-compose ps postgres
    }
    "stop" {
        Write-Host "🛑 Stopping PostgreSQL container..." -ForegroundColor Yellow
        docker-compose stop postgres
    }
    "restart" {
        Write-Host "🔄 Restarting PostgreSQL container..." -ForegroundColor Cyan
        docker-compose restart postgres
    }
    "status" {
        Write-Host "📊 Container Status:" -ForegroundColor Cyan
        docker-compose ps postgres
        Write-Host ""
        Write-Host "🔍 Health Check:" -ForegroundColor Cyan
        docker inspect --format='Health: {{.State.Health.Status}}' justlputhings_postgres 2>$null
    }
    "logs" {
        Write-Host "📋 PostgreSQL Logs (Ctrl+C to exit):" -ForegroundColor Cyan
        docker-compose logs -f postgres
    }
    "shell" {
        Write-Host "🐘 Opening psql shell (type \q to exit)..." -ForegroundColor Cyan
        docker exec -it justlputhings_postgres psql -U lpuadmin -d justlputhings
    }
    "migrate" {
        Write-Host "⚙️  Running migrations..." -ForegroundColor Green
        node "$ProjectRoot\run-migrations.js"
    }
    "seed" {
        Write-Host "🌱 Seeding admin user..." -ForegroundColor Green
        Set-Location "$ProjectRoot\backend"
        npx ts-node seed-admin.ts
        Set-Location $ProjectRoot
    }
    "reset" {
        Write-Host "⚠️  WARNING: This will DELETE all PostgreSQL data!" -ForegroundColor Red
        $confirm = Read-Host "Type 'yes' to confirm"
        if ($confirm -eq "yes") {
            Write-Host "🗑️  Stopping and removing volume..." -ForegroundColor Red
            docker-compose down -v
            Write-Host "🚀 Starting fresh PostgreSQL container..." -ForegroundColor Green
            docker-compose up -d postgres
            Start-Sleep -Seconds 8
            Write-Host "⚙️  Running migrations on fresh DB..." -ForegroundColor Green
            node "$ProjectRoot\run-migrations.js"
        } else {
            Write-Host "❌ Reset cancelled." -ForegroundColor Yellow
        }
    }
    default { Show-Help }
}

