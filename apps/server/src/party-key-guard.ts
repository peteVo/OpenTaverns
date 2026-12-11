import {createHmac,timingSafeEqual} from 'node:crypto';
import {closeSync,constants,fstatSync,fsyncSync,openSync,readSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

/** A verifier, not the credential. The caller must hold the data-root lock. */
export function requirePartyKey(directory:string,key:Buffer,hasParties:()=>boolean) {
  const marker=join(directory,'party-identity-v1');
  const expected=createHmac('sha256',key).update('opentaverns:party-identity-key-check:v1').digest();
  let fd:number;
  try { fd=openSync(marker,constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW); }
  catch(error) {
    if((error as NodeJS.ErrnoException).code!=='ENOENT'||hasParties())throw Error('The saved party identity verifier is unavailable.');
    fd=openSync(marker,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
    try { writeFileSync(fd,expected); fsyncSync(fd); }
    finally { closeSync(fd); }
    return;
  }
  try {
    const stat=fstatSync(fd);
    if(!stat.isFile()||stat.size!==expected.length)throw Error('The saved party identity verifier is invalid.');
    const saved=Buffer.alloc(expected.length);
    if(readSync(fd,saved,0,saved.length,null)!==saved.length||!timingSafeEqual(expected,saved))throw Error('The configured party key does not match the saved identity verifier.');
  }finally { closeSync(fd); }
}
