import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { test } from 'node:test';

// Inspect the actual shipped RGBA PNGs; no image-processing dependency is needed.
function rgbaPng(bytes) {
  assert.deepEqual(bytes.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
  let width,height;const chunks=[];
  for(let offset=8;offset<bytes.length;) {
    const length=bytes.readUInt32BE(offset),type=bytes.toString('ascii',offset+4,offset+8),data=bytes.subarray(offset+8,offset+8+length);
    if(type==='IHDR') {width=data.readUInt32BE(0);height=data.readUInt32BE(4);assert.equal(data[8],8);assert.equal(data[9],6,'crown must retain an alpha channel');assert.equal(data[12],0);}
    if(type==='IDAT')chunks.push(data);
    offset+=length+12;
  }
  const raw=inflateSync(Buffer.concat(chunks)),stride=width*4,pixels=Buffer.alloc(width*height*4);let offset=0;
  for(let y=0;y<height;y++) {
    const filter=raw[offset++];
    for(let x=0;x<stride;x++) {
      const index=y*stride+x,a=x>=4?pixels[index-4]:0,b=y?pixels[index-stride]:0,c=y&&x>=4?pixels[index-stride-4]:0;
      const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c),paeth=pa<=pb&&pa<=pc?a:pb<=pc?b:c;
      assert.ok(filter<=4);
      pixels[index]=(raw[offset++]+[0,a,b,Math.floor((a+b)/2),paeth][filter])&255;
    }
  }
  return {width,height,pixels};
}

for(const [size,display] of [['lg',48],['sm',36]]) {
  test(`${size}: crown source is 4x RGBA with transparent surroundings, not an opaque rectangle`,async()=>{
    const {width,height,pixels}=rgbaPng(await readFile(new URL(`../src/components/avatar/crown-${size}.png`,import.meta.url)));
    assert.deepEqual([width,height],[display*4,display*4]);
    const alpha=(x,y)=>pixels[(y*width+x)*4+3];
    for(const [x,y] of [[0,0],[width-1,0],[0,height-1],[width-1,height-1]])assert.equal(alpha(x,y),0,'export corners must be completely transparent');
    let transparent=0,opaque=0,partial=0;
    for(let i=3;i<pixels.length;i+=4){if(pixels[i]===0)transparent++;else if(pixels[i]===255)opaque++;else partial++;}
    assert.ok(transparent>width*height/3,'background must be transparent rather than white');
    assert.ok(opaque>0,'crown artwork must remain present');
    assert.ok(partial>0,'anti-aliased silhouette edges must retain partial alpha');
  });
}
