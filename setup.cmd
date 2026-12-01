@echo off
setlocal
cd /d "%~dp0"
call npm install --prefix tools --no-audit --no-fund || exit /b 1
set "PATH=%~dp0tools\node_modules\node-win-x64\bin;%PATH%"
set "PNPM=node "%~dp0tools\node_modules\pnpm\bin\pnpm.mjs""
%PNPM% install || exit /b 1
node scripts\init-env.mjs || exit /b 1
node scripts\local-db.mjs start || exit /b 1
cd apps\letuminh-api
%PNPM% run prisma:generate || exit /b 1
%PNPM% run db:migrate || exit /b 1
%PNPM% run db:seed || exit /b 1
echo.
echo Xong. Chay start.cmd de mo website. Mat khau nam trong apps\letuminh-api\.env
