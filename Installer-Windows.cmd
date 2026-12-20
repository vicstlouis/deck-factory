@echo off
chcp 65001 >nul
setlocal
title Deck Factory
if not exist "%~dp0installer.mjs" goto extraire
set "NODE="
for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE set "NODE=%%i"
if not defined NODE if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if defined NODE goto installer
echo Il manque Node, le programme qui dessine les pages.
echo Windows va l'installer avec winget, son outil officiel.
echo.
winget install --id OpenJS.NodeJS.LTS -e
if not exist "%ProgramFiles%\nodejs\node.exe" goto echec
set "NODE=%ProgramFiles%\nodejs\node.exe"
:installer
"%NODE%" "%~dp0installer.mjs" %*
goto fin
:extraire
echo Extrais d'abord le fichier .zip au complet, puis relance Installer-Windows.
goto fin
:echec
echo Node n'a pas pu s'installer. Installe la version LTS depuis https://nodejs.org puis relance.
:fin
echo.
if not defined SANS_PAUSE pause
