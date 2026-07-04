@echo off
rem start-postgres.bat
rem Starts the local portable PostgreSQL database server.

set "PG_BIN=%~dp0.tools\pgsql\bin"
set "PG_DATA=%~dp0.tools\pgdata"
set "PG_LOG=%~dp0.tools\pg.log"

rem Check for stale postmaster.pid
if exist "%PG_DATA%\postmaster.pid" (
    echo Removing stale PostgreSQL lock file...
    del /f /q "%PG_DATA%\postmaster.pid"
)

echo Starting PostgreSQL server...
"%PG_BIN%\pg_ctl" start -D "%PG_DATA%" -l "%PG_LOG%"
echo Checking status...
"%PG_BIN%\pg_ctl" status -D "%PG_DATA%"
