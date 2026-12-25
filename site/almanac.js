// The few days of the year when everybody behind the screens types the same thing. By the visitor's own calendar; ?today=2027-02-06 to see one
import { LANG } from './content.js';
// First day of the Lunar New Year
const SPRING = ['2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23', '2032-02-11', '2033-01-31', '2034-02-19', '2035-02-08', '2036-01-28'];
// Mid-autumn night
const MOON = ['2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12', '2031-10-01', '2032-09-19', '2033-09-08', '2034-09-27', '2035-09-16', '2036-10-04'];
export function greeting() {
  const q = new URLSearchParams(location.search).get('today'), d = q ? new Date(q + 'T12:00:00') : new Date(); if (isNaN(d)) return '';
  const y = d.getFullYear(), m = d.getMonth() + 1, a = d.getDate(), day = (s, n) => { const k = Math.round((new Date(y, d.getMonth(), a, 12) - new Date(s + 'T12:00:00')) / 864e5); return k >= -1 && k <= n; }, zh = LANG === 'zh';
  if (SPRING.some(s => day(s, 3))) return zh ? '过年好！' : 'HAPPY NEW YEAR!';
  if (MOON.some(s => day(s, 0))) return zh ? '看月亮！' : 'LOOK, THE MOON';
  if (m === 12 && (a === 24 || a === 25)) return zh ? '圣诞快乐！' : 'MERRY XMAS!';
  if (m === 12 && a === 31 || m === 1 && a === 1) return zh ? '新年快乐！' : `HAPPY ${m === 12 ? y + 1 : y}!`;
  return '';
}
