@echo off
REM VampScript Docker Server Startup Script for Windows

setlocal enabledelayedexpansion

echo 🐳 VampScript Docker Server Setup
echo ==================================

REM Check if Docker is installed and running
echo [INFO] Checking Docker installation...
docker --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not installed. Please install Docker Desktop first.
    pause
    exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker daemon is not running. Please start Docker Desktop.
    pause
    exit /b 1
)

echo [SUCCESS] Docker is installed and running

REM Check if we're in the right directory
if not exist "package.json" (
    echo [ERROR] package.json not found. Make sure you're in the server directory.
    pause
    exit /b 1
)

REM Handle command line arguments
set COMMAND=%1
if "%COMMAND%"=="" set COMMAND=start

if "%COMMAND%"=="start" goto :start
if "%COMMAND%"=="simple" goto :simple
if "%COMMAND%"=="dev" goto :dev
if "%COMMAND%"=="stop" goto :stop
if "%COMMAND%"=="restart" goto :restart
if "%COMMAND%"=="status" goto :status
if "%COMMAND%"=="logs" goto :logs
if "%COMMAND%"=="build" goto :build
if "%COMMAND%"=="clean" goto :clean
if "%COMMAND%"=="help" goto :help
if "%COMMAND%"=="-h" goto :help
if "%COMMAND%"=="--help" goto :help

echo [ERROR] Unknown command: %COMMAND%
echo Use '%~nx0 help' for available commands
pause
exit /b 1

:start
echo [INFO] Installing Node.js dependencies...
call npm install
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies
    pause
    exit /b 1
)

echo [INFO] Building Docker images...
echo [INFO] Building orchestrator image...
docker build -t vampscript-server:latest .
if errorlevel 1 (
    echo [ERROR] Failed to build orchestrator image
    pause
    exit /b 1
)

echo [INFO] Building game room image...
docker build -f Dockerfile.gameroom -t vampscript-gameroom:latest .
if errorlevel 1 (
    echo [ERROR] Failed to build game room image
    pause
    exit /b 1
)

echo [INFO] Starting VampScript services...
docker network create vampscript-network --subnet=172.25.0.0/16 2>nul
docker-compose up -d
if errorlevel 1 (
    echo [WARNING] Service startup failed. Attempting network cleanup...
    docker-compose down 2>nul
    docker network rm vampscript-network 2>nul
    docker network rm server_vampscript-network 2>nul
    docker network prune -f
    echo [INFO] Retrying with simplified network configuration...
    docker-compose -f docker-compose.simple.yml up -d
    if errorlevel 1 (
        echo [ERROR] Failed to start services even with simple configuration
        echo [INFO] Please check Docker logs: docker-compose logs
        pause
        exit /b 1
    ) else (
        echo [INFO] Started with simplified network configuration
    )
)

echo [INFO] Waiting for services to start...
timeout /t 5 /nobreak >nul

echo [INFO] Service Status:
docker-compose ps

echo [SUCCESS] VampScript Docker Server is now running!
echo.
echo 📋 Quick Commands:
echo   View logs:    %~nx0 logs
echo   Check status: %~nx0 status
echo   Stop server:  %~nx0 stop
echo   Restart:      %~nx0 restart
echo   Clean up:     %~nx0 clean
echo.
echo 🌐 Server URL: ws://localhost:8080
pause
goto :eof

:simple
echo [INFO] Installing Node.js dependencies...
call npm install
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies
    pause
    exit /b 1
)

echo [INFO] Building Docker images...
echo [INFO] Building orchestrator image...
docker build -t vampscript-server:latest .
if errorlevel 1 (
    echo [ERROR] Failed to build orchestrator image
    pause
    exit /b 1
)

echo [INFO] Building game room image...
docker build -f Dockerfile.gameroom -t vampscript-gameroom:latest .
if errorlevel 1 (
    echo [ERROR] Failed to build game room image
    pause
    exit /b 1
)

echo [INFO] Starting VampScript services (simple configuration)...
docker-compose -f docker-compose.simple.yml up -d
if errorlevel 1 (
    echo [ERROR] Failed to start services
    pause
    exit /b 1
)

echo [INFO] Waiting for services to start...
timeout /t 5 /nobreak >nul

echo [INFO] Service Status:
docker-compose -f docker-compose.simple.yml ps

