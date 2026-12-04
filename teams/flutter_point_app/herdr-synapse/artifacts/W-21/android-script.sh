#!/bin/bash
# W-21 Android 平板直向實測：郵遞區號層級一
S=$(dirname $0); ADB=~/Library/Android/sdk/platform-tools/adb; U=$S/ui21
dumpx(){ $ADB exec-out uiautomator dump /dev/tty 2>/dev/null; }
waitfor(){ for i in $(seq 1 20); do dumpx | grep -q "$1" && return 0; sleep 2; done; echo "等不到 $1"; }
tapfield(){ b=$(dumpx | tr '>' '\n' | grep 'content-desc="清除"' | sed -n ${1}p | grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -z "$b" ] && { echo "找不到第 $1 個清除"; return 1; }
  set -- $b; $ADB shell input tap $(( $1 - 120 )) $(( ($2+$4)/2 )); sleep 1.5; }
tapcontains(){ b=$(dumpx | tr '>' '\n' | grep -E "(content-desc|text)=\"[^\"]*$1" | head -1 | grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -z "$b" ] && { echo "找不到含 $1"; return 1; }
  set -- $b; $ADB shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )); sleep 2; }
hidekb(){ for i in 1 2 3; do sleep 1; $ADB shell dumpsys input_method | grep -q 'mInputShown=true' || return 0; $ADB shell input keyevent 4; done; }
typein(){ $ADB shell "input text \"$1\""; sleep 1.5; }
values(){ dumpx | tr '>' '\n' | grep -oE 'text="[^"]+"' | grep -E '臺|新竹|[0-9]{3}|查無' | head -8; }
$ADB shell cmd uimode night no >/dev/null; $ADB shell cmd window user-rotation lock 1
$ADB logcat -c
$ADB shell am force-stop com.example.flutter_point_app
$ADB shell am start -n com.example.flutter_point_app/.MainActivity >/dev/null
waitfor '清除資料欄位'
$U menu 新增會員 >/dev/null; waitfor '新增會員資料'
echo "== 1 輸入 106"; tapfield 7 && typein 106; hidekb; values; $U shot w21-1-add-zip106 >/dev/null
$U td 清除資料欄位 >/dev/null
echo "== 2 輸入 300（不應跳選單）"; tapfield 7 && typein 300; hidekb; dumpx | grep -c '請選擇行政區'; $U shot w21-2-add-300-no-dialog >/dev/null
echo "== 3 失焦後跳選單"; $ADB shell input tap 800 2450; sleep 2; dumpx | grep -c '請選擇行政區'; $U shot w21-3-add-300-dialog >/dev/null
$U td 新竹市東區 >/dev/null; values; $U shot w21-4-add-300-picked >/dev/null
echo "== 5 選過區再失焦，不應重複跳"; tapfield 7; hidekb; $ADB shell input tap 800 2450; sleep 2; dumpx | grep -c '請選擇行政區'
$U td 清除資料欄位 >/dev/null
echo "== 6 查無 999"; tapfield 7 && typein 999; hidekb; values; $U shot w21-5-add-999-error >/dev/null
$U td 清除資料欄位 >/dev/null
echo "== 7 新增帶郵遞區號地址的會員 907"; tapfield 1 && typein 907; tapfield 2 && typein ZIPTEST; tapfield 6 && typein 0977777777
tapfield 7 && typein 106; tapfield 8 && typein No1; hidekb; values; $U shot w21-6-add-member-filled >/dev/null
$U td 新增會員資料 >/dev/null; sleep 1
$U menu 修改會員資料 >/dev/null; waitfor '修改資料'
tapfield 6 && typein 0977777777; hidekb; $U td 查詢資料 >/dev/null; sleep 2
echo "== 8 點選會員卡片 → 反查 3 碼"; tapcontains ZIPTEST; values; $U shot w21-7-search-member-zip-reverse >/dev/null
$U menu 資料庫設定 >/dev/null; $ADB shell input swipe 800 2200 800 400 400; sleep 1.5; $U shot w21-8-settingdb-attribution >/dev/null
dumpx | grep -c 'data.gov.tw/license'
$ADB logcat -d > $S/w21/logcat-full.txt
$ADB logcat -d | grep -E "flutter|AndroidRuntime" > $S/w21/logcat-app.txt
echo "例外/溢出：$(grep -ciE 'exception|overflowed|RenderFlex' $S/w21/logcat-app.txt)"
