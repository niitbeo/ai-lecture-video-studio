import type { VideoBeat, VideoThemeSpec } from '../../src/core/video-dsl';
declare function drawPileGroup(ctx: CanvasRenderingContext2D, width: number, height: number,
  beat: Pick<VideoBeat, 'diagramStage' | 'diagramLabels'>, progress: number,
  theme: Pick<VideoThemeSpec, 'isDark' | 'inkPrimary'>): void;
export = drawPileGroup;
