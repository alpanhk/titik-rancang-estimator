"use server";
import {cookies} from 'next/headers';import {redirect} from 'next/navigation';import {revalidatePath} from 'next/cache';import {db} from '@/db';import {projects,documents,revisions} from '@/db/schema';import {defaultDocuments} from '@/lib/docs';import {seedDemoProject,seedStressProject} from '@/lib/seed';import {changeProject,text,numberField} from '@/lib/mutate';import {todayISO} from '@/lib/format';
export async function saveChange(id:number,op:string,f:FormData){const jar=await cookies();let sid=jar.get('tre_session')?.value;if(!sid){sid=crypto.randomUUID();jar.set('tre_session',sid,{httpOnly:true,sameSite:'lax',path:'/'});}try{const out=await changeProject(id,sid,op,f);revalidatePath('/','layout');return out;}catch(err){let message=err instanceof Error?err.message:'Perubahan gagal. Silakan coba lagi.';if(message.includes('query:')||message.length>360)message='Data tidak tersimpan. Periksa isian dan hubungan antarbaris.';return {ok:false,message,revision:0};}}
async function apply(id:number,op:string,f:FormData,section:string){const done=await saveChange(id,op,f);if(!done.ok)redirect(`/proyek/${id}/${section}?masalah=${encodeURIComponent(done.message)}`);}
export async function createProjectAction(f:FormData){const val=(k:string,d='')=>text(f,k,d);const name=val('name'),code=val('code','TR-'+Date.now().toString().slice(-6));if(!name||!code)throw Error('Nama dan kode proyek wajib diisi.');const id=await db.transaction(async tx=>{const [p]=await tx.insert(projects).values({name,code,location:val('location'),owner:val('owner'),consultant:val('consultant'),pricePeriod:val('pricePeriod'),profile:val('profile','swasta'),packageProfile:val('packageProfile','internal'),dataStatus:'belum-terverifikasi',modelName:val('modelName'),templateName:val('templateName','Netral Profesional'),startDate:val('startDate',todayISO()),workDays:'1,2,3,4,5,6',syncMode:'manual',overheadPct:numberField(f,'overheadPct'),profitPct:numberField(f,'profitPct'),taxPct:numberField(f,'taxPct'),smkkPct:numberField(f,'smkkPct'),roundingStep:Math.max(1,numberField(f,'roundingStep',1)),scopeNote:val('scopeNote','Proyek manual. Belum ada snapshot model.')}).returning();await tx.insert(documents).values(defaultDocuments().map(d=>({...d,projectId:p.id})));await tx.insert(revisions).values({projectId:p.id,revNo:1,label:'Proyek dibuat',kind:'kerja'});return p.id;});revalidatePath('/','layout');redirect('/proyek/'+id);}
export async function seedDemoAction(){const id=await seedDemoProject();revalidatePath('/','layout');redirect('/proyek/'+id);}
export async function seedStressAction(){const id=await seedStressProject();revalidatePath('/','layout');redirect('/proyek/'+id);}
export async function importDemoModelAction(id:number){await apply(id,'sample',new FormData(),'volume');}
export async function addManualItemAction(id:number,f:FormData){await apply(id,'manual',f,'volume');}
export async function addManualDetailAction(id:number,f:FormData){await apply(id,'detail',f,'volume');}
export async function mapElementAction(id:number,f:FormData){await apply(id,'map',f,'volume');}
export async function updateOverrideAction(id:number,f:FormData){await apply(id,'override',f,'volume');}
export async function resetOverrideAction(id:number,f:FormData){await apply(id,'reset',f,'volume');}
export async function updateResourcePriceAction(id:number,f:FormData){await apply(id,'price',f,'harga');}
export async function addResourceAction(id:number,f:FormData){await apply(id,'resource',f,'harga');}
export async function addAnalysisComponentAction(id:number,f:FormData){await apply(id,'component',f,'harga');}
export async function addProgressAction(id:number,f:FormData){await apply(id,'progress',f,'jadwal');}
export async function setBaselineAction(id:number,f:FormData){await apply(id,'baseline',f,'jadwal');}
export async function addScheduleEntryAction(id:number,f:FormData){await apply(id,'activity',f,'jadwal');}
export async function setSyncModeAction(id:number,f:FormData){await apply(id,'sync-mode',f,'volume');}
export async function syncNowAction(id:number,f:FormData){await apply(id,'sync',f,'volume');}
export async function updateDocumentStatusAction(id:number,f:FormData){await apply(id,'doc',f,'dokumen');}
export async function publishAction(id:number,f:FormData){await apply(id,'publish',f,'dokumen');}
