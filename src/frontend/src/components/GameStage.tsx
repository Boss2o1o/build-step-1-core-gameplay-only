import type { Ref } from "react";

/**
 * The fixed 1000x500 logical world held at 2:1. The canvas element is supplied
 * by the caller (a callback ref for the local loop, a plain ref for the online
 * stage) so each game owns its own render loop.
 */
export function GameStage({
  canvasRef,
  ocid,
}: {
  canvasRef: Ref<HTMLCanvasElement>;
  ocid: string;
}) {
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center">
      <div className="stage-frame relative aspect-[2/1] max-h-full w-full overflow-hidden rounded-2xl bg-[oklch(var(--sky))]">
        <canvas
          ref={canvasRef}
          data-ocid={ocid}
          className="block h-full w-full"
          aria-label="Fence Duel playfield: Cat on the left, Dog on the right, wooden fence in the middle"
        />
      </div>
    </div>
  );
}
