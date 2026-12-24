'use strict';
// Browser uploads are re-encoded through canvas. Independently strip JPEG
// application/comment metadata on the server so direct API callers cannot
// retain EXIF/GPS or embedded thumbnails. No image classification is claimed.
function cleanJpeg(data,maxDimension){
  if(typeof data!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(data)||data.length>495000)throw Error('Choose a smaller JPEG photo.');
  const source=Buffer.from(data.slice(data.indexOf(',')+1),'base64');
  if(source.length<16||source[0]!==255||source[1]!==216)throw Error('Choose a valid JPEG photo.');
  const parts=[source.subarray(0,2)];let pos=2,frame=false,scan=false;
  const invalid=()=>{throw Error('Choose a valid JPEG photo without embedded personal information.');};
  while(pos<source.length){
    const start=pos;if(source[pos++]!==255)invalid();
    while(source[pos]===255)pos++;
    const marker=source[pos++];
    if(marker===217){
      if(!frame||!scan||pos!==source.length)invalid();
      parts.push(Buffer.from([255,217]));return 'data:image/jpeg;base64,'+Buffer.concat(parts).toString('base64');
    }
    if(marker===0||marker===216||marker>=208&&marker<=215||pos+2>source.length)invalid();
    const length=source.readUInt16BE(pos),end=pos+length;
    if(length<2||end>source.length)invalid();
    if([192,193,194].includes(marker)){
      if(length<8)invalid();
      const h=source.readUInt16BE(pos+3),w=source.readUInt16BE(pos+5);
      if(!h||!w||h>maxDimension||w>maxDimension)throw Error('Choose a smaller photo.');
      frame=true;
    }
    if(!(marker>=224&&marker<=239)&&marker!==254)parts.push(source.subarray(start,end));
    pos=end;
    if(marker===218){
      if(!frame)invalid();scan=true;
      const scanStart=pos;let next=-1;
      while(pos<source.length){
        if(source[pos]!==255){pos++;continue;}
        const candidate=pos;let p=pos+1;
        while(source[p]===255)p++;
        const code=source[p];
        if(code===0||code>=208&&code<=215){pos=p+1;continue;}
        next=candidate;break;
      }
      if(next<0)invalid();
      parts.push(source.subarray(scanStart,next));pos=next;
    }
  }
  return invalid();
}
module.exports={cleanJpeg};
