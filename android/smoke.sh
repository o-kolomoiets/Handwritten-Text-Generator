#!/bin/bash
# Проверка приложения в эмуляторе. Снимки экрана печатаются в журнал: из него их можно достать, даже если файлы недоступны.
set -u
APP=io.github.okolomoiets.konspekt
adb() { timeout 40 "$ANDROID_HOME/platform-tools/adb" "$@"; }
export -f adb
python3 -m pip install -q --break-system-packages pillow > /dev/null 2>&1
shot() { adb exec-out screencap -p > "$1.png"; python3 -c "from PIL import Image; i = Image.open('$1.png').convert('RGB'); i.resize((400, i.height * 400 // i.width)).save('$1.jpg', quality=62)"; echo "SHOT $1 $(base64 -w0 "$1.jpg")"; }
log() { adb logcat -d -s konspekt:* AndroidRuntime:E | tail -n "${1:-40}"; }
fail() { echo "ОШИБКА: $1"; log 80; shot fail; exit 1; }
js() { timeout 45 python3 android/js.py "$1" 2> /dev/null; }
step() { echo "$(date +%T) $1"; }

adb shell settings put global hide_error_dialogs 1 # иначе окно «Launcher не отвечает» перехватит кнопки
adb install -r konspekt-debug.apk || exit 1
adb logcat -c
adb shell am start -W -n $APP/.MainActivity --ez cpu true
step 'жду страницу'
for i in $(seq 1 40); do sleep 3; [ "$(js 'document.getElementById("wrap") && !document.getElementById("wrap").classList.contains("busy") && !/Готовлю/.test(document.getElementById("msg").textContent)')" = true ] && break; done
[ "$(js 'document.title')" = "Текст от руки" ] || fail "страница не открылась"
shot start
echo "режим: $(js 'document.getElementById("msg").textContent')"
echo "лист: $(js 'JSON.stringify([document.getElementById("cv").width, document.getElementById("cv").height])')"

step 'поделиться'
# «Поделиться» текстом из другого приложения
adb shell "am start -W -a android.intent.action.SEND -t text/plain --es android.intent.extra.SUBJECT 'Заметка' --es android.intent.extra.TEXT '# Привет с телефона' -n $APP/.MainActivity"
for i in $(seq 1 20); do sleep 1; [ "$(js 'document.getElementById("text").value')" = "# Привет с телефона" ] && break; done
[ "$(js 'document.getElementById("text").value')" = "# Привет с телефона" ] || fail "текст из «Поделиться» не дошёл"
sleep 6; shot share

step 'сохранить'
# сохранить страницу картинкой: файл должен появиться в галерее
js 'document.getElementById("save").click(), document.querySelector("[data-o=\"0\"]").click(), 1' > /dev/null
for i in $(seq 1 90); do sleep 2; adb shell ls /sdcard/Pictures/Конспект 2> /dev/null | grep -q jpg && break; done
adb shell ls -la /sdcard/Pictures/Конспект | grep jpg || fail "снимок не сохранён"
js 'document.getElementById("msg").textContent'; shot saved

step 'назад'
# «Назад» закрывает окно, а не приложение
js 'document.getElementById("t-hand").click(), document.getElementById("ownOpen").click(), document.getElementById("own").open' | grep -q true || fail "окно почерка не открылось"
sleep 3; shot own
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1
adb shell input keyevent BACK; sleep 2
[ "$(js 'document.getElementById("own").open')" = false ] || fail "«Назад» не закрывает окно"
# выпускная сборка подписана тем же ключом, поэтому ставится поверх и ничего не стирает
adb install -r konspekt.apk | grep -q Success || fail "выпускная сборка не ставится поверх"
log 30
echo "ГОТОВО: приложение работает"
