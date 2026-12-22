# Wallpapers

## Desktop

![Desktop wallpaper](desktop/regalia-3840x2160.jpg)

| File | For screens shaped like |
|---|---|
| [regalia-3840x2160.jpg](desktop/regalia-3840x2160.jpg) | 16:9, most monitors |
| [regalia-2880x1800.jpg](desktop/regalia-2880x1800.jpg) | 16:10, many laptops |
| [regalia-3440x1440.jpg](desktop/regalia-3440x1440.jpg) | 21:9, ultrawide |
| [regalia-2560x1920.jpg](desktop/regalia-2560x1920.jpg) | 4:3, virtual machines and old screens |

The Linux installer picks the right one for each monitor. On Windows, run `.\windows\install.ps1 -Wallpaper`.

## Terminal backgrounds

| | |
|---|---|
| ![regalia.png](terminal/regalia.png) | ![regalia-vivid.png](terminal/regalia-vivid.png) |
| [regalia.png](terminal/regalia.png) | [regalia-vivid.png](terminal/regalia-vivid.png), brighter |
| ![kali.png](terminal/kali.png) | |
| [kali.png](terminal/kali.png) | |

[How to use one in Windows Terminal](../windows/README.md#use-a-background-picture-instead)

## iPhone and iPad

| Lock screen | Home screen | iPad |
|---|---|---|
| <img src="phone/regalia-iphone-lock.jpg" width="200" alt="iPhone lock screen"> | <img src="phone/regalia-iphone-home.jpg" width="200" alt="iPhone home screen"> | <img src="phone/regalia-ipad.jpg" width="300" alt="iPad"> |

[How to set them](../iphone/README.md)

The `.svg` files are the drawings the pictures are made from. `npm run wallpaper` and `npm run wallpaper:ios` make them again (needs Playwright).
