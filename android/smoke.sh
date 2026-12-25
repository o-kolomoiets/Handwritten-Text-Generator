#!/bin/bash
# Проверка приложения в эмуляторе. Снимки экрана печатаются в журнал: из него их можно достать, даже если файлы недоступны.
set -u
APP=io.github.okolomoiets.konspekt
python3 -m pip install -q --break-system-packages pillow > /dev/null 2>&1
shot() { adb exec-out screencap -p > "$1.png"; python3 -c "from PIL import Image; i = Image.open('$1.png').convert('RGB'); i.resize((400, i.height * 400 // i.width)).save('$1.jpg', quality=62)"; echo "SHOT $1 $(base64 -w0 "$1.jpg")"; }
log() { adb logcat -d -s konspekt:* AndroidRuntime:E | tail -n "${1:-40}"; }
fail() { echo "ОШИБКА: $1"; log 80; shot fail; exit 1; }
js() { python3 android/js.py "$1"; }

adb install -r konspekt-debug.apk || exit 1
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
for i in $(seq 1 60); do sleep 2; adb logcat -d | grep -q "konspekt" ; [ "$(js 'document.getElementById("wrap") && !document.getElementById("wrap").classList.contains("busy") && !/Готовлю/.test(document.getElementById("msg").textContent)')" = true ] && break; done
[ "$(js 'document.title')" = "Текст от руки" ] || fail "страница не открылась"
shot start
echo "режим: $(js 'document.getElementById("msg").textContent')"
echo "лист: $(js 'JSON.stringify([document.getElementById("cv").width, document.getElementById("cv").height])')"

# «Поделиться» текстом из другого приложения
adb shell "am start -W -a android.intent.action.SEND -t text/plain --es android.intent.extra.SUBJECT 'Заметка' --es android.intent.extra.TEXT '# Привет с телефона' -n $APP/.MainActivity"
for i in $(seq 1 20); do sleep 1; [ "$(js 'document.getElementById("text").value')" = "# Привет с телефона" ] && break; done
[ "$(js 'document.getElementById("text").value')" = "# Привет с телефона" ] || fail "текст из «Поделиться» не дошёл"
sleep 6; shot share

# сохранить страницу картинкой: файл должен появиться в галерее
js 'document.getElementById("save").click(), document.querySelector("[data-o=\"0\"]").click(), 1' > /dev/null
for i in $(seq 1 90); do sleep 2; adb shell ls /sdcard/Pictures/Конспект 2> /dev/null | grep -q jpg && break; done
adb shell ls -la /sdcard/Pictures/Конспект | grep jpg || fail "снимок не сохранён"
js 'document.getElementById("msg").textContent'; shot saved

# «Назад» закрывает окно, а не приложение
js 'document.getElementById("t-hand").click(), document.getElementById("ownOpen").click(), document.getElementById("own").open' | grep -q true || fail "окно почерка не открылось"
shot own
adb shell input keyevent BACK; sleep 2
[ "$(js 'document.getElementById("own").open')" = false ] || fail "«Назад» не закрывает окно"
log 30
echo "ГОТОВО: приложение работает"
