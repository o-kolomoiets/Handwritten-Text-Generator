/* ───────────── настройки по умолчанию: одни и те же для страницы и командной строки ───────────── */
const PRESETS = {
  'Отличник': { mess: .06, speed: .2, wave: .1, errors: 0, tired: 0, abbr: 0, ruler: true, wear: .1 },
  'Обычный студент': { mess: .3, speed: .4, wave: .35, errors: .15, tired: .2, abbr: .15, ruler: false, wear: .35 },
  'Успеть за лектором': { mess: .55, speed: .7, wave: .5, errors: .35, tired: .45, abbr: .7, ruler: false, wear: .45 },
  'Последняя пара': { mess: .85, speed: .9, wave: .75, errors: .5, tired: .8, abbr: .9, ruler: false, wear: .7 }
};
const DEF = {
  writer: 54, style: 'propis', take: 4, page: 0, hand: 'cursive', paper: 'gridm', pen: 'ball', ink: 'blue', accent: 'none', mark: 'yellow', look: 'photo',
  size: 2.6, slant: 15, join: .9, space: 1, nib: 1, ...PRESETS['Обычный студент'], sides: true, nums: true, indent: true, dense: false, chap: false, objects: true, fix: 'strike', dry: 0, bind: 'staple', punch: false, thumb: false, mineId: '', mixId: '', mix: .3,
  shot: 101, scene: 'any', light: 'any', desk: 'any', bend: .5, crump: .3, shade: .6, tilt: .4, cam: .35
};
// наклон и слитность, с которыми пишет человек с этим номером
const natural = (n, style) => { const w = makeWriter(n, { style }); return { slant: Math.round(w.slant), join: Math.round(w.join * 20) / 20 }; };
Object.assign(DEF, natural(DEF.writer, DEF.style));
