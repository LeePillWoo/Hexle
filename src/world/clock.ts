// 섬의 하루: 낮 1시간 = 15초, 밤은 네 배 빨리 지난다(어두운 동안 오래 기다리지 않게). 게임을 열 때마다 아침에 시작한다
import { ss } from '../core/noise.ts';

export const clock = { hour: 8, night: 0, storm: 0 };   // night 0~1 어두운 정도, storm 0~1 먹구름 정도
export const isNight = (h = clock.hour) => h >= 20.5 || h < 6;
export const nightAt = (h: number) => Math.max(ss(18.8, 20.6, h), 1 - ss(5, 6.8, h));
export function tickClock(dt: number) {
  clock.hour = (clock.hour + Math.min(dt, 0.2) / 15 * (clock.hour > 21 || clock.hour < 5.5 ? 4 : 1)) % 24;
  clock.night = nightAt(clock.hour);
}
