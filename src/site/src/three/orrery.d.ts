export interface OrreryApi {
  setMotion(value:boolean):void
  setScroll(value:number):void
  begin(x:number,y:number):void
  move(x:number,y:number):void
  end():void
  look(x:number,y:number):void
  step(direction:number):void
  reset():void
  dispose():void
}
export function mountOrrery(host:HTMLElement,url:string,onFailure:()=>void):Promise<OrreryApi>