echo [SUCCESS] VampScript Docker Server is now running (simple mode)!
echo.
echo 📋 Quick Commands:
echo   View logs:    docker-compose -f docker-compose.simple.yml logs
echo   Check status: docker-compose -f docker-compose.simple.yml ps
echo   Stop server:  docker-compose -f docker-compose.simple.yml down
echo.
echo 🌐 Server URL: ws://localhost:8080
pause
goto :eof

:dev
echo [INFO] Installing Node.js dependencies...
call npm install
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies
    pause
    exit /b 1
)

echo [INFO] Building Docker images for development...
echo [INFO] Building orchestrator image...
docker build -t vampscript-server:latest .
if errorlevel 1 (
    echo [ERROR] Failed to build orchestrator image
    pause
    exit /b 1
)

echo [INFO] Building game room image...
docker build -f Dockerfile.gameroom -t vampscript-gameroom:latest .
if errorlevel 1 (
    echo [ERROR] Failed to build game room image
    pause
    exit /b 1
)

echo [INFO] Starting VampScript services (development mode with live updates)...
docker network create vampscript-network --subnet=172.25.0.0/16 2>nul
docker-compose -f docker-compose.dev.yml up -d
if errorlevel 1 (
    echo [WARNING] Service startup failed. Attempting network cleanup...
    docker-compose -f docker-compose.dev.yml down 2>nul
    docker network rm vampscript-network 2>nul
    docker network rm server_vampscript-network 2>nul
    docker network prune -f
    echo [INFO] Retrying development setup...
    docker-compose -f docker-compose.dev.yml up -d
    if errorlevel 1 (
        echo [ERROR] Failed to start development services
        echo [INFO] Please check Docker logs: docker-compose -f docker-compose.dev.yml logs
        pause
        exit /b 1
    )
)

echo [INFO] Waiting for services to start...
timeout /t 5 /nobreak >nul

echo [INFO] Service Status:
docker-compose -f docker-compose.dev.yml ps

echo [SUCCESS] VampScript Docker Server is now running (development mode)!
echo.
echo 🔥 DEVELOPMENT MODE FEATURES:
echo   - Live file updates (no rebuild needed)
echo   - Redis enabled for full functionality
echo   - Source files mounted as volumes
echo.
echo 📋 Quick Commands:
echo   View logs:    docker-compose -f docker-compose.dev.yml logs -f
echo   Check status: docker-compose -f docker-compose.dev.yml ps
echo   Stop server:  docker-compose -f docker-compose.dev.yml down
echo   Test Redis:   npm run test:redis
echo.
echo 🌐 Server URL: ws://localhost:8080
pause
goto :eof

:stop
echo [INFO] Stopping VampScript services...
docker-compose down
echo [SUCCESS] Services stopped
pause
goto :eof

:restart
echo [INFO] Restarting VampScript services...
docker-compose restart
echo [INFO] Service Status:
docker-compose ps
echo [SUCCESS] Services restarted
pause
goto :eof

:status
echo [INFO] Service Status:
docker-compose ps
echo.
echo [INFO] Checking service health...
timeout /t 2 /nobreak >nul
echo [INFO] For detailed logs, use '%~nx0 logs'
pause
goto :eof

:logs
echo [INFO] Recent logs (use Ctrl+C to exit):
docker-compose logs -f --tail=50
goto :eof

:build
echo [INFO] Building Docker images...
echo [INFO] Building orchestrator image...
docker build -t vampscript-server:latest .
echo [INFO] Building game room image...
docker build -f Dockerfile.gameroom -t vampscript-gameroom:latest .
echo [SUCCESS] Docker images built successfully
pause
goto :eof

:clean
echo [INFO] Cleaning up Docker resources...
docker-compose down -v
docker system prune -f
echo [SUCCESS] Cleanup completed
pause
goto :eof

:help
echo VampScript Docker Server Management Script
echo.
echo Usage: %~nx0 [command]
echo.
echo Commands:
echo   start         - Start the VampScript server with Redis (production)
echo   simple        - Start with simplified network but with Redis
echo   dev           - Start development mode with live file updates and Redis
echo   no-redis      - Start without Docker or Redis (fastest for development)
echo   docker-no-redis - Start with Docker but without Redis
echo   stop          - Stop all services
echo   restart       - Restart all services
echo   status        - Show service status
echo   logs          - Show service logs
echo   build         - Build Docker images only
echo   clean         - Stop services and clean up resources
echo   help          - Show this help message
echo.
pause
goto :eof
