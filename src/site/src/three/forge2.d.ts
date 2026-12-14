export interface ForgeApi {
  setTitleIn(v: number): void
  pillarX(): number
  placeTitle(r: { left: number; top: number; width: number; height: number }): void
  setScroll(v: number): void
  setRunning(v: boolean): void
  fan(): void
  dispose(): void
}
export function mountForge(host: HTMLElement, opts?: { base?: string; small?: boolean; title?: boolean; titleText?: string; titleFont?: string }): Promise<ForgeApi>
