# Web Player Kiosk Deployment Guide

> Note: Web browsers intentionally forbid forcing fullscreen without a user gesture unless launched with kiosk/autoplay flags. When opened in a normal browser tab without kiosk flags, the player attempts fullscreen and provides a graceful "Tap anywhere to start fullscreen" button.

## Recommended Chrome / Chromium Flags
```bash
--kiosk "https://your-domain.vercel.app/player" \
--autoplay-policy=no-user-gesture-required \
--noerrdialogs \
--disable-infobars \
--disable-session-crashed-bubble \
--check-for-update-interval=31536000
```

## 1. Windows (Auto-Start on Boot)
1. Press `Win + R`, type `shell:startup`, press Enter.
2. Create a shortcut to Chrome with Target:
   `"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk "https://your-domain.vercel.app/player" --autoplay-policy=no-user-gesture-required --noerrdialogs --disable-infobars`
3. Configure Windows automatic login (`netplwiz`) and disable screen sleep (`powercfg /change monitor-timeout-ac 0`).

## 2. Linux (Raspberry Pi OS / Ubuntu Kiosk)
Create `~/.config/autostart/signage-player.desktop`:
```ini
[Desktop Entry]
Type=Application
Name=SignagePlayer
Exec=chromium-browser --kiosk --autoplay-policy=no-user-gesture-required --noerrdialogs --disable-infobars "https://your-domain.vercel.app/player"
X-GNOME-Autostart-enabled=true
```
Disable screen blanking in `~/.xsession` or `xset s off -dpms`.

## 3. Android TV / Tablet
1. Install **Fully Kiosk Browser** (or Chrome + Android Managed Device / Kiosk Mode).
2. Set Start URL to `https://your-domain.vercel.app/player`.
3. Enable **Auto Start on Boot**, **Keep Screen On**, **Autoplay Videos without User Gesture**, and **Hide System Bars**.
