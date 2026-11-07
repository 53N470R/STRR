import {useEffect,useRef} from 'react'
export default function AtlasLogo(){
 const host=useRef(null)
 useEffect(()=>{
  let stopped=false,cleanup
  const element=host.current
  if(!element)return
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(entry=>entry.isIntersecting))return
   observer.disconnect()
   void import('./atlasLogoScene.js').then(({mountAtlasLogo})=>{if(!stopped)cleanup=mountAtlasLogo(element)}).catch(()=>{element.dataset.atlasReady='false'})
  },{rootMargin:'80px'})
  observer.observe(element)
  return()=>{stopped=true;observer.disconnect();cleanup?.()}
 },[])
 return <button type="button" className="cio-mark atlas-live-mark" ref={host} aria-label="Energize the CIO Atlas 3D logo. Drag to rotate."><img src="/projects/cio-atlas-mark.svg" alt="" draggable="false" /></button>
}
