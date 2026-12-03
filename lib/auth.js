import { SignJWT,jwtVerify } from 'jose';
export const COOKIE='photo_session';const secret=()=>new TextEncoder().encode(process.env.AUTH_SECRET||'');
export async function makeToken(){return new SignJWT({role:'admin'}).setProtectedHeader({alg:'HS256'}).setIssuedAt().setExpirationTime('30d').sign(secret());}
export async function validToken(token){try{if(!process.env.AUTH_SECRET||process.env.AUTH_SECRET.length<32)return false;await jwtVerify(token,secret());return true;}catch{return false;}}
