@echo off
chcp 65001 >nul
title Otimizar PC para o LoL
echo ============================================
echo   Otimizando o PC para o League of Legends
echo   (Chrome, Riot Client e LoL ficam abertos)
echo ============================================
echo.
echo Salve qualquer trabalho aberto antes de continuar!
pause

rem --- Fecha apps comuns que gastam memoria/CPU (nao mexe em processos do Windows) ---
for %%P in (
  Discord.exe Spotify.exe steam.exe steamwebhelper.exe EpicGamesLauncher.exe
  EpicWebHelper.exe UbisoftConnect.exe upc.exe Battle.net.exe EADesktop.exe
  Origin.exe GalaxyClient.exe Teams.exe ms-teams.exe OneDrive.exe Dropbox.exe
  Skype.exe Zoom.exe Slack.exe WhatsApp.exe Telegram.exe msedge.exe firefox.exe
  opera.exe brave.exe iCUE.exe LGHUB.exe lghub_agent.exe RazerCentral.exe
  CCleaner64.exe AdobeCollabSync.exe acrotray.exe
  YourPhone.exe PhoneExperienceHost.exe XboxPcApp.exe GameBar.exe
) do (
  taskkill /F /IM %%P >nul 2>&1 && echo Fechado: %%P
)

rem --- Plano de energia de Alto Desempenho ---
powercfg /setactive SCHEME_MIN >nul 2>&1 && echo Plano de energia: Alto desempenho

rem --- Limpa arquivos temporarios do usuario ---
del /q /f /s "%TEMP%\*" >nul 2>&1
echo Arquivos temporarios limpos.

echo.
echo Pronto! Agora e so abrir o LoL. Bom jogo!
pause
