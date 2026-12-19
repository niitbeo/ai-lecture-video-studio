import {expect,it} from 'vitest';
import {readingFloorMs,sceneDurationMs,withReadingFloor} from './lesson-timing';

it('keeps the actual reading window when TTS shortens a dense scene',()=>{
  const minimum = readingFloorMs(268,13.68,false,false);
  const html = withReadingFloor('<!DOCTYPE html><html></html>', minimum);
  expect(minimum).toBe(11600);
  expect(sceneDurationMs(10466,html)).toBe(11600);
  expect(sceneDurationMs(13280,html)).toBe(13280);
  expect(sceneDurationMs(10466,'<html></html>')).toBe(10466);
  expect(sceneDurationMs(10466,withReadingFloor(html,11800))).toBe(11800);
  expect(readingFloorMs(209,14,false,false)).toBe(0);
  expect(readingFloorMs(365,18.09,false,false)).toBe(15400);
  expect(readingFloorMs(365,18.09,false,true)).toBe(12000);
});
