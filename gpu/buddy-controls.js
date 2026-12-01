// Player commands live beside the retained HUD/input closure.
function finishPlacementControls(){if(fpsControl.phase==='placing'){fpsControl.phase='cursor';paused=false;}syncControlMenu();}
function beginPlacementControls(){panel=null;activeSlider=null;toybox.hidden=true;paused=false;if(fpsControl.mode==='fps'&&!fpsControl.inspection&&!document.pointerLockElement)fpsControl.phase='placing';syncControlMenu();}
function cancelBuddyPlacement(){if(compute?.placement){compute.cancelBuddy();finishPlacementControls();notify('Placement cancelled.');lastHUDKey='';}}
function beginBuddyPlacement(restore=false){
 if(!compute?.ready||compute.buddyBusy)return;
 const base=restore&&selected?Math.floor((selected.id-1)/15)*15:compute.bodyCount;
 if(restore&&(!selected||base>=compute.bodyCount)){notify('Grab a buddy first, then press R to restore it.');return;}
 if(!restore&&base>=180){notify('All 12 buddy slots are in use. Grab one and press R to restore it.');return;}
 releaseGrab(false);resetToolTransient();demo=null;compute.beginBuddy(base);
 beginPlacementControls();
 notify((restore?'Restore buddy '+(base/15+1):'Place '+compute.dummyVariants[(base/15)%3]+' buddy')+(controller.active?' | RT places. LB / RB turn. B cancels.':' | Aim at clear floor | Click: place | Q/E: turn | Esc: cancel'),60);
}
async function confirmBuddyPlacement(repeat=false){
 if(!compute?.placement||compute.buddyBusy)return;
 const yaw=compute.placement.yaw;mouse.left=false;const result=await compute.confirmBuddy();if(!result)return;
 if(result.status===1&&result.kind){
  rememberToy('props',result.kind);
  if(repeat){selectedProp=result.slot;compute.beginToy(result.kind);compute.placement.yaw=yaw;notify(controller.active?'Move to the next spot. Hold Y + RT to repeat. B finishes.':'Move to the next spot. Shift-click repeats. Esc finishes.',60);return;}
 }
 if(result.status===1)finishPlacementControls();
 if(result.kind&&result.status===6){
  cancelBuddyPlacement();openToybox('props');
  toybox.querySelector('.toy-hint').textContent='No free '+toyNames[result.kind]+' slot. Choose another prop or remove one from the room.';
  $('toy-title').textContent='Choose another prop';
  return;
 }
 if(result.kind){if(result.status===1){selectedProp=result.slot;notify('Placed '+toyNames[result.kind]+'. Grab: 1 | Power: X');}else notify(({2:'Aim at a level top surface.',3:'Move inside the room.',4:'Another prop or wall blocks that spot.',5:'A buddy occupies that spot.',6:'No free slot of that type. Remove one first and let its liquid drain.',7:'Aim farther out along the floor.'})[result.status]+(controller.active?' | RT to place.':' | Click to place.'),60);lastHUDKey='';return;}
 if(result.status===1){selected=fullBodies[result.base];notify((result.adding?'Added':'Restored')+' buddy '+(result.base/15+1)+'. Room and stains preserved.');}
 else notify(({2:'Aim at the room floor.',3:'Move farther from the room edge.',4:'That spot intersects a wall or prop.',5:'Another buddy occupies that spot.',6:'All 12 buddy slots are in use.',7:'Place the buddy farther from you.'})[result.status]+(controller.active?' | Move the preview and press RT.':' | Move the preview and click again.'),60);
 lastHUDKey='';
}
