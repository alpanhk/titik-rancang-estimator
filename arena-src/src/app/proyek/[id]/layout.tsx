import {notFound} from 'next/navigation';
import type {ReactNode} from 'react';
import {getProjectResult,listProjects} from '@/lib/queries';
import {StudioShell} from '@/components/StudioShell';
export const dynamic='force-dynamic';
export default async function Layout({children,params}:{children:ReactNode;params:Promise<{id:string}>}){const id=Number((await params).id);const [loaded,all]=await Promise.all([getProjectResult(id),listProjects()]);if(!loaded)notFound();return <StudioShell id={id} project={{name:loaded.bundle.project.name,code:loaded.bundle.project.code}} projects={all.map(p=>({id:p.id,name:p.name,code:p.code}))} items={loaded.bundle.items.map(i=>({id:i.id,code:i.code,name:i.name}))} issues={loaded.result.issues}>{children}</StudioShell>}
