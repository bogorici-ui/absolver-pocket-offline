type OrientationAccess={lock?:(orientation:'landscape')=>Promise<void>;unlock?:()=>void};
type RotationEnvironment={orientation?:OrientationAccess;isFullscreen:()=>boolean;requestFullscreen?:()=>Promise<void>;exitFullscreen?:()=>Promise<void>};

/** Best-effort system rotation. CSS provides the landscape view if unsupported. */
export function createOverviewRotation(environment:RotationEnvironment){
 let wanted=false,locked=false,locking=false,ownsFullscreen=false,pending:Promise<boolean>|null=null;
 async function leaveFullscreen(){
  if(!ownsFullscreen)return;
  ownsFullscreen=false;
  if(environment.isFullscreen())try{await environment.exitFullscreen?.();}catch{}
 }
 function unlock(){if(locked||locking)try{environment.orientation?.unlock?.();}catch{}locked=false;}
 async function release(){wanted=false;unlock();await leaveFullscreen();}
 function request(){
  wanted=true;
  if(locked)return Promise.resolve(true);
  if(pending)return pending;
  if(!environment.orientation?.lock)return Promise.resolve(false);
  pending=(async()=>{
   try{
    // Called directly from the select gesture to retain browser activation.
    if(!environment.isFullscreen()&&environment.requestFullscreen){await environment.requestFullscreen();ownsFullscreen=true;}
    if(!wanted){await leaveFullscreen();return false;}
    locking=true;await environment.orientation!.lock!('landscape');locking=false;
    if(!wanted){locked=true;unlock();await leaveFullscreen();return false;}
    locked=true;return true;
   }catch{locking=false;locked=false;await leaveFullscreen();return false;}
   finally{pending=null;}
  })();
  return pending;
 }
 return {request,release};
}
