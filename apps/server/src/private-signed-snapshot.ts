import { createHmac, timingSafeEqual } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

const unavailable=()=>Error('Private snapshot unavailable.');
const check=(condition:unknown)=>{if(!condition)throw unavailable();};
const sameOwner=(s:{uid:number})=>process.getuid===undefined||s.uid===process.getuid();

/** Private single-file authenticated persistence for unmounted stores.
 * Writers must hold the enclosing data-directory lock. The supplied key is
 * purpose-specific; this detects modifications, not a rollback of old valid
 * backups and not inspection by the machine or backup operator. */
export class PrivateSignedSnapshot<T> {
  readonly directory:string;
  private readonly key:Buffer;
  private readonly envelope;
  constructor(root:string,key:Uint8Array,private format:{
    directory:string; file:string; domain:string; limit:number; schema:z.ZodType<T>; empty:()=>T;
  },private beforeRename?:()=>void){
    check(key instanceof Uint8Array&&key.length===32&&lstatSync(root).isDirectory());
    check(/^[a-z-]+$/.test(format.directory)&&/^[a-z-]+$/.test(format.file));
    this.key=Buffer.from(key);
    this.envelope=z.strictObject({index:format.schema,mac:z.string().regex(/^[0-9a-f]{64}$/)});
    this.directory=join(root,format.directory);
    try{mkdirSync(this.directory,{mode:0o700});}catch(error){
      if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;
    }
    this.checkDirectory();
  }
  private checkDirectory(){
    const stat=lstatSync(this.directory);
    check(stat.isDirectory()&&!(stat.mode&0o077)&&sameOwner(stat));
  }
  private mac(value:T){
    return createHmac('sha256',this.key).update(this.format.domain+'\0').update(JSON.stringify(value)).digest();
  }
  read():T {
    this.checkDirectory();
    let fd:number;
    try{fd=openSync(join(this.directory,this.format.file+'.json'),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);}
    catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return this.format.empty();throw unavailable();}
    try{
      const stat=fstatSync(fd);
      check(stat.isFile()&&stat.nlink===1&&!(stat.mode&0o077)&&stat.size>0&&stat.size<=this.format.limit&&sameOwner(stat));
      const bytes=Buffer.alloc(stat.size+1);
      let offset=0;
      while(offset<bytes.length){const got=readSync(fd,bytes,offset,bytes.length-offset,null);if(!got)break;offset+=got;}
      check(offset===stat.size);
      const decoded=bytes.subarray(0,offset), parsed=this.envelope.parse(JSON.parse(decoded.toString('utf8')));
      check(decoded.equals(Buffer.from(JSON.stringify(parsed)+'\n')));
      check(timingSafeEqual(this.mac(parsed.index),Buffer.from(parsed.mac,'hex')));
      return parsed.index;
    } catch {throw unavailable();} finally{closeSync(fd);}
  }
  write(value:T){
    this.checkDirectory();
    const normalized=this.format.schema.parse(value);
    const contents=Buffer.from(JSON.stringify({index:normalized,mac:this.mac(normalized).toString('hex')})+'\n');
    check(contents.length<=this.format.limit);
    const tmp=join(this.directory,this.format.file+'.next');
    try{unlinkSync(tmp);}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
    const file=openSync(tmp,'wx',0o600);
    try {
      try {writeFileSync(file,contents);fsyncSync(file);} finally {closeSync(file);}
      this.beforeRename?.();
      renameSync(tmp,join(this.directory,this.format.file+'.json'));
      const dir=openSync(this.directory,constants.O_RDONLY|constants.O_DIRECTORY);
      try{fsyncSync(dir);}finally{closeSync(dir);}
    }catch(error){try{unlinkSync(tmp);}catch{/* Only the uncommitted staging path. */}throw error;}
  }
}
