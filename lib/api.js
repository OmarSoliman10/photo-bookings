import { NextResponse } from 'next/server';
export function jsonError(error,status=400){return NextResponse.json({error:error?.message||'حصل خطأ غير متوقع.'},{status});}
export function escapeCsv(value){return `"${String(value??'').replaceAll('"','""')}"`;}
